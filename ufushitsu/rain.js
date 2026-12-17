"use strict";
// 各雨粒を奥行き付きで追い、露光中の移動距離を光の尾として描く。
function makeRain() {
  const R = Math.random,
    particles = [],
    rings = [];
  let previous = 0,
    intensity = 0;
  const sprites = [0, 1, 2].map((layer) => {
    const img = document.createElement("canvas");
    img.width = 24;
    img.height = 120;
    const g = img.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 120);
    grad.addColorStop(0, "#c6d6e300");
    grad.addColorStop(0.32, "#d8e6ea67");
    grad.addColorStop(0.87, "#fff9e8e8");
    grad.addColorStop(1, "#fef4d200");
    g.fillStyle = grad;
    g.filter = "blur(" + [1, 1.7, 3.6][layer] + "px)";
    g.beginPath();
    g.moveTo(12, 1);
    g.lineTo(17, 107);
    g.quadraticCurveTo(12, 123, 7, 107);
    g.fill();
    g.fillStyle = "rgba(22,31,38,.31)";
    g.beginPath();
    g.moveTo(10, 15);
    g.lineTo(5, 107);
    g.lineTo(8, 110);
    g.fill();
    return img;
  });
  function floor() {
    const portrait = selected === 0 && narrow.matches;
    const scale = Math.max(
      width / (portrait ? 864 : 1672),
      height / (portrait ? 1824 : 941),
    );
    const horizon = selected === 1 ? 805 : portrait ? 1395 : 700;
    const y =
      (height - (portrait ? 1824 : 941) * scale) *
        (selected === 1 ? 0.82 : width / height > 0.8 ? 0.19 : 0.5) +
      horizon * scale;
    return height * 0.5 + (y - height * 0.5) / 0.987;
  }
  function reset(d, first, base) {
    const z = R() ** 2;
    d.z = z;
    d.speed =
      (410 + 1480 * z) * (0.75 + 0.5 * R()) * Math.min(1.45, height / 740);
    d.x = R() * (width + height * 0.42) - height * 0.15;
    d.hit = base + (height - base) * (z + 0.09 * R());
    d.y = first ? R() * d.hit : -R() * height * 0.23;
    d.drift = R() * 0.04 - 0.02;
    d.alpha = (0.27 + R() * 0.51) * (0.54 + z * 0.54);
    d.len = d.speed * (0.014 + R() * 0.022);
    d.size = 1.1 + z * z * 3.8;
    return d;
  }
  const waves = new Float32Array(16 * 4);
  function strike(x, y, force, time, primary = false) {
    if (y > height || y < floor() || selected === 2) return;
    const depth = Math.max(0, (y - floor()) / Math.max(1, height - floor()));
    rings.push({
      x,
      y,
      time,
      primary,
      force,
      life: primary ? 5.8 : 1.85 + force * 0.82,
      r: primary
        ? Math.min(height * 0.44, width * 0.53)
        : (23 + 66 * depth) * force,
      seed: R() * 10,
    });
    if (rings.length > 260)
      rings.splice(
        rings.findIndex((r) => !r.primary),
        1,
      );
  }
  // 大きな波を優先して法線を合成する。細かな飛沫は別に描く。
  function lakeWaves(now) {
    let n = 0;
    for (const primary of [true, false]) {
      for (let i = rings.length - 1; i >= 0 && n < 16; i--) {
        const ring = rings[i];
        if (ring.primary !== primary || (!primary && ring.force < 0.87))
          continue;
        waves[n * 4] = ring.x / width;
        waves[n * 4 + 1] = ring.y / height;
        waves[n * 4 + 2] = Math.max(0, (now - ring.time) / 1000);
        waves[n * 4 + 3] = primary ? ring.force : -ring.force;
        n++;
      }
    }
    return { waves, n };
  }
  function hitCue(cue, now) {
    if (selected === 2) {
      if (R() < 0.32) dew.push(cue.x, cue.y);
      return;
    }
    const base = floor();
    const y = base + (height - base) * cue.y;
    strike(cue.x * width, y, cue.force * 1.29, now);
  }
  function paint(now) {
    const dt = Math.min(0.055, (now - previous) / 1000);
    previous = now;
    intensity +=
      ((playing ? 1 : 0) - intensity) *
      (1 - Math.exp(-dt * (playing ? 2.6 : 5)));
    if (reduced.matches || selected === 2) {
      rings.length = 0;
      return;
    }
    const base = floor();
    const wind =
      -0.125 +
      0.048 * Math.sin(now * 0.0019) +
      0.03 * Math.sin(now * 0.00073) +
      cursor.x * 0.11;
    const total = Math.min(1800, Math.floor((width * height) / 725 + 158));
    ctx.save();
    if (intensity > 0.012) {
      const haze = ctx.createLinearGradient(0, 0, 0, height);
      haze.addColorStop(0, "#a6b7c75c");
      haze.addColorStop(0.69, "#c5d7dd36");
      haze.addColorStop(1, "#afc8df00");
      ctx.globalAlpha = intensity * 0.46;
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
      ctx.transform(1, 0, wind, 1, 0, 0);
      for (let i = 0; i < total; i++) {
        const d = particles[i] ?? (particles[i] = reset({}, true, base));
        const dy = d.speed * dt;
        d.x += dy * (wind + d.drift);
        d.y += dy;
        if (d.y >= d.hit) {
          if (d.x > 0 && d.x < width && R() < 0.031 * intensity)
            strike(d.x, d.hit, 0.31 + 0.54 * d.z, now);
          reset(d, false, base);
        }
        if (d.y < 0 || d.x < 0 || d.x > width) continue;
        const contrast =
          0.8 + 0.18 * Math.sin(d.x * 0.024 + d.y * 0.014 + now * 0.001);
        ctx.globalAlpha = d.alpha * intensity * contrast;
        const ww = d.size * 2.8;
        ctx.drawImage(
          sprites[d.z < 0.35 ? 0 : d.z < 0.8 ? 1 : 2],
          d.x - d.y * wind - ww * 0.5,
          d.y - d.len,
          ww,
          d.len,
        );
      }
    }
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, base, width, Math.max(0, height - base));
    ctx.clip();
    for (let i = rings.length - 1; i >= 0; i--) {
      const s = rings[i],
        t = Math.max(0, (now - s.time) / 1000),
        life = s.life;
      if (t >= life) {
        rings.splice(i, 1);
        continue;
      }
      const fraction = t / life;
      const brightness = Math.min(1, s.force) * Math.pow(1 - fraction, 1.55);
      if (!renderer || (!s.primary && s.force < 0.87)) {
        const radius = s.r * (1.26 * fraction - 0.26 * fraction * fraction);
        const squash =
          0.068 + (0.113 * (s.y - base)) / Math.max(1, height - base);
        ctx.lineWidth = 0.68;
        for (let k = 0; k < 2; k++) {
          const r = radius - k * (3.8 + t * 2.6);
          if (r < 1) continue;
          for (let side = 0; side < 2; side++) {
            const a = side * Math.PI + 0.25 + 0.35 * Math.sin(s.seed + side);
            ctx.globalAlpha =
              brightness * (s.primary ? 0.74 : 0.41) * (1 - k * 0.51);
            for (let line = 0; line < 2; line++) {
              ctx.strokeStyle = line ? "#fff3d8" : "#110f11";
              ctx.beginPath();
              ctx.ellipse(
                s.x,
                s.y + (line ? 0 : 0.8),
                r,
                r * squash,
                0,
                a,
                a + 1.82 + 0.28 * Math.sin(s.seed + t),
              );
              ctx.stroke();
            }
          }
        }
      }
      if (t < 0.34 && s.force > 0.49) {
        ctx.fillStyle = "#fff9e8";
        for (let k = 0; k < 9; k++) {
          const v = 64 + s.force * (44 + 68 * Math.sin(k * 3.43 + s.seed));
          const up = t * (v - 530 * t);
          if (up < 0) continue;
          ctx.globalAlpha = brightness * 0.93;
          const dir = Math.cos(k * 2.39 + s.seed);
          ellipse(
            s.x + dir * v * t * 0.58,
            s.y - up,
            0.64,
            0.85 + Math.abs(v - 1060 * t) * 0.006,
            dir * 0.45,
          );
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  return {
    floor,
    lakeWaves,
    paint,
    hasRings: () => rings.length > 0,
    hitCue,
    strike,
    clear() {
      rings.length = particles.length = 0;
    },
  };
}
