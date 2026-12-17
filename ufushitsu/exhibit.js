"use strict";
const $ = (selector) => document.querySelector(selector);
const stage = $("#stage"),
  surface = $("#surface"),
  water = $("#water"),
  ink = $("#ink");
const art = [
  ["roof", "第一景", "山を逆さに、雨が降る。", "トタン屋根"],
  ["leaves", "第二景", "ひと葉に、森が宿る。", "木の葉"],
  ["glass", "第三景", "街の灯が、窓を伝う。", "窓ガラス"],
];
const player = new RainPlayer();
let dew;
let rainfall;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-aspect-ratio: 4/5)");
const modes = [...document.querySelectorAll("nav button")];
const samples = [...document.querySelectorAll("#samples button")];
const ctx = ink.getContext("2d");
const lens = { x: 0.5, y: 0.5, r: 0 };
const aim = { x: 0, y: 0 },
  cursor = { x: 0, y: 0 };
let selected = 0,
  playing = false,
  drops = [],
  lines = [],
  pointer = null,
  width = 0,
  height = 0;
let frame = 0,
  last = 0,
  lastCue = 0,
  activeVoice = null,
  idleTimer,
  serial = 0;
let loopMode = "off",
  loopStart = 0,
  events = [],
  nextNote = 0,
  loopCount = 0;
const cycle = 4000;
const sphere = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  a: 0,
  bounds: [0.491, 0.38, 0.33],
  over: false,
};
let renderer,
  initialized = false;
function prepare() {
  if (initialized) return;
  initialized = true;
  dew ??= createDew();
  rainfall ??= makeRain();
  try {
    renderer = waterSurface(water);
  } catch (e) {
    console.warn(e.message);
  }
  show();
}
function moveSphere(dt) {
  const ratio = selected === 0 && narrow.matches ? 864 / 1824 : 1672 / 941;
  const [cx, cy, r] = sphere.bounds;
  const aspect = width / height;
  const dx = ((aim.x * Math.min(1, aspect / ratio) + 0.5 - cx) * ratio) / r;
  const sy = Math.min(1, ratio / aspect);
  const dy =
    ((aim.y + 0.5) * sy + (aspect > 0.8 ? 0.19 : 0.5) * (1 - sy) - cy) / r;
  const d = Math.hypot(dx, dy);
  const a =
    sphere.over && selected !== 2
      ? Math.min(1, Math.max(0, (1.62 - d) * 1.8))
      : 0;
  const delta = Math.min(dt / 16.67, 2);
  for (const axis of ["x", "y"]) {
    const v = "v" + axis;
    const goal = (axis === "x" ? dx : dy) * a;
    sphere[v] += (goal - sphere[axis]) * 0.042 * delta;
    sphere[v] *= Math.pow(0.79, delta);
    sphere[axis] += sphere[v] * delta;
  }
  sphere.a += (a - sphere.a) * 0.14 * delta;
}
water.addEventListener("webglcontextlost", () => {
  renderer = null;
  stage.classList.remove("live");
});
function resize() {
  rainfall?.clear();
  width = stage.clientWidth;
  height = stage.clientHeight;
  const scale = Math.min(
    devicePixelRatio,
    2,
    Math.sqrt(2400000 / (width * height)),
  );
  for (const layer of [ink, water]) {
    layer.width = Math.round(width * scale);
    layer.height = Math.round(height * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  refresh();
}
const cache = new Map();
const offline =
  location.protocol === "file:"
    ? new Promise((resolve) => {
        const pack = document.createElement("script");
        pack.src = "assets/offline.js";
        pack.onload = pack.onerror = resolve;
        document.head.append(pack);
      })
    : Promise.resolve();
async function load(name) {
  await offline;
  if (!cache.has(name)) {
    const image = new Image();
    image.src = window.offlineArt?.[name] || "assets/" + name + ".webp";
    cache.set(
      name,
      image.decode().then(() => image),
    );
  }
  return cache.get(name);
}
async function show() {
  const id = ++serial;
  const name = selected === 0 && narrow.matches ? "portrait" : art[selected][0];
  try {
    const image = await load(name);
    if (id !== serial) return;
    $("picture source").srcset = image.src;
    $("#poster").src = image.src;
    sphere.bounds =
      name === "portrait"
        ? [0.496, 0.522, 0.129]
        : name === "leaves"
          ? [0.484, 0.41, 0.181]
          : name === "roof"
            ? [0.491, 0.38, 0.33]
            : [-2, -2, 0.1];
    if (renderer) {
      renderer.change(image, performance.now(), selected);
      stage.classList.add("live");
    }
    refresh();
  } catch (e) {
    stage.classList.remove("live");
    console.warn(e.message);
  }
}
function status(text, error = false) {
  $("#message").textContent = text;
  $("#message").className = error ? "error" : "sr";
}
function fail() {
  status("音を再生できません。ブラウザの音声設定をご確認ください。", true);
}
async function rain(on) {
  playing = on;
  $("#play").setAttribute("aria-pressed", String(on));
  $("#play-text").textContent = on ? "雨を止める" : "雨を降らす";
  if (!on) {
    player.generation++;
    player.releaseVoice();
    return;
  }
  try {
    if (await player.start(selected)) {
      status(art[selected][3] + "の雨音を再生中");
      refresh();
    }
  } catch {
    rain(false);
    fail();
  }
}
function choose(index) {
  if (selected === index) return;
  rainfall?.clear();
  selected = index;
  arrangeScene?.(index);
  drops = [];
  lines = [];
  document.body.dataset.part = index;
  $("#part").textContent = art[index][1];
  $("#poem").textContent = art[index][2];
  modes.forEach((el, i) =>
    el.setAttribute("aria-pressed", String(i === index)),
  );
  show();
  if (playing) rain(true);
  status(art[index][3]);
}
function looping(state) {
  loopMode = state;
  $("#loop").setAttribute("aria-pressed", String(state !== "off"));
  const [caption, label] = {
    off: ["反復", "指で奏でた4秒間を繰り返す"],
    armed: ["待機", "一音目から録音。押して取り消す"],
    record: ["記録中", "録音を取り消す"],
    replay: ["消す", "反復を消す"],
  }[state];
  $("#loop-text").textContent = caption;
  $("#loop").setAttribute("aria-label", label);
  $("#hint").textContent =
    state === "armed"
      ? "最初の一音から、四秒を繰り返す"
      : "絵に触れ、なぞって奏でる";
  if (state === "armed") stage.classList.remove("touched");
  if (state === "off" || state === "armed") {
    events = [];
    nextNote = 0;
    loopCount = 0;
    $("#progress").style.strokeDashoffset = 1;
  }
  status(label);
  refresh();
}
function stop() {
  rain(false);
  looping("off");
  player.stop();
  pointer = null;
  stage.classList.remove("drawing");
  drops = [];
  lines = [];
  rainfall?.clear();
  refresh();
}
async function strike(note, replay = false) {
  const { kind, x, y, strength } = note;
  const now = performance.now();
  if (!replay) {
    if (
      !reduced.matches &&
      (selected === 2 || !rainfall || y * height < rainfall.floor())
    )
      dew?.push(x, y);
    if (loopMode === "armed") {
      loopStart = now;
      looping("record");
    }
    if (loopMode === "record" && now - loopStart < cycle)
      events.push({ ...note, t: now - loopStart });
  }
  const onLake =
    !reduced.matches &&
    rainfall &&
    selected !== 2 &&
    y * height >= rainfall.floor();
  if (onLake)
    rainfall.strike(
      x * width,
      y * height,
      strength * (replay ? 0.76 : 1.16),
      now,
      true,
    );
  else
    drops.push({
      ...note,
      born: now,
      strength: strength * (replay ? 0.66 : 1),
      replay,
    });
  if (note.from) lines.push({ ...note, born: now, replay });
  refresh();
  try {
    if (await player.drop(kind, x, y))
      player.resonate(kind, x, y, strength * (replay ? 0.66 : 1));
  } catch {
    fail();
  }
}
function updateScore(now) {
  if (loopMode === "off" || loopMode === "armed") return;
  const elapsed = now - loopStart;
  const turn = Math.floor(elapsed / cycle);
  const t = elapsed % cycle;
  $("#progress").style.strokeDashoffset = 1 - t / cycle;
  if (turn > loopCount) {
    if (loopMode === "record") looping("replay");
    loopCount = turn;
    nextNote = 0;
  }
  if (loopMode === "replay") {
    while (nextNote < events.length && events[nextNote].t <= t) {
      const event = events[nextNote++];
      if (t - event.t < 200) strike(event, true);
    }
  }
}
function cues(now) {
  const voice = player.voice;
  if (!voice || reduced.matches) return;
  const t =
    (player.context.currentTime - voice.start) % voice.source.buffer.duration;
  if (voice !== activeVoice || lastCue > t) lastCue = 0;
  for (const cue of player.cues.get(voice.kind)) {
    if (cue.time > Math.max(lastCue, t - 0.09) && cue.time <= t)
      rainfall?.hitCue(cue, now - (t - cue.time) * 1000);
  }
  lastCue = t;
  activeVoice = voice;
}
function ellipse(x, y, a, b, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, a, b, rotation, 0, 2 * Math.PI);
}
function glints(now) {
  ctx.clearRect(0, 0, width, height);
  rainfall?.paint(now);
  for (const seg of lines) {
    if (reduced.matches) break;
    const t = (now - seg.born) / 1500;
    const alpha = (1 - t) ** 2;
    ctx.lineCap = "round";
    const x0 = seg.from.x * width,
      y0 = seg.from.y * height,
      x1 = seg.x * width,
      y1 = seg.y * height;
    const sign = seg.kind === 1 ? -1 : 1;
    for (let k = 0; k < 5; k++) {
      ctx.strokeStyle = k === 0 && !seg.replay ? "#ff4223" : "#ffedc9";
      ctx.globalAlpha = alpha * (k === 0 ? 0.98 : 0.66);
      ctx.lineWidth = k === 0 ? 2.3 : 0.7;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = i / 12;
        const x = x0 + (x1 - x0) * a;
        const y = y0 + (y1 - y0) * a;
        const dy =
          (k - 2) * Math.sin(x * 0.012 + y * 0.014 + t * 4 + k * 0.15) * t * 40;
        const u = x + dy * 0.35,
          v = y + (dy + t * t * 78) * sign;
        i === 0 ? ctx.moveTo(u, v) : ctx.lineTo(u, v);
      }
      ctx.stroke();
    }
  }
  for (const d of drops) {
    const age = Math.max(0, now - d.born) / 1000;
    const x = d.x * width,
      y = d.y * height;
    const alpha = Math.max(0, 1 - age / 1.48) * d.strength;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = d.replay ? "#ffedc4" : "#fa3f25";
    if (reduced.matches) {
      ellipse(x, y, 5, 5);
      ctx.fill();
      continue;
    }
    if (d.auto || (selected === 2 && renderer)) continue;
    const size = Math.min(1, height / 660);
    const r = (3 + Math.sqrt(age) * 145) * size;
    ctx.strokeStyle = "#fff5dd";
    ctx.lineWidth = 0.85;
    if (!d.auto) {
      ellipse(x, y, 3.4, 3.4);
      ctx.fill();
    }
    ctx.fillStyle = "#fff7da";
    const squash = d.leaf
      ? 0.13
      : d.kind === 0
        ? 0.46
        : d.kind === 1
          ? 0.77
          : 1;
    if (d.kind === 2) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y + age * age * 112);
      ctx.stroke();
      ellipse(x + 2, y + age * age * 112, 2, 4);
      ctx.fill();
    }
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = alpha * (1 - k * 0.25);
      const rad = r * (1 - k * 0.16);
      ellipse(x, y, rad, rad * squash, d.kind === 1 ? -0.53 : 0);
      ctx.stroke();
    }
    for (let i = 0; i < (d.auto ? 4 : 22); i++) {
      const angle = i * 2.39996 + d.x * 9;
      const speed = 0.32 + (0.66 * ((i * 37) % 17)) / 17;
      const dx = Math.cos(angle) * r * speed;
      const dy =
        Math.sin(angle) * r * speed * squash +
        (age * age * 110 - age * 132 * speed) * (d.kind === 1 ? -1 : 1);
      const s = i % 4 === 0 ? 1.6 : 0.78;
      ctx.globalAlpha = alpha;
      ellipse(x + dx, y + dy, s, s * 1.45, angle);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
function animate(now) {
  frame = 0;
  if (document.hidden) return;
  const still = reduced.matches;
  const interval = still ? 40 : pointer || drops.length || playing ? 15 : 32;
  if (now - last < interval) {
    refresh();
    return;
  }
  const field = renderer
    ? dew.update(selected, now, Math.min(0.065, (now - last) / 1000), still)
    : null;
  moveSphere(now - last);
  last = now;
  cursor.x += (aim.x - cursor.x) * 0.09;
  cursor.y += (aim.y - cursor.y) * 0.09;
  updateScore(now);
  cues(now);
  drops = drops.filter((d) => now - d.born < (still ? 280 : 1500));
  lines = lines.filter((d) => !still && now - d.born < 1500);
  glints(now);
  const held = pointer && now - pointer.time > 260;
  if (held && selected !== 2) {
    lens.x = pointer.x;
    lens.y = pointer.y;
  }
  lens.r +=
    ((held && selected !== 2 ? Math.min(0.19, (width / height) * 0.29) : 0) -
      lens.r) *
    0.13;
  if (!renderer && held && !still) {
    const x = lens.x * width,
      y = lens.y * height,
      r = lens.r * height;
    ctx.save();
    ctx.globalAlpha = 1;
    ellipse(x, y, r, r);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(1.32, -1.32);
    const img = $("#poster"),
      scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    const w = img.naturalWidth * scale,
      h = img.naturalHeight * scale;
    ctx.drawImage(img, (width - w) / 2 - x, (height - h) / 2 - y, w, h);
    ctx.restore();
  }
  renderer?.render(now, drops, cursor, still, lens, sphere, field, selected);
  if (
    (!still &&
      (renderer || pointer || lens.r > 0.001 || rainfall?.hasRings())) ||
    drops.length ||
    playing ||
    loopMode === "record" ||
    loopMode === "replay"
  )
    refresh();
}
function refresh() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(animate);
}
function position(e) {
  return {
    x: Math.max(0, Math.min(1, e.clientX / width)),
    y: Math.max(0, Math.min(1, e.clientY / height)),
  };
}
function draw(e, first) {
  const p = position(e);
  const now = performance.now();
  const distance = first
    ? 0
    : Math.hypot((p.x - pointer.x) * width, (p.y - pointer.y) * height);
  if (!first && (distance < 11 || now - pointer.time < 64)) return;
  strike({
    ...p,
    from: first ? null : { x: pointer.x, y: pointer.y },
    kind: selected,
    strength: first ? 1 : 0.7,
  });
  pointer = { ...p, id: e.pointerId, time: now };
  clearTimeout(idleTimer);
  stage.classList.add("touched", "drawing");
}
surface.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || pointer) return;
  sphere.over = true;
  const pt = position(e);
  aim.x = pt.x - 0.5;
  aim.y = pt.y - 0.5;
  surface.setPointerCapture(e.pointerId);
  draw(e, true);
});
surface.addEventListener("pointermove", (e) => {
  sphere.over = true;
  const p = position(e);
  aim.x = p.x - 0.5;
  aim.y = p.y - 0.5;
  if (pointer?.id === e.pointerId) draw(e, false);
});
surface.addEventListener("lostpointercapture", (e) => {
  if (pointer?.id !== e.pointerId) return;
  if (e.pointerType !== "mouse") sphere.over = false;
  pointer = null;
  idleTimer = setTimeout(() => stage.classList.remove("drawing"), 1250);
});
surface.addEventListener("click", (e) => {
  if (e.detail === 0) {
    strike({ x: 0.5, y: 0.46, kind: selected, strength: 1 });
    stage.classList.add("touched");
  }
});
$("#play").onclick = () => rain(!playing);
$("#loop").onclick = () => looping(loopMode === "off" ? "armed" : "off");
modes.forEach((el, i) => (el.onclick = () => choose(i)));
$("#about").onclick = () => {
  $("#notes").showModal();
  drawSamples();
};
$("#notes").onclick = (e) => {
  if (
    e.target === $("#notes") &&
    (e.clientX < e.target.offsetLeft ||
      e.clientX > e.target.offsetLeft + e.target.offsetWidth ||
      e.clientY < e.target.offsetTop ||
      e.clientY > e.target.offsetTop + e.target.offsetHeight)
  )
    e.target.close();
};
function drawSamples() {
  samples.forEach((button, index) => {
    const canvas = button.querySelector("canvas");
    const w = (canvas.width = canvas.clientWidth * 2),
      h = (canvas.height = 64);
    const g = canvas.getContext("2d"),
      pcm = player.strike(index, 3);
    g.fillStyle = button.classList.contains("sounding") ? "#e63925" : "#090909";
    for (let x = 0; x < w; x += 4) {
      let peak = 0;
      for (
        let i = Math.floor((pcm.length * x) / w);
        i < Math.min(pcm.length, (pcm.length * (x + 4)) / w);
        i++
      )
        peak = Math.max(peak, Math.abs(pcm[i]));
      const v = Math.max(1, Math.min(h, peak * h * 1.45));
      g.fillRect(x, (h - v) / 2, 2, v);
    }
  });
}
samples.forEach(
  (button, index) =>
    (button.onclick = () => {
      stop();
      choose(index);
      player.drop(index, 0.5, 0.55).catch(fail);
      button.classList.add("sounding");
      drawSamples();
      setTimeout(() => {
        button.classList.remove("sounding");
        drawSamples();
      }, 440);
    }),
);

document.addEventListener("keydown", (e) => {
  if ($("#notes").open || e.metaKey || e.altKey || e.ctrlKey) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    choose((selected + (e.key === "ArrowLeft" ? 2 : 1)) % 3);
  }
  if (e.key === "Escape") stop();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
  else refresh();
});
window.addEventListener("pagehide", stop);
window.addEventListener("resize", () => {
  resize();
  if ($("#notes").open) drawSamples();
});
narrow.addEventListener("change", show);
reduced.addEventListener("change", refresh);
surface.addEventListener("pointerleave", () => {
  sphere.over = false;
  aim.x = aim.y = 0;
});
for (const event of ["pointerdown", "pointermove", "keydown"]) {
  window.addEventListener(
    event,
    () => requestAnimationFrame(() => setTimeout(prepare, 0)),
    { once: true },
  );
}
resize();
// マウスを動かさなくても、原画が表示されたあとで雲が流れ始める。
window.addEventListener(
  "load",
  () => {
    if (!reduced.matches) setTimeout(prepare, 1250);
  },
  { once: true },
);
