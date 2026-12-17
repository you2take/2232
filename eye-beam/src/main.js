import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadEye, EYE_TYPES, EYE_ORDER } from './eye.js';
import { Lasers } from './lasers.js';
import { Aim, IS_TOUCH } from './input.js';
import * as sfx from './audio.js';
import { TEXT } from './text.js';

const TIME = 30;
const COOLDOWN = 0.45;
const FEVER = 10;
const RANKS = [[6000, 'S'], [4000, 'A'], [2300, 'B'], [1000, 'C'], [0, 'D']];
const COLOR_WEIGHT = { red: 0.3, black: 0.3, blue: 0.25, white: 0.15 };

const $ = (id) => document.getElementById(id);
const canvas = $('stage');

// ---------------------------------------------------------------- 描画の準備
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
// 角膜に映る光。丸くやわらかい光源を2つだけ置いた暗い部屋
function makeEnvironment() {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x000000);
  const glow = (color, power, pos, r) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    m.position.set(...pos);
    env.add(m);
  };
  glow('#fff3ea', 6, [-3.5, 3.2, 5], 1.1);
  glow('#b9a8ff', 2.2, [4, 2.5, -2], 1.6);
  glow('#ffffff', 0.25, [0, -6, 2], 3);
  const pmrem = new THREE.PMREMGenerator(renderer);
  return pmrem.fromScene(env, 0.04).texture;
}
scene.environment = makeEnvironment();
scene.environmentIntensity = 0.6;

const camera = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.05, 60);
scene.add(camera);

const key = new THREE.SpotLight(0xfff0e6, 34, 0, 0.42, 0.85, 2);
key.position.set(-2.0, 2.8, 4.4);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.01;
key.shadow.camera.near = 2;
key.shadow.camera.far = 10;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xb7a4ff, 2.4);
rim.position.set(0.8, 3.2, -2.5);
scene.add(rim);
const fill = new THREE.DirectionalLight(0x6c80ff, 0.3);
fill.position.set(3, -1.5, 3);
scene.add(fill);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.8, 0.45, 1.05);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const lasers = new Lasers(scene, camera);
const aim = new Aim();
const raycaster = new THREE.Raycaster();

let eye = null;
let camDist = 6;
let halfH = 1;

function fit() {
  const w = innerWidth;
  const h = innerHeight;
  camera.aspect = w / h;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  camDist = Math.max(1.4 / t, 1.3 / (t * camera.aspect));
  halfH = camDist * t;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.resolution.set(w, h);
  lasers.layoutMuzzles();
}
addEventListener('resize', () => {
  fit();
  if (mode === 'title' || mode === 'result') moveTo(titlePose(), true);
});
fit();

// ---------------------------------------------------------------- 画面と文言
let lang = (navigator.language || 'ja').startsWith('ja') ? 'ja' : 'en';
let picked = 'black';
let mode = 'loading';

function T() { return TEXT[lang]; }

function applyText() {
  const t = T();
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach((el) => {
    const v = t[el.dataset.t];
    if (typeof v === 'string') el.textContent = v;
  });
  document.querySelectorAll('[data-en]').forEach((el) => { el.innerHTML = t.logoEn; });
  const rows = IS_TOUCH ? t.howtoTouch : t.howtoPc;
  $('howto').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('pick').innerHTML = EYE_ORDER.map((k) => {
    const [name, level] = t.eyes[k];
    return `<button type="button" data-eye="${k}" class="${k === picked ? 'is-on' : ''}" aria-pressed="${k === picked}">
      <span class="sw" style="background:${EYE_TYPES[k].swatch}"></span><span class="nm">${name}</span><span class="lv">${level}　×${EYE_TYPES[k].mult}</span>${meter(EYE_TYPES[k].level)}</button>`;
  }).join('');
  $('pickDesc').innerHTML = `<b>${t.eyeName[picked]}</b>　${t.traits[picked]}`;
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('is-on', b.dataset.lang === lang));
  if (eye) $('eyeLabel').innerHTML = eyeLabelHtml(eye.typeKey);
}

function meter(level) {
  return `<span class="meter" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<i class="${i <= level ? 'is-on' : ''}"></i>`).join('')}</span>`;
}
function eyeLabelHtml(k) {
  const ty = EYE_TYPES[k];
  return `<i class="dot" style="background:${ty.swatch}"></i>${T().eyeName[k]}　×${ty.mult}${meter(ty.level)}`;
}
// 色が変わったことを、目を離していても分かるように
function announceEye() {
  if (DEMO) demo.toast = { key: eye.typeKey, t: demo.t };
  const ty = eye.type;
  const t = T();
  const el = $('eyeToast');
  el.innerHTML = `<i class="dot" style="background:${ty.swatch}"></i><span>${t.eyeName[eye.typeKey]}</span><span class="mult">×${ty.mult}</span>${meter(ty.level)}<span class="trait">${t.traits[eye.typeKey]}</span>`;
  el.classList.remove('is-on');
  void el.offsetWidth;
  el.classList.add('is-on');
  sfx.colorCue(ty.level);
}

document.querySelectorAll('[data-lang]').forEach((b) =>
  b.addEventListener('click', () => {
    lang = b.dataset.lang;
    applyText();
    sfx.initAudio();
    sfx.uiTick();
  })
);
$('pick').addEventListener('click', (e) => {
  const b = e.target.closest('[data-eye]');
  if (!b) return;
  picked = b.dataset.eye;
  applyText();
  sfx.initAudio();
  sfx.uiTick();
  if (eye) {
    eye.setType(picked);
    eye.blinkNow();
  }
});
if (innerWidth <= 980) $('howtoWrap').open = false;
$('howtoWrap').addEventListener('toggle', () => {
  if (mode === 'title') requestAnimationFrame(() => moveTo(titlePose()));
});
applyText();

function show(id) {
  ['title', 'hud', 'result'].forEach((s) => $(s).classList.toggle('is-active', s === id));
}

// ---------------------------------------------------------------- 目の位置（タイトルではパネルの上の空いたところ）
const pose = { y: 0, s: 1 };
const poseFrom = { y: 0, s: 1 };
const poseTo = { y: 0, s: 1 };
let poseT = 1;
function titlePose() {
  const panelId = mode === 'result' ? 'result' : 'title';
  const panel = $(panelId).querySelector('.panel');
  const top = panel ? panel.getBoundingClientRect().top + 90 : innerHeight * 0.6;
  const room = Math.max(160, top);
  const centerPx = room * 0.5 + 10;
  const ndcY = 1 - (2 * centerPx) / innerHeight;
  const ppu = innerHeight / (2 * halfH);
  const s = Math.min(1, (room * 0.8) / (1.75 * ppu), (innerWidth * 0.86) / (2.3 * ppu));
  return { y: ndcY * halfH, s };
}
function playPose() { return { y: halfH * 0.04, s: 1 }; }
function moveTo(p, instant = false) {
  Object.assign(poseFrom, pose);
  Object.assign(poseTo, p);
  poseT = instant ? 1 : 0;
  if (instant) Object.assign(pose, p);
}

// ---------------------------------------------------------------- ゲームの状態
const game = {
  score: 0,
  shown: 0,
  time: TIME,
  shots: 0,
  hits: 0,
  bulls: 0,
  combo: 0,
  maxCombo: 0,
  bestShot: 0,
  cool: 0,
  fever: false,
  endT: 0,
  pendingEnd: -1,
  capture: false,
  shareCanvas: null,
  blasted: false,
};
let chargeHandle = null;

function comboMult(n) {
  return 1 + Math.min(Math.max(n - 1, 0), 5) * 0.2;
}

function nextColor() {
  const opts = EYE_ORDER.filter((k) => k !== eye.typeKey);
  const total = opts.reduce((s, k) => s + COLOR_WEIGHT[k], 0);
  let r = Math.random() * total;
  for (const k of opts) {
    r -= COLOR_WEIGHT[k];
    if (r <= 0) return k;
  }
  return opts[opts.length - 1];
}

function updateHud() {
  const t = T();
  $('eyeLabel').innerHTML = eyeLabelHtml(eye.typeKey);
  const c = $('combo');
  if (game.combo >= 2) {
    c.textContent = t.combo(game.combo, comboMult(game.combo).toFixed(1));
    c.classList.add('is-on');
  } else {
    c.classList.remove('is-on');
  }
}

function popup(x, y, main, lines = [], cls = '') {
  if (DEMO) demo.popups.push({ x, y, main: String(main), lines, cls, t: demo.t });
  const el = document.createElement('div');
  el.className = 'popup ' + cls;
  el.style.left = Math.min(innerWidth - 80, Math.max(80, x)) + 'px';
  el.style.top = Math.max(60, y) + 'px';
  el.innerHTML = `<span>${main}</span>` + lines.map((l) => `<small class="${l.bonus ? 'is-bonus' : ''}">${l.text}</small>`).join('');
  $('popups').appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

function banner(text) {
  const b = $('banner');
  b.textContent = text;
  b.classList.remove('is-on');
  void b.offsetWidth;
  b.classList.add('is-on');
}

let runId = 0;

async function startGame(fromTitle) {
  const run = ++runId;
  sfx.initAudio();
  sfx.startAmbient();
  sfx.setAmbientLevel(0.05);
  let gyroOk = true;
  if (IS_TOUCH) gyroOk = await aim.requestGyro();

  if (fromTitle) {
    $('logo').classList.add('is-struck');
    sfx.uiTick();
    await wait(1100);
    if (run !== runId) return;
  }
  show('hud');
  Object.assign(game, {
    score: 0, shown: 0, time: TIME, shots: 0, hits: 0, bulls: 0, combo: 0, maxCombo: 0,
    bestShot: 0, cool: 0, fever: false, pendingEnd: -1, shareCanvas: null, blasted: false,
  });
  eye.setType(picked);
  eye.reset();
  eye.autoBlink = true;
  eye.colorSwap = () => {
    if (mode !== 'play') return;
    eye.setType(nextColor());
    updateHud();
    announceEye();
  };
  updateHud();
  $('score').textContent = '0';
  $('timeBox').classList.remove('is-low');
  moveTo(playPose());
  aim.center();
  $('hint').textContent = IS_TOUCH ? (gyroOk ? T().hintTouch : T().hintNoGyro) : T().hintPc;
  $('hint').style.opacity = 1;
  await wait(700);
  if (run !== runId) return;
  announceEye();
  mode = 'play';
  aim.enabled = true;
  document.body.classList.add('is-playing');
  $('reticle').classList.add('is-on');
}

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

aim.onChargeStart = () => {
  if (mode !== 'play') return;
  chargeHandle = sfx.chargeStart();
};

aim.onFire = () => {
  sfx.chargeStop(chargeHandle);
  chargeHandle = null;
  if (mode !== 'play' || game.pendingEnd >= 0) return;
  if (game.cool > 0) return;
  game.cool = COOLDOWN;
  game.shots++;
  $('hint').style.opacity = 0;

  raycaster.setFromCamera(new THREE.Vector2(aim.ndc.x, aim.ndc.y), camera);
  const fresh = eye.justOpened;
  const res = eye.hitTest(raycaster.ray);
  lasers.fire(res);
  const pan = THREE.MathUtils.clamp(aim.ndc.x * 0.6, -0.8, 0.8);
  sfx.fire(1);
  eye.react(res);

  const t = T();
  const x = aim.x;
  const y = aim.y - 34;
  if (res.kind === 'iris') {
    game.combo++;
    game.maxCombo = Math.max(game.maxCombo, game.combo);
    game.hits++;
    const bull = res.points >= 50;
    if (bull) game.bulls++;
    const cm = comboMult(game.combo);
    const om = fresh ? 1.5 : 1;
    const fm = game.fever ? 2 : 1;
    const gained = Math.round(res.points * eye.type.mult * cm * om * fm);
    game.score += gained;
    game.bestShot = Math.max(game.bestShot, gained);
    const lines = [{ text: `${bull ? t.bull + '　' : ''}${res.points} × ${eye.type.mult}` }];
    if (cm > 1) lines.push({ text: t.bonusCombo(cm.toFixed(1)), bonus: true });
    if (fresh) lines.push({ text: t.bonusOpen, bonus: true });
    if (game.fever) lines.push({ text: t.bonusFever, bonus: true });
    if (bull) {
      game.time += 1;
      lines.push({ text: t.timePlus, bonus: true });
    }
    sfx.hit(res.points, pan);
    popup(x, y, gained, lines, bull ? 'is-bull' : '');
  } else {
    game.combo = 0;
    if (res.kind === 'sclera') {
      sfx.flinch();
      popup(x, y, t.sclera, [], 'is-bad');
    } else if (res.kind === 'lid') {
      game.time = Math.max(0, game.time - 2);
      sfx.bounce(pan);
      popup(x, y, t.lid, [{ text: t.timeMinus }], 'is-bad');
    } else {
      sfx.miss();
      popup(x, y, t.miss, [], 'is-bad');
    }
  }
  updateHud();
};

// ---------------------------------------------------------------- 撃ち返し
function beginEnding() {
  mode = 'ending';
  game.endT = 0;
  aim.enabled = false;
  aim.charging = false;
  sfx.chargeStop(chargeHandle);
  lasers.setCharge(0);
  $('reticle').classList.remove('is-on');
  document.body.classList.remove('is-playing');
  $('hud').classList.remove('is-active');
  eye.autoBlink = false;
  eye.blinkPhase = 'open';
  eye.lookOverride = new THREE.Vector2(0, 0);
  eye.wide = 1;
  eye.redness = Math.max(eye.redness, 0.45);
  sfx.setAmbientLevel(0.12);
  sfx.counterCharge(2.1);
}

function updateEnding(dt) {
  game.endT += dt;
  const t = game.endT;
  if (t < 2.1) {
    eye.charge = Math.pow(t / 2.1, 1.6);
    eye.shake = Math.max(eye.shake, 0.25 + t * 0.35);
    eye.dil = Math.min(1, eye.dil + dt * 0.4);
    if (t > 1.5 && !game.shareCanvas) game.capture = true;
  } else if (!game.blasted) {
    game.blasted = true;
    sfx.counterBlast();
    lasers.counter(eye.pupilWorld());
    if (DEMO) {
      demo.blastAt = demo.t;
      return;
    }
    const f = $('flash');
    f.style.transition = 'opacity 0.12s ease-in';
    f.style.opacity = 1;
    const run = runId;
    setTimeout(() => {
      if (run !== runId) return;
      eye.charge = 0;
      eye.shake = 0;
      eye.wide = 0;
      eye.tempo = 1;
      eye.lookOverride = null;
      eye.autoBlink = true;
      eye.colorSwap = null;
      showResult();
      moveTo(titlePose(), true);
      f.style.transition = 'opacity 1.8s ease-out';
      f.style.opacity = 0;
    }, 260);
  }
}

function loadBest() {
  try { return Number(localStorage.getItem('eyebeam-best') || 0); } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('eyebeam-best', String(v)); } catch { /* 保存できなくても遊べる */ }
}
function rankOf(score) {
  return RANKS.find(([min]) => score >= min)[1];
}

function showResult() {
  mode = 'result';
  const t = T();
  const prev = loadBest();
  const best = Math.max(prev, game.score);
  if (game.score > prev) saveBest(game.score);
  $('resultScore').innerHTML = `<span>${game.score}</span><span class="rank" aria-label="${t.rankLabel}">${rankOf(game.score)}</span>`;
  $('resultBest').textContent = game.score > prev && prev > 0 ? t.newBest : t.best(best);
  const vals = [game.shots, game.hits, game.bulls, game.maxCombo, game.bestShot, `${Math.round(eye.redness * 100)}%`];
  $('resultDetail').innerHTML = t.detail.map((d, i) => `<dt>${d}</dt><dd>${vals[i]}</dd>`).join('');
  const lr = $('logoResult');
  lr.classList.add('is-struck');
  show('result');
  // 撃ち返されて「から」が戻る
  setTimeout(() => lr.classList.remove('is-struck'), 1300);
  $('logo').classList.remove('is-struck');
  sfx.setAmbientLevel(0.05);
}

$('start').addEventListener('click', () => startGame(true));
$('again').addEventListener('click', () => {
  sfx.uiTick();
  startGame(false);
});
$('save').addEventListener('click', saveImage);
$('toTop').addEventListener('click', goTitle);
$('quit').addEventListener('click', goTitle);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (mode === 'play' || mode === 'result')) goTitle();
});

// タイトルに戻る。プレイ中でも結果画面からでも
function goTitle() {
  runId++;
  sfx.uiTick();
  sfx.chargeStop(chargeHandle);
  chargeHandle = null;
  mode = 'title';
  aim.enabled = false;
  aim.charging = false;
  lasers.setCharge(0);
  $('reticle').classList.remove('is-on');
  document.body.classList.remove('is-playing');
  $('logo').classList.remove('is-struck');
  $('flash').style.opacity = 0;
  Object.assign(game, { pendingEnd: -1, blasted: false });
  eye.reset();
  eye.autoBlink = true;
  eye.colorSwap = null;
  eye.setType(picked);
  sfx.setAmbientLevel(0.05);
  show('title');
  requestAnimationFrame(() => moveTo(titlePose()));
}

// ---------------------------------------------------------------- 結果の画像
function snapshot(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}

async function saveImage() {
  sfx.uiTick();
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  const shot = game.shareCanvas;
  if (shot) {
    const area = { w: W, h: 860 };
    const aspect = area.w / area.h;
    let sw = shot.width;
    let sh = sw / aspect;
    if (sh > shot.height) { sh = shot.height; sw = sh * aspect; }
    sw *= 0.8;
    sh *= 0.8;
    g.drawImage(shot, (shot.width - sw) / 2, (shot.height - sh) / 2, sw, sh, 0, 30, area.w, area.h);
    const grd = g.createLinearGradient(0, 680, 0, 900);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, '#000');
    g.fillStyle = grd;
    g.fillRect(0, 680, W, 240);
  }
  try {
    await Promise.all([
      document.fonts.load('900 64px "Zen Kaku Gothic New"'),
      document.fonts.load('700 200px "Space Grotesk"'),
    ]);
  } catch { /* 代わりの書体で描く */ }
  const t = T();
  const L = 84;
  g.textAlign = 'left';
  g.fillStyle = '#f1eff5';
  g.font = '900 64px "Zen Kaku Gothic New", sans-serif';
  g.fillText('目からビーム', L, 980);
  g.font = '700 200px "Space Grotesk", sans-serif';
  g.fillText(String(game.score), L - 8, 1180);
  const sw = g.measureText(String(game.score)).width;
  g.fillStyle = '#d46bff';
  g.font = '700 84px "Space Grotesk", sans-serif';
  g.fillText(rankOf(game.score), L + sw + 24, 1180);
  g.fillStyle = '#9a96a3';
  g.font = '700 30px "Zen Kaku Gothic New", sans-serif';
  g.fillText(`${t.detail[2]} ${game.bulls}　${t.detail[3]} ${game.maxCombo}`, L, 1256);

  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'eye-beam.png', { type: 'image/png' });
  if (IS_TOUCH && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: t.shareTitle });
      return;
    } catch { /* 共有をやめたときは保存へ */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'eye-beam.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------------------------------------------------------------- 毎フレーム
const reticle = $('reticle');
const ring = reticle.querySelector('.ring');
const coolRing = $('cool');
const clock = new THREE.Clock();
const eyeScreen = new THREE.Vector3();
const followGaze = new THREE.Vector2();

function frame() {
  // 告知動画の書き出し中は、書き出し側が1コマずつ進める
  if (!demo.offline) tick(Math.min(clock.getDelta(), 0.05), clock.elapsedTime);
  requestAnimationFrame(frame);
}

function tick(dt, t) {
  if (demo.on) updateDemo(dt);
  aim.update(dt, t);
  const ndc = aim.ndc;

  if (poseT < 1) {
    poseT = Math.min(1, poseT + dt / 1.1);
    const k = 1 - Math.pow(1 - poseT, 3);
    pose.y = poseFrom.y + (poseTo.y - poseFrom.y) * k;
    pose.s = poseFrom.s + (poseTo.s - poseFrom.s) * k;
  }

  camera.position.set(ndc.x * (mode === 'play' ? 0.22 : 0.12), ndc.y * (mode === 'play' ? 0.22 : 0.12) * 0.6, camDist);
  camera.lookAt(0, pose.y * 0.15, 0);

  if (eye) {
    eye.group.position.y = pose.y;
    eye.group.scale.setScalar(pose.s);
    const look = mode === 'play' ? ndc : { x: ndc.x * 0.6, y: (ndc.y - 0.4) * 0.6 };
    // PCのタイトルでは、目がマウスを追う
    if (mode === 'title' && !IS_TOUCH) {
      camera.updateMatrixWorld();
      eyeScreen.copy(eye.group.position).project(camera);
      const mx = (aim.raw.x / innerWidth) * 2 - 1;
      const my = -(aim.raw.y / innerHeight) * 2 + 1;
      if (Number.isFinite(eyeScreen.x) && Number.isFinite(eyeScreen.y)) {
        followGaze.set((mx - eyeScreen.x) * 0.45, (my - eyeScreen.y) * 0.32);
      }
      eye.lookOverride = followGaze;
      eye.followSpeed = 10;
    } else if (eye.lookOverride === followGaze) {
      eye.lookOverride = null;
      eye.followSpeed = null;
    }
    eye.update(dt, t, look);
  }

  // 少しだけ視点を動かして、浮いている奥行きを見せる
  const par = mode === 'play' ? 0.22 : 0.12;
  camera.position.set(ndc.x * par, ndc.y * par * 0.6, camDist);
  camera.lookAt(0, pose.y * 0.15, 0);
  key.target.position.set(0, pose.y, 0);

  if (mode === 'play') {
    if (game.pendingEnd < 0) game.time -= dt;
    if (!game.fever && game.time <= FEVER) {
      game.fever = true;
      eye.tempo = 0.65;
      banner(T().fever);
      sfx.uiTick();
    }
    if (game.time <= 0 && game.pendingEnd < 0) {
      game.time = 0;
      game.pendingEnd = 0.6;
      aim.enabled = false;
    }
    if (game.pendingEnd >= 0) {
      game.pendingEnd -= dt;
      if (game.pendingEnd < 0) beginEnding();
    }
    game.cool = Math.max(0, game.cool - dt);
    $('time').textContent = Math.max(0, game.time).toFixed(1);
    $('timeBox').classList.toggle('is-low', game.time <= FEVER);
    $('bar').style.transform = `scaleX(${Math.min(1, Math.max(0, game.time / TIME))})`;
    lasers.setCharge(aim.charging ? Math.min(1, 0.25 + aim.chargeTime * 0.9) : 0);
  } else if (mode === 'ending') {
    updateEnding(dt);
  }

  // 点数はぱらぱらと増える
  if (game.shown !== game.score) {
    game.shown += (game.score - game.shown) * Math.min(1, dt * 10);
    if (Math.abs(game.score - game.shown) < 0.5) game.shown = game.score;
    $('score').textContent = Math.round(game.shown);
  }

  if (ogpBeams && ++ogpFrames > 20) {
    ogpBeams();
    ogpBeams = null;
  }
  lasers.update(dt);
  reticle.style.transform = `translate3d(${aim.x}px, ${aim.y}px, 0)`;
  ring.style.transform = `scale(${1.35 - aim.steadiness * 0.8})`;
  coolRing.setAttribute('stroke-dasharray', `${(game.cool / COOLDOWN) * 100} 100`);
  reticle.classList.toggle('is-cool', game.cool > 0);

  composer.render(dt);
  if (demo.on) drawDemo();
  if (game.capture) {
    game.capture = false;
    game.shareCanvas = snapshot(renderer.domElement);
  }
}

// ---------------------------------------------------------------- 告知動画の自動デモ（?demo=1）
// 押すと録画が始まり、タイトル → 連射 → 撃ち返し → 結果 を自動で流す。
// 録画は1080×1080で、終わるとローカルサーバーの recordings/ に保存される。
const DEMO = new URLSearchParams(location.search).has('demo');
const demo = { on: false, t: 0, popups: [], toast: null, rec: null, ctx: null, shots: [], next: 0, resultAt: 0, done: null };
const DEMO_COLORS = ['blue', 'white', 'red', 'black'];

function setupDemo() {
  mode = 'demo-wait';
  document.body.classList.add('is-demo');
  moveTo(playPose(), true);
  eye.setType('black');
  eye.lookOverride = new THREE.Vector2(0, 0);
  const b = document.createElement('button');
  b.className = 'demo-start';
  b.textContent = '録画を始める';
  b.addEventListener('click', () => { b.remove(); startDemo(); });
  document.body.appendChild(b);
}

async function startDemo() {
  try {
    await Promise.all([document.fonts.load('900 80px "Zen Kaku Gothic New"'), document.fonts.load('700 80px "Space Grotesk"')]);
  } catch { /* 代わりの書体で描く */ }
  const rec = document.createElement('canvas');
  rec.width = rec.height = 1080;
  demo.ctx = rec.getContext('2d');
  demo.canvas = rec;
  // 撃つ時刻と、瞳の中心からのずれ（px）。ほとんど中心、たまに外す
  const plan = [
    [2.7, 0, 0], [3.3, 0, 0], [3.9, 14, -8], [4.5, 0, 0], [5.1, 0, 0], [5.7, -20, 12],
    [6.3, 0, 0], [6.9, 120, 30], [7.5, 0, 0], [8.1, 0, 0], [8.7, 10, 6], [9.3, 0, 0], [9.9, 0, 0], [10.5, 0, 0],
  ];
  demo.shots = plan.map(([at, dx, dy]) => ({ at, dx, dy, charged: false }));
  Object.assign(demo, { next: 0, t: 0, popups: [], toast: null, events: [], blastAt: 0, resultAt: 0, finished: false });
  Object.assign(game, {
    score: 0, shown: 0, time: TIME, shots: 0, hits: 0, bulls: 0, combo: 0, maxCombo: 0,
    bestShot: 0, cool: 0, fever: false, pendingEnd: -1, shareCanvas: null, blasted: false,
  });
  eye.reset();
  eye.setType('black');
  eye.autoBlink = false;
  eye.lookOverride = new THREE.Vector2(0, 0);
  // 鳴った音は時刻つきで記録し、あとで1本の音声にする
  sfx.setLogger((name, args, id) => demo.events.push({ t: demo.t, name, args, id }));
  sfx.startAmbient();
  sfx.setAmbientLevel(0.06);
  mode = 'demo-intro';
  demo.on = true;
  demo.offline = true;

  // 30コマ/秒で1コマずつ描いて、JPEGで保存する
  const FPS = 30;
  let i = 0;
  for (; !demo.finished && i < FPS * 30; i++) {
    tick(1 / FPS, i / FPS);
    const blob = await new Promise((r) => rec.toBlob(r, 'image/jpeg', 0.93));
    await fetch(`/__upload?name=f_${String(i).padStart(5, '0')}.jpg`, { method: 'POST', body: blob });
  }
  const duration = i / FPS;
  sfx.setLogger(null);
  const buf = await sfx.renderOffline(demo.events, duration);
  await fetch('/__upload?name=demo.wav', { method: 'POST', body: toWav(buf) });
  demo.on = false;
  demo.offline = false;
  demo.done = { frames: i, duration, events: demo.events.length };
}

function toWav(buf) {
  const ch = buf.numberOfChannels;
  const len = buf.length;
  const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const str = (o, t) => [...t].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  data.setUint32(4, 36 + len * ch * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, ch, true);
  data.setUint32(24, buf.sampleRate, true);
  data.setUint32(28, buf.sampleRate * ch * 2, true);
  data.setUint16(32, ch * 2, true);
  data.setUint16(34, 16, true);
  str(36, 'data');
  data.setUint32(40, len * ch * 2, true);
  const chans = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, chans[c][i]));
      data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([data], { type: 'audio/wav' });
}

function updateDemo(dt) {
  demo.t += dt;
  const t = demo.t;
  if (mode === 'demo-intro' && t >= 2.2) {
    mode = 'play';
    eye.lookOverride = null;
    eye.autoBlink = true;
    eye.blinkT = 0;
    eye.openFor = 1.3;
    let i = 0;
    eye.colorSwap = () => {
      eye.setType(DEMO_COLORS[i++ % DEMO_COLORS.length]);
      updateHud();
      announceEye();
    };
    aim.enabled = true;
    announceEye();
  }
  if (mode === 'play') {
    const s = demo.shots[demo.next];
    const p = eye.pupilWorld(new THREE.Vector3()).project(camera);
    aim.raw.x = ((p.x + 1) / 2) * innerWidth + (s ? s.dx : 0);
    aim.raw.y = ((1 - p.y) / 2) * innerHeight + (s ? s.dy : 0);
    if (s && !s.charged && t >= s.at - 0.4) {
      s.charged = true;
      aim.charging = true;
      aim.chargeTime = 0;
      aim.onChargeStart();
    }
    if (s && t >= s.at) {
      aim.charging = false;
      game.cool = 0;
      aim.onFire();
      demo.next++;
    }
    if (t >= 11.0) beginEnding();
  }
  if (demo.blastAt && !demo.resultAt && t - demo.blastAt >= 0.26) {
    eye.charge = 0;
    eye.shake = 0;
    eye.wide = 0;
    eye.tempo = 1;
    eye.lookOverride = null;
    eye.autoBlink = true;
    eye.colorSwap = null;
    showResult();
    moveTo({ y: halfH * 0.4, s: 0.6 }, true);
    demo.resultAt = t;
  }
  if (demo.resultAt && t - demo.resultAt > 3.0) demo.finished = true;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// 「目〔から〕〔に〕ビーム」。strike は線の進み、ni は「に」の出方（0〜1）
function drawLogo(g, cx, cy, size, strike, ni, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.font = `900 ${size}px "Zen Kaku Gothic New", sans-serif`;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  const parts = ['目', 'から', 'に', 'ビーム'];
  const w = parts.map((p) => g.measureText(p).width);
  const niW = w[2] * ni;
  const total = w[0] + w[1] + niW + w[3];
  let x = cx - total / 2;
  g.fillStyle = '#f1eff5';
  g.fillText(parts[0], x, cy);
  x += w[0];
  g.fillStyle = strike > 0 ? `rgba(241,239,245,${1 - 0.6 * strike})` : '#f1eff5';
  g.fillText(parts[1], x, cy);
  if (strike > 0) {
    g.save();
    g.fillStyle = '#d46bff';
    g.shadowColor = '#d46bff';
    g.shadowBlur = size * 0.25;
    g.fillRect(x - size * 0.03, cy - size * 0.4, (w[1] + size * 0.05) * strike, Math.max(4, size * 0.08));
    g.restore();
  }
  x += w[1];
  if (ni > 0) {
    g.save();
    g.globalAlpha = alpha * ni;
    g.fillStyle = '#f1eff5';
    g.fillText(parts[2], x, cy);
    g.restore();
  }
  x += niW;
  g.fillStyle = '#f1eff5';
  g.fillText(parts[3], x, cy);
  g.restore();
}

function drawDemo() {
  const g = demo.ctx;
  const S = 1080;
  const css = Math.min(innerWidth, innerHeight);
  const ox = (innerWidth - css) / 2;
  const oy = (innerHeight - css) / 2;
  const src = renderer.domElement;
  const pr = src.width / innerWidth;
  g.drawImage(src, ox * pr, oy * pr, css * pr, css * pr, 0, 0, S, S);
  const k = S / css;
  const X = (x) => (x - ox) * k;
  const Y = (y) => (y - oy) * k;
  const t = demo.t;

  if (mode === 'demo-intro') {
    const strike = clamp01((t - 1.0) / 0.45);
    const ni = clamp01((t - 1.4) / 0.4);
    const grd = g.createLinearGradient(0, 760, 0, S);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.85)');
    g.fillStyle = grd;
    g.fillRect(0, 760, S, S - 760);
    drawLogo(g, S / 2, 950, 120, strike, ni, clamp01(t / 0.4));
  }

  if (mode === 'play') {
    g.save();
    g.fillStyle = '#f1eff5';
    g.font = '700 92px "Space Grotesk", sans-serif';
    g.textAlign = 'left';
    g.fillText(String(Math.round(game.shown)), 56, 130);
    g.font = '700 54px "Space Grotesk", sans-serif';
    g.textAlign = 'right';
    g.fillStyle = game.time <= FEVER ? '#ff6f8e' : '#f1eff5';
    g.fillText(Math.max(0, game.time).toFixed(1), S - 56, 112);
    if (game.combo >= 2) {
      g.textAlign = 'left';
      g.font = '700 30px "Space Grotesk", sans-serif';
      g.fillStyle = '#d46bff';
      g.fillText(`${game.combo} in a row ×${(1 + Math.min(game.combo - 1, 5) * 0.2).toFixed(1)}`, 60, 178);
    }
    g.restore();
    drawLogo(g, S / 2, S - 64, 50, 1, 1, 0.8);

    // 色が変わったときの表示
    if (demo.toast && t - demo.toast.t < 1.3) {
      const a = clamp01((t - demo.toast.t) / 0.15) * clamp01((1.3 - (t - demo.toast.t)) / 0.3);
      const ty = EYE_TYPES[demo.toast.key];
      const label = `${T().eyeName[demo.toast.key]}  ×${ty.mult}`;
      g.save();
      g.globalAlpha = a;
      g.font = '700 40px "Zen Kaku Gothic New", sans-serif';
      const tw = g.measureText(label).width + 140;
      const bx = S / 2 - tw / 2;
      g.fillStyle = 'rgba(10,10,14,0.75)';
      g.beginPath();
      g.roundRect(bx, 200, tw, 76, 38);
      g.fill();
      g.fillStyle = ty.swatch;
      g.beginPath();
      g.arc(bx + 50, 238, 16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f1eff5';
      g.textAlign = 'left';
      g.fillText(label, bx + 84, 252);
      g.restore();
    }

    // 照準
    const rx = X(aim.x);
    const ry = Y(aim.y);
    const rr = 34 * k * (1.35 - aim.steadiness * 0.8);
    g.save();
    g.strokeStyle = 'rgba(240,220,255,0.85)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(rx, ry, rr, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => {
      g.moveTo(rx + dx * rr * 1.25, ry + dy * rr * 1.25);
      g.lineTo(rx + dx * rr * 1.75, ry + dy * rr * 1.75);
    });
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(rx, ry, 4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // 得点が浮かぶ
  if (mode === 'play' || mode === 'ending') {
    demo.popups = demo.popups.filter((p) => t - p.t < 1.2);
    for (const p of demo.popups) {
      const age = t - p.t;
      const a = clamp01(age / 0.12) * clamp01((1.2 - age) / 0.5);
      const px = X(p.x);
      const py = Y(p.y) - age * 90;
      g.save();
      g.globalAlpha = a;
      g.textAlign = 'center';
      const bad = p.cls.includes('is-bad');
      g.font = bad ? '700 40px "Zen Kaku Gothic New", sans-serif' : `700 ${p.cls.includes('is-bull') ? 96 : 72}px "Space Grotesk", sans-serif`;
      g.fillStyle = bad ? '#bdb8c6' : '#ffffff';
      if (!bad) { g.shadowColor = '#d46bff'; g.shadowBlur = 30; }
      g.fillText(p.main, px, py);
      g.shadowBlur = 0;
      g.font = '700 28px "Zen Kaku Gothic New", sans-serif';
      p.lines.slice(0, 1).forEach((l, i) => {
        g.fillStyle = l.bonus ? '#d46bff' : '#bdb8c6';
        g.fillText(l.text, px, py + 44 + i * 34);
      });
      g.restore();
    }
  }

  // 撃ち返しの白飛び
  let fo = 0;
  if (demo.blastAt) {
    const bt = t - demo.blastAt;
    fo = bt < 0.26 ? clamp01(bt / 0.12) : clamp01(1 - (bt - 0.26) / 1.8);
  }
  if (fo > 0) {
    g.fillStyle = `rgba(255,255,255,${fo})`;
    g.fillRect(0, 0, S, S);
  }

  if (mode === 'result' && demo.resultAt) {
    const rt = t - demo.resultAt;
    const grd = g.createLinearGradient(0, 520, 0, S);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(0.35, 'rgba(0,0,0,0.85)');
    grd.addColorStop(1, '#000');
    g.fillStyle = grd;
    g.fillRect(0, 520, S, S - 520);
    // 撃ち返されて「から」が戻る
    const back = clamp01((rt - 0.9) / 0.5);
    drawLogo(g, S / 2, 720, 104, 1 - back, 1 - back, clamp01(rt / 0.4));
    g.save();
    g.globalAlpha = clamp01((rt - 0.3) / 0.4);
    g.textAlign = 'center';
    g.fillStyle = '#f1eff5';
    g.font = '700 170px "Space Grotesk", sans-serif';
    g.fillText(String(game.score), S / 2 - 40, 900);
    const sw = g.measureText(String(game.score)).width;
    g.fillStyle = '#d46bff';
    g.font = '700 84px "Space Grotesk", sans-serif';
    g.textAlign = 'left';
    g.fillText(rankOf(game.score), S / 2 - 40 + sw / 2 + 24, 900);
    g.textAlign = 'center';
    g.fillStyle = '#9a96a3';
    g.font = '500 36px "Space Grotesk", sans-serif';
    g.fillText('2232.co.jp/eye-beam', S / 2, 1010);
    g.restore();
  }
}

// ?ogp=1 で、OGP画像（1200×630）を撮るための構図にする
const OGP = new URLSearchParams(location.search).has('ogp');
let ogpBeams = null;
let ogpFrames = 0;

function setupOgp() {
  mode = 'ogp';
  document.body.classList.add('is-ogp');
  eye.setType('blue');
  eye.autoBlink = false;
  eye.lookOverride = new THREE.Vector2(0, 0);
  eye.redness = 0.3;
  eye.irisU.uHitPos.value.set(0, 0);
  moveTo({ y: 0, s: 0.86 }, true);
  eye.group.position.x = halfH * camera.aspect * 0.44;
  const ov = document.createElement('div');
  ov.className = 'ogp';
  ov.innerHTML = `
    <span class="mark">EYE BEAM</span>
    <div>
      <h1 class="logo is-struck"><span class="logo-jp"><span>目</span><span class="kara">から</span><span class="ni">に</span><span>ビーム</span></span></h1>
      <p>瞳の中心をねらって、ビームを撃つ。</p>
    </div>
    <span class="ogp-url">2232.co.jp/eye-beam</span>`;
  document.body.appendChild(ov);
  // 止まった2本のビーム。画面下の中央と右から瞳へ。描画が落ち着いてから置く
  ogpBeams = () => {
    camera.updateMatrixWorld(true);
    const end = eye.pupilWorld();
    const d = 1.6;
    const hy = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
    const hx = hy * camera.aspect;
    for (const sx of [0.08, 0.92]) {
      const a = camera.localToWorld(new THREE.Vector3(sx * hx, -hy * 1.08, -d));
      lasers.beam(a, end, { dur: 1e6, width: 0.05 });
    }
    lasers.flash(end, 0.5, 1e6);
  };
  setInterval(() => { eye.heat = 0.8; }, 200);
}

loadEye().then((e) => {
  eye = e;
  scene.add(eye.group);
  eye.setType(picked);
  if (OGP) {
    setupOgp();
    return;
  }
  if (DEMO) {
    setupDemo();
    return;
  }
  mode = 'title';
  moveTo(titlePose(), true);
  applyText();
});
requestAnimationFrame(frame);

// 確認用
window.__eyebeam = { game, lasers, get eye() { return eye; }, aim, get mode() { return mode; }, get ogpFrames() { return ogpFrames; } };
