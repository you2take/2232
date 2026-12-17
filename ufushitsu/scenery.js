"use strict";
// 景色ごとに一枚の小さなテクスチャを差し替える。葉は球の座標、窓は原画の下部。
function createScenery() {
  const map = document.createElement("canvas");
  const g = map.getContext("2d", { alpha: false });
  let kind = -1,
    last = -1,
    empty = false,
    flight;
  const ease = (value) => {
    const s = Math.min(1, Math.max(0, value));
    return s * s * (3 - 2 * s);
  };
  // 原画の窓の中心と窓枠の大きさ。障子の桟は原画の明暗を生かす。
  const rooms = [
    [333, 785, 71, 49],
    [630, 644, 29, 17],
    [1363, 424, 16, 17],
    [170, 374, 37, 17],
    [925, 680, 16, 13],
    [1222, 448, 31, 18],
    [461, 495, 17, 19],
    [1050, 662, 19, 15],
    [1165, 862, 35, 40],
    [651, 601, 15, 17],
    [291, 525, 20, 21],
    [1556, 722, 78, 57],
    [1445, 493, 26, 22],
    [675, 853, 24, 39],
    [503, 649, 39, 22],
    [751, 599, 11, 16],
    [1374, 562, 28, 25],
    [919, 572, 9, 10],
    [554, 479, 15, 15],
    [1153, 414, 8, 10],
    [105, 304, 13, 13],
    [638, 668, 11, 9],
    [1648, 456, 44, 24],
    [1062, 526, 23, 17],
    [26, 393, 19, 22],
    [1172, 463, 9, 8],
    [401, 594, 17, 14],
    [532, 527, 30, 20],
    [122, 306, 14, 15],
    [686, 648, 11, 15],
    [1333, 566, 32, 25],
    [1124, 418, 11, 11],
  ];
  function town(t) {
    // 赤は光のにじみ、緑は消灯する範囲。点灯中と消灯中に長く留める。
    for (const [i, [x, y, w, h]] of rooms.entries()) {
      const period = 12.5 + ((i * 7.19) % 12);
      const at = (t + period * ((0.35 + i * 0.618034) % 1)) % period;
      const on =
        ease(at / 0.47) * ease((period * (0.56 + (i % 4) * 0.048) - at) / 0.74);
      const r = Math.max(w, h) * 1.24;
      const halo = g.createRadialGradient(x, y, 0, x, y, r);
      halo.addColorStop(0, "rgba(255,0,0," + on * 0.46 + ")");
      halo.addColorStop(0.38, "rgba(255,0,0," + on * 0.11 + ")");
      halo.addColorStop(1, "rgba(255,0,0,0)");
      g.fillStyle = halo;
      g.fillRect(x - r, y - r, r * 2, r * 2);
      g.fillStyle = "rgba(0,255,0," + (1 - on) + ")";
      g.fillRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6);
    }
  }
  function bird(x, y, size, phase, angle, dir) {
    const beat = Math.sin(phase) * ease((Math.sin(phase * 0.23) + 0.45) * 1.8);
    const rise = -4.2 - beat * 7.6;
    g.save();
    g.translate(x, y);
    g.scale(dir * size, size);
    g.rotate(angle);
    // 奥の翼と手前の翼で角度と長さを変える。初列風切の先は一拍遅れる。
    for (const sign of [-1, 1]) {
      const span = sign * (sign < 0 ? 13 : 16) * (1 - 0.17 * Math.abs(beat));
      const tip =
        rise + 1.7 * Math.cos(phase) * Math.abs(beat) + sign * angle * 6;
      g.beginPath();
      g.moveTo(-1, 1.5);
      g.quadraticCurveTo(span * 0.32, rise * 0.72 - 4, span, tip);
      g.quadraticCurveTo(
        span * 0.56,
        rise * 0.72 + 0.1,
        span * 0.42,
        rise * 0.6 + 1.4,
      );
      g.lineTo(0, 2);
      g.fill();
    }
    g.beginPath();
    g.moveTo(-6, 3);
    g.lineTo(-2, -0.6);
    g.quadraticCurveTo(2, -3, 4, -1);
    g.lineTo(7, -0.6);
    g.lineTo(3, 0.45);
    g.quadraticCurveTo(1, 3, -2, 1.8);
    g.lineTo(-6, 4.6);
    g.closePath();
    g.fill();
    g.restore();
  }
  function forest(t) {
    if (t > flight.start + flight.duration + 1.4) {
      flight = {
        start: t + 8 + Math.random() * 13,
        duration: 4.2 + Math.random() * 1.9,
        count: 1 + Math.floor(Math.random() * 3),
        dir: Math.random() < 0.5 ? 1 : -1,
      };
    }
    if (t < flight.start) return;
    g.fillStyle = "white";
    for (let i = 0; i < flight.count; i++) {
      const progress = (t - flight.start - i * 0.54) / flight.duration;
      if (progress <= 0 || progress >= 1) continue;
      const x = (progress * 2 - 1) * 0.93 * flight.dir;
      const wave = Math.sin(progress * Math.PI * 2 + i * 0.74);
      const y = 0.13 - 0.42 * x + 0.073 * wave + i * 0.076;
      const depth = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      g.globalAlpha = 0.98 * ease((depth - 0.31) / 0.34);
      const phase = 16 * t + i * 2.71;
      bird(
        256 + x * 256,
        256 + y * 256 + 1.7 * Math.sin(phase),
        depth * (1.82 - i * 0.31),
        phase,
        -0.24 * flight.dir + 0.22 * Math.cos(progress * 6.28 + i * 0.74),
        flight.dir,
      );
    }
    g.globalAlpha = 1;
  }
  return function update(index, t, still) {
    if (index === 0) {
      kind = 0;
      return null;
    }
    if (kind !== index) {
      kind = index;
      map.width = kind === 1 ? 512 : 836;
      map.height = kind === 1 ? 512 : 340;
      if (kind === 2) g.setTransform(0.5, 0, 0, 0.5, 0, -130);
      flight = { start: 1.45, duration: 4.7, count: 2, dir: 1 };
      last = -1;
      empty = false;
    }
    if (still) t = 0;
    if (last >= 0 && t >= last && t - last < (kind === 1 ? 1 / 60 : 1 / 12))
      return null;
    last = t;
    const resting = kind === 1 && t < flight.start;
    if (resting && empty) return null;
    empty = resting;
    g.fillStyle = "black";
    g.fillRect(0, 0, 1672, 941);
    if (kind === 1) forest(t);
    else town(t);
    return map;
  };
}
