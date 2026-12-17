"use strict";
// 画面と同じ縦横比の水膜。赤は厚さ、緑は曇りが取れた跡。
function createDew() {
  const field = document.createElement("canvas"),
    g = field.getContext("2d", { alpha: false });
  const film = document.createElement("canvas"),
    f = film.getContext("2d", { alpha: false });
  const bead = document.createElement("canvas");
  bead.width = bead.height = 64;
  const c = bead.getContext("2d");
  const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    grad.addColorStop(t, "rgba(245,0,0," + Math.pow(1 - t * t, 0.71) + ")");
  }
  c.fillStyle = grad;
  c.fillRect(0, 0, 64, 64);
  let w = 0,
    h = 0,
    kind = -1,
    time = 0,
    pool = [],
    runners = [],
    spawn = 0,
    scale = 1,
    lastHit = -1;
  const R = Math.random;
  let nextBead = 0;
  function seed() {
    return {
      x: R() * w,
      y: R() * h,
      r: (1.05 + R() ** 3.6 * 4.2) * scale,
      shape: 0.89 + R() * 0.38,
    };
  }
  function add(x, y, r, v = 0) {
    runners.push({
      x,
      y,
      r,
      v,
      phase: R() * 7,
      wait: R() * 0.42,
      friction: 0.61 + 0.64 * R(),
      lean: (R() - 0.5) * 0.08,
    });
    if (
      runners.length > Math.max(6, Math.min(1, w / 1200) * (playing ? 31 : 17))
    )
      runners.shift();
  }
  function reset(index) {
    kind = index;
    pool = [];
    runners = [];
    time = 0;
    spawn = 0;
    lastHit = -1;
    nextBead = 0.18;
    const s = Math.min(1.5, 1440 / width, 1100 / height);
    w = field.width = film.width = Math.round(width * s);
    h = field.height = film.height = Math.round(height * s);
    scale = Math.min(0.76, Math.max(0.49, h / 1450), Math.max(0.49, w / 1320));
    if (kind === 2) {
      pool = Array.from(
        { length: Math.min(3400, Math.round((w * h) / 430)) },
        seed,
      );
      for (let i = 0; i < Math.max(5, w / 110); i++)
        add(w * R(), h * R(), scale * (5 + 6 * R() ** 1.6), 100 * R());
    }
  }
  function dot(x, y, r, ry = r) {
    g.drawImage(bead, x - r, y - ry, 2 * r, 2 * ry);
  }
  function push(x, y) {
    if (kind === 2) add(x * w, y * h, scale * (8 + R() * 2.5), 30);
    if (kind === 1 && time % 4 < 2.55) time = Math.floor(time / 4) * 4 + 2.55;
  }
  function windowPane(dt) {
    spawn += dt * (playing ? 5 : 2.1) * Math.min(1, w / 950);
    while (spawn >= 1) {
      spawn--;
      add(R() * w, R() > 0.6 ? R() * h : -4, (5.6 + R() ** 2 * 5.6) * scale);
    }
    f.fillStyle = "rgba(0,0,0," + Math.min(1, dt * 0.57) + ")";
    f.fillRect(0, 0, w, h);
    f.lineCap = "round";
    for (const d of runners) {
      const x = d.x,
        y = d.y;
      d.wait -= dt;
      const speed = Math.max(0, d.r / scale - 4.4);
      if (d.wait <= 0 && R() < 0.83 * dt) d.wait = R() * 0.75;
      const target =
        d.wait > 0
          ? 0
          : Math.min(365, 12 * speed ** 1.6) *
            d.friction *
            Math.min(1.3, h / 810);
      d.v += (target - d.v) * (1 - Math.exp(-dt * 9));
      d.y += d.v * dt;
      d.x +=
        (d.lean +
          Math.sin(d.phase + d.y * 0.045) * 0.09 +
          Math.sin(d.phase * 4 + d.y * 0.12) * 0.055) *
        d.v *
        dt;
      // 前縁と接触した小粒の体積を取り込む。
      for (const b of pool) {
        if (
          Math.abs(d.x - b.x) > d.r + b.r ||
          b.y < y - d.r ||
          b.y > d.y + d.r + b.r
        )
          continue;
        d.r = Math.min(11.4 * scale, Math.cbrt(d.r ** 3 + b.r ** 3));
        d.v += b.r * 2;
        d.wait = 0;
        Object.assign(b, seed());
      }
      for (const p of runners) {
        if (
          d === p ||
          !p.r ||
          !d.r ||
          Math.abs(p.x - d.x) > d.r ||
          Math.abs(p.y - d.y) > d.r
        )
          continue;
        d.r = Math.min(11.8 * scale, Math.cbrt(d.r ** 3 + p.r ** 3));
        p.r = 0;
      }
      if (!d.r) continue;
      if (d.y > y + 0.08) {
        f.strokeStyle = "#006400";
        f.lineWidth = d.r * 1.88;
        f.beginPath();
        f.moveTo(x, y);
        f.lineTo(d.x, d.y);
        f.stroke();
        f.strokeStyle = "#835700";
        f.lineWidth = d.r * (0.32 + 0.11 * Math.sin(d.y * 0.048));
        f.beginPath();
        f.moveTo(x, y);
        f.lineTo(d.x, d.y);
        f.stroke();
        d.r -= 0.0024 * (d.y - y);
        if (R() < 0.12)
          pool[Math.floor(R() * pool.length)] = {
            x,
            y,
            r: d.r * 0.19,
            shape: 1.23,
          };
      }
    }
    runners = runners.filter((d) => d.y < h + 26 && d.r > 3.6 * scale);
    g.drawImage(film, 0, 0);
    for (const b of pool) dot(b.x, b.y, b.r, b.r * b.shape);
    for (const d of runners) {
      const tail = Math.min(1, d.v / 240);
      if (tail > 0.14) {
        g.globalAlpha = 0.58;
        dot(
          d.x - d.lean * d.r,
          d.y - d.r * (0.75 + tail * 0.5),
          d.r * 0.37,
          d.r * (0.45 + tail * 0.95),
        );
        g.globalAlpha = 1;
      }
      dot(d.x, d.y, d.r * (1 - 0.13 * tail), d.r * (1.04 + tail * 0.39));
    }
  }
  // 波と音は同じ着水判定から一度だけ開始する。
  function land(x, y, force, now, origin) {
    if (y < 0 || y > height) return;
    rainfall.strike(x, y, force, now, true);
    if (!document.hidden && !muted) player.plop(origin);
  }
  const pendant = new Float32Array(4);
  // 水球の下端から湖面までの距離は、横長と縦長でそれぞれの原画に合わせる。
  function sphereDrop(now, still) {
    const tall = narrow.matches;
    const t = time - nextBead;
    if (still || t < 0) {
      pendant.set([0, 1, 0, 1]);
      return pendant;
    }
    const grow = Math.min(1, t / 2.16);
    const stretch = Math.min(1, Math.max(0, (t - 2.16) / 0.47));
    const fall = Math.max(0, t - 2.63);
    const r = (tall ? 15.4 : 11.1) * Math.sqrt(grow) * (1 - 0.085 * stretch);
    const ry =
      r *
      (0.94 +
        0.12 * grow +
        0.17 * stretch * Math.cos(fall * 29) * Math.exp(-8 * fall));
    const center =
      r * (0.26 + 0.63 * grow + 1.22 * stretch ** 3) +
      (tall ? 1030 : 640) * fall * fall;
    pendant.set([r, Math.max(0.1, ry), center, stretch]);
    if (center + ry >= (tall ? 259 : 94)) {
      const sw = tall ? 864 : 1672,
        sh = tall ? 1824 : 941;
      const zoom = Math.max(width / sw, height / sh);
      const x = width * 0.5 + (((tall ? 432 : 827) - sw * 0.5) * zoom) / 0.987;
      const y =
        (height - sh * zoom) * (tall ? 0.5 : 0.19) + (tall ? 1445 : 754) * zoom;
      const impact = height * 0.5 + (y - height * 0.5) / 0.987;
      land(x, impact, 1.32, now, "sphere");
      nextBead = time + 3.35 + R() * 4.25;
      pendant.set([0, 1, 0, 1]);
    }
    return pendant;
  }
  function leaf(now, still) {
    const t = still ? 1.82 : time % 4;
    const grow = Math.min(1, t / 2.58);
    const stretch = Math.min(1, Math.max(0, (t - 2.58) / 0.49));
    const fall = Math.max(0, t - 3.07);
    const r = (4.3 + 11.6 * Math.sqrt(grow)) * (1 - 0.075 * stretch);
    const ry =
      r *
      (0.91 +
        0.14 * grow +
        0.14 * stretch * Math.exp(-fall * 12) * Math.cos(31 * fall));
    const center =
      r * (0.16 + 0.83 * grow + 1.05 * stretch ** 2) + 580 * fall * fall;
    const landed = center + ry >= 92;
    pendant.set([landed ? 0 : r, ry, center, stretch]);
    if (!still && landed && lastHit !== Math.floor(time / 4)) {
      const factor = Math.max(w / 1672, h / 941);
      const x = w * 0.5 + ((766 - 836) * factor) / 0.987;
      const impact =
        h * 0.5 + ((h - 941 * factor) * 0.82 + 844 * factor - h * 0.5) / 0.987;
      lastHit = Math.floor(time / 4);
      land((x / w) * width, (impact / h) * height, 1.65, now, "leaf");
    }
    return pendant;
  }
  function update(index, now, dt, still) {
    if (index !== kind || Math.abs(width / height - w / h) > 0.003)
      reset(index);
    if (!still) time += dt;
    if (kind === 0) return sphereDrop(now, still);
    if (kind === 1) return leaf(now, still);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "black";
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    windowPane(still ? 0 : dt);
    return field;
  }
  return { update, push, reset };
}
