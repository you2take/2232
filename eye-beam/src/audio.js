// 効果音はすべてその場で合成する（音声ファイルなし）

let ctx = null;
let master = null;
let dry = null;
let wet = null;
let noiseBuf = null;
let ambient = null;
let muted = false;
let outNode = null;
let recDest = null;
let schedAt = null; // オフライン書き出しで鳴らす時刻
let logFn = null; // 鳴った音を記録する（告知動画用）
let chargeSeq = 0;
const now = () => (schedAt ?? ctx.currentTime);

export function setLogger(fn) { logFn = fn; }

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  buildChain(new AC());
}

function buildChain(c) {
  ctx = c;
  ambient = null;
  recDest = null;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 10;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  comp.connect(ctx.destination);

  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(comp);
  outNode = comp;

  dry = ctx.createGain();
  dry.connect(master);

  // 暗い部屋の残響
  const verb = ctx.createConvolver();
  verb.buffer = makeImpulse(2.6, 2.4);
  wet = ctx.createGain();
  wet.gain.value = 0.32;
  wet.connect(verb);
  verb.connect(master);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function makeImpulse(seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const ch = buf.getChannelData(c);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

export function setMuted(v) {
  muted = v;
  if (master) master.gain.setTargetAtTime(v ? 0 : 0.8, now(), 0.05);
}
export function isMuted() { return muted; }

// 出力先：残響あり／なしを混ぜる
function bus(send = 0.3, pan = 0) {
  const g = ctx.createGain();
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) {
    p.pan.value = pan;
    g.connect(p);
    p.connect(dry);
    const s = ctx.createGain();
    s.gain.value = send;
    p.connect(s);
    s.connect(wet);
  } else {
    g.connect(dry);
  }
  return g;
}

function noise(t0, dur) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  src.start(t0, Math.random() * 1.5);
  src.stop(t0 + dur + 0.05);
  return src;
}

function env(param, t0, a, peak, d, end = 0.0001) {
  param.cancelScheduledValues(t0);
  param.setValueAtTime(0.0001, t0);
  param.exponentialRampToValueAtTime(peak, t0 + a);
  param.exponentialRampToValueAtTime(end, t0 + a + d);
}

// ---------------------------------------------------------------- 環境音
export function startAmbient() {
  if (logFn) logFn('startAmbient', [...arguments]);
  if (!ctx || ambient) return;
  const out = bus(0.6);
  out.gain.value = 0;
  out.gain.setTargetAtTime(0.05, now(), 2);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  lp.connect(out);
  const oscs = [55, 55.4, 82.4].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = i === 2 ? 0.25 : 0.5;
    o.connect(g);
    g.connect(lp);
    o.start();
    return o;
  });
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf;
  n.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 300;
  bp.Q.value = 0.7;
  const ng = ctx.createGain();
  ng.gain.value = 0.18;
  n.connect(bp);
  bp.connect(ng);
  ng.connect(lp);
  n.start();
  ambient = { out, oscs, n };
}

export function setAmbientLevel(v) {
  if (logFn) logFn('setAmbientLevel', [...arguments]);
  if (ambient) ambient.out.gain.setTargetAtTime(v, now(), 0.4);
}

// ---------------------------------------------------------------- ため
export function chargeStart() {
  const id = ++chargeSeq;
  if (logFn) logFn('chargeStart', [], id);
  if (!ctx) return { id };
  const t = now();
  const out = bus(0.25);
  out.gain.value = 0;
  out.gain.setTargetAtTime(0.16, t, 0.08);

  const o1 = ctx.createOscillator();
  o1.type = 'sawtooth';
  o1.frequency.setValueAtTime(140, t);
  o1.frequency.exponentialRampToValueAtTime(620, t + 1.4);
  const o2 = ctx.createOscillator();
  o2.type = 'sine';
  o2.frequency.setValueAtTime(280, t);
  o2.frequency.exponentialRampToValueAtTime(1240, t + 1.4);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 9;
  lp.frequency.setValueAtTime(300, t);
  lp.frequency.exponentialRampToValueAtTime(3200, t + 1.4);

  // うなり
  const lfo = ctx.createOscillator();
  lfo.frequency.setValueAtTime(7, t);
  lfo.frequency.linearRampToValueAtTime(22, t + 1.4);
  const lfoG = ctx.createGain();
  lfoG.gain.value = 0.35;
  const trem = ctx.createGain();
  trem.gain.value = 0.65;
  lfo.connect(lfoG);
  lfoG.connect(trem.gain);

  o1.connect(lp);
  const g2 = ctx.createGain();
  g2.gain.value = 0.35;
  o2.connect(g2);
  g2.connect(lp);
  lp.connect(trem);
  trem.connect(out);
  [o1, o2, lfo].forEach((o) => o.start(t));
  return { id, out, nodes: [o1, o2, lfo] };
}

export function chargeStop(h) {
  if (logFn) logFn('chargeStop', [h && h.id]);
  if (!ctx || !h || !h.out) return;
  const t = now();
  h.out.gain.cancelScheduledValues(t);
  h.out.gain.setTargetAtTime(0, t, 0.02);
  h.nodes.forEach((o) => o.stop(t + 0.15));
}

// ---------------------------------------------------------------- 発射
export function fire(power = 1) {
  if (logFn) logFn('fire', [...arguments]);
  if (!ctx) return;
  const t = now();
  [-0.55, 0.55].forEach((pan, i) => {
    const out = bus(0.35, pan);
    out.gain.value = 0.9;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f0 = 2400 + i * 140;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.32);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3;
    bp.frequency.setValueAtTime(3000, t);
    bp.frequency.exponentialRampToValueAtTime(400, t + 0.3);
    const g = ctx.createGain();
    env(g.gain, t, 0.004, 0.35 * power, 0.32);
    o.connect(bp);
    bp.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.4);
  });

  // 空気が裂ける音
  const out = bus(0.4);
  const n = noise(t, 0.3);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(5000, t);
  hp.frequency.exponentialRampToValueAtTime(900, t + 0.25);
  const ng = ctx.createGain();
  env(ng.gain, t, 0.002, 0.3 * power, 0.25);
  n.connect(hp);
  hp.connect(ng);
  ng.connect(out);

  // 低い衝撃
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(120, t);
  sub.frequency.exponentialRampToValueAtTime(38, t + 0.25);
  const sg = ctx.createGain();
  env(sg.gain, t, 0.004, 0.7 * power, 0.28);
  sub.connect(sg);
  sg.connect(out);
  sub.start(t);
  sub.stop(t + 0.35);
}

// ---------------------------------------------------------------- 命中
const BELL = { 50: [880, 1318.5, 1760, 2637], 30: [659.3, 987.8, 1318.5], 20: [523.3, 784], 10: [440, 659.3], 5: [392] };

export function hit(points, pan = 0) {
  if (logFn) logFn('hit', [...arguments]);
  if (!ctx) return;
  const t = now() + 0.03;

  // じゅっと焼ける音
  const out = bus(0.3, pan);
  const n = noise(t, 0.9);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2400;
  const crackle = ctx.createGain();
  crackle.gain.value = 0;
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const tt = t + (i / steps) * 0.8;
    crackle.gain.setValueAtTime(Math.random() < 0.55 ? (1 - i / steps) * 0.5 : 0.02, tt);
  }
  crackle.gain.linearRampToValueAtTime(0, t + 0.85);
  n.connect(hp);
  hp.connect(crackle);
  crackle.connect(out);

  // 点数ごとの澄んだ音
  const tones = BELL[points] || [330];
  tones.forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = ctx.createGain();
    const peak = (points >= 50 ? 0.22 : 0.14) / (1 + i * 0.5);
    env(g.gain, t + i * 0.035, 0.004, peak, points >= 50 ? 2.2 : 1.1);
    const b = bus(0.7, pan);
    o.connect(g);
    g.connect(b);
    o.start(t + i * 0.035);
    o.stop(t + 2.5);
  });
}

// まぶたで弾かれる
export function bounce(pan = 0) {
  if (logFn) logFn('bounce', [...arguments]);
  if (!ctx) return;
  const t = now() + 0.02;
  const out = bus(0.4, pan);
  [1180, 1693, 2471].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.4);
    const g = ctx.createGain();
    env(g.gain, t, 0.002, 0.16 / (i + 1), 0.45);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.5);
  });
  const th = ctx.createOscillator();
  th.type = 'sine';
  th.frequency.setValueAtTime(220, t);
  th.frequency.exponentialRampToValueAtTime(70, t + 0.12);
  const tg = ctx.createGain();
  env(tg.gain, t, 0.002, 0.5, 0.14);
  th.connect(tg);
  tg.connect(out);
  th.start(t);
  th.stop(t + 0.2);
}

// 暗闇へ抜ける
export function miss() {
  if (logFn) logFn('miss', [...arguments]);
  if (!ctx) return;
  const t = now();
  const out = bus(0.8);
  const n = noise(t, 1.2);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(1800, t);
  bp.frequency.exponentialRampToValueAtTime(200, t + 1.1);
  const g = ctx.createGain();
  env(g.gain, t, 0.05, 0.12, 1.0);
  n.connect(bp);
  bp.connect(g);
  g.connect(out);
}

// まばたき
export function blink() {
  if (logFn) logFn('blink', [...arguments]);
  if (!ctx) return;
  const t = now();
  const out = bus(0.15);
  const n = noise(t, 0.08);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  const g = ctx.createGain();
  env(g.gain, t, 0.004, 0.05, 0.06);
  n.connect(lp);
  lp.connect(g);
  g.connect(out);
}

// 白目に当たって、目がびくっとする
export function flinch() {
  if (logFn) logFn('flinch', [...arguments]);
  if (!ctx) return;
  const t = now() + 0.02;
  const out = bus(0.3);
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(320, t + 0.08);
  const g = ctx.createGain();
  env(g.gain, t, 0.004, 0.12, 0.12);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.2);
}

export function uiTick() {
  if (logFn) logFn('uiTick', [...arguments]);
  if (!ctx) return;
  const t = now();
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = 1320;
  const g = ctx.createGain();
  env(g.gain, t, 0.002, 0.06, 0.08);
  o.connect(g);
  g.connect(bus(0.4));
  o.start(t);
  o.stop(t + 0.12);
}

// ---------------------------------------------------------------- 撃ち返し
export function counterCharge(seconds) {
  if (logFn) logFn('counterCharge', [...arguments]);
  if (!ctx) return;
  const t = now();
  const out = bus(0.5);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(40, t);
  o.frequency.exponentialRampToValueAtTime(900, t + seconds);
  const o2 = ctx.createOscillator();
  o2.type = 'square';
  o2.frequency.setValueAtTime(41.5, t);
  o2.frequency.exponentialRampToValueAtTime(905, t + seconds);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 6;
  lp.frequency.setValueAtTime(120, t);
  lp.frequency.exponentialRampToValueAtTime(5000, t + seconds);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.28, t + seconds);
  g.gain.setValueAtTime(0.0001, t + seconds + 0.01);
  o.connect(lp);
  o2.connect(lp);
  lp.connect(g);
  g.connect(out);
  o.start(t);
  o2.start(t);
  o.stop(t + seconds + 0.05);
  o2.stop(t + seconds + 0.05);
}

export function counterBlast() {
  if (logFn) logFn('counterBlast', [...arguments]);
  if (!ctx) return;
  const t = now();
  const out = bus(0.9);
  const n = noise(t, 2.4);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(12000, t);
  lp.frequency.exponentialRampToValueAtTime(300, t + 2.2);
  const g = ctx.createGain();
  env(g.gain, t, 0.005, 0.9, 2.3);
  n.connect(lp);
  lp.connect(g);
  g.connect(out);
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(90, t);
  sub.frequency.exponentialRampToValueAtTime(28, t + 1.6);
  const sg = ctx.createGain();
  env(sg.gain, t, 0.005, 1.0, 1.8);
  sub.connect(sg);
  sg.connect(out);
  sub.start(t);
  sub.stop(t + 2);
}

// 瞳の色が変わった合図。難しいほど高い音
export function colorCue(level) {
  if (logFn) logFn('colorCue', [...arguments]);
  if (!ctx) return;
  const t = now();
  const base = [262, 349, 466, 622][level - 1] || 349;
  const out = bus(0.5);
  [1, 1.5].forEach((r, i) => {
    const o = ctx.createOscillator();
    o.type = level >= 4 ? 'triangle' : 'sine';
    o.frequency.value = base * r;
    const g = ctx.createGain();
    env(g.gain, t + i * 0.06, 0.004, 0.07, 0.35);
    o.connect(g);
    g.connect(out);
    o.start(t + i * 0.06);
    o.stop(t + 0.6);
  });
}

// 録画用に、鳴っている音をそのまま流す
export function getStream() {
  if (!ctx || !outNode) return null;
  if (!recDest) {
    recDest = ctx.createMediaStreamDestination();
    outNode.connect(recDest);
  }
  return recDest.stream;
}

// 記録した音を同じ時刻に鳴らし直して、1本の音声にする（告知動画用）
export async function renderOffline(events, duration) {
  const saved = { ctx, master, dry, wet, noiseBuf, ambient, outNode, recDest, logFn };
  const sr = 48000;
  const off = new OfflineAudioContext(2, Math.ceil(sr * duration), sr);
  buildChain(off);
  logFn = null;
  const fns = { startAmbient, setAmbientLevel, fire, hit, bounce, miss, blink, flinch, uiTick, counterCharge, counterBlast, colorCue };
  const charges = {};
  for (const ev of events) {
    schedAt = Math.max(0, ev.t);
    if (ev.name === 'chargeStart') charges[ev.id] = chargeStart();
    else if (ev.name === 'chargeStop') chargeStop(charges[ev.args[0]]);
    else if (fns[ev.name]) fns[ev.name](...ev.args);
  }
  schedAt = null;
  const buf = await off.startRendering();
  ({ ctx, master, dry, wet, noiseBuf, ambient, outNode, recDest, logFn } = saved);
  return buf;
}
