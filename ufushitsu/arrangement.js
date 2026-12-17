"use strict";

// 「水の間」の低音と旋律を聴き取った位置。秒、窓の弦、葉の木音（MIDI音高）。
const phrases = [
  [0, 55, 74],
  [2.7, 55, 72],
  [5.4, 55, 77],
  [8.1, 53, 72],
  [10.8, 48, 74],
  [13.5, 53, 67],
  [16.2, 48, 72],
  [18.9, 51, 65],
  [21.6, 46, 72],
  [24.3, 51, 69],
  [27, 50, 65],
  [29.7, 53, 72],
  [32.4, 50, 74],
  [35.1, 53, 72],
  [37.8, 53, 65],
  [40.5, 57, 69],
  [43.2, 53, 72],
  [45.9, 48, 67],
  [48.6, 55, 74],
  [51.3, 50, 69],
  [54, 51, 74],
  [56.7, 46, 67],
  [59.4, 46, 72],
  [62.1, 51, 74],
  [64.8, 46, 65],
  [67.5, 53, 72],
  [70.2, 53, 74],
  [72.9, 57, 65],
  [75.6, 53, 69],
  [78.3, 43, 74],
  [81, 50, 65],
  [83.7, 46, 69],
  [86.4, 46, 74],
  [89.1, 55, 67],
  [91.8, 55, 72],
  [94.5, 53, 77],
  [97.2, 55, 67],
  [99.9, 55, 74],
  [102.6, 50, 69],
  [105.3, 43, 74],
  [108, 48, 67],
  [110.7, 53, 72],
  [113.4, 53, 65],
  [116.1, 43, 72],
  [118.8, 50, 74],
  [121.5, 46, 65],
  [124.2, 53, 69],
  [126.9, 51, 67],
  [129.6, 43, 72],
  [132.3, 46, 65],
  [135, 51, 74],
  [137.7, 53, 65],
  [140.4, 43, 72],
  [143.1, 50, 74],
  [145.8, 46, 65],
  [148.5, 43, 74],
  [151.2, 46, 79],
  [153.9, 43, 72],
  [156.6, 55, 69],
  [159.3, 53, 65],
  [162, 51, 74],
  [164.7, 46, 72],
  [167.4, 51, 65],
  [170.1, 51, 72],
];

function arrangeScore(track, context, input, output) {
  const shade = context.createBiquadFilter();
  shade.type = "highshelf";
  shade.frequency.value = 1100;
  const piano = context.createGain(),
    wood = context.createGain(),
    strings = context.createGain();
  input.connect(shade).connect(piano).connect(output);
  wood.gain.value = strings.gain.value = 0;
  wood.connect(output);
  strings.connect(output);
  function selectScene(index) {
    const now = context.currentTime;
    const settings = [
      [piano.gain, [1, 0.85, 0.72][index]],
      [shade.gain, [0, 2.4, -6][index]],
      [wood.gain, index === 1 ? 0.19 : 0],
      [strings.gain, index === 2 ? 0.15 : 0],
    ];
    for (const [param, value] of settings) {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(value, now, 0.38);
    }
  }
  selectScene(selected);

  // 指で奏でる音とは別のバス。楽音は一音ごとに作って再利用する。
  const buffers = new Map();
  function tone(note, bowed) {
    const key = bowed ? -note : note;
    if (buffers.has(key)) return buffers.get(key);
    const duration = bowed ? 4.65 : 2.08;
    const buf = context.createBuffer(
      1,
      Math.round(sampleRateHz * duration),
      sampleRateHz,
    );
    const pcm = buf.getChannelData(0);
    const omega = 2 * Math.PI * 440 * 2 ** ((note - 69) / 12);
    for (let i = 0; i < pcm.length; i++) {
      const t = i / sampleRateHz,
        a = omega * t;
      if (bowed) {
        const phase = a + 0.047 * Math.sin(2 * Math.PI * 4.7 * t);
        const swell = Math.sin((Math.PI * t) / duration) ** 1.25;
        pcm[i] =
          swell *
          (0.53 * Math.sin(phase) +
            0.24 * Math.sin(phase * 1.0024) +
            0.23 * Math.sin(2 * phase + 0.4) +
            0.138 * Math.sin(3 * phase) +
            0.068 * Math.sin(4 * phase) +
            0.034 * Math.sin(5 * phase * 0.998));
      } else {
        const attack = 1 - Math.exp(-t * 205);
        pcm[i] =
          attack *
          (0.84 * Math.sin(a) * Math.exp(-3.2 * t) +
            0.24 * Math.sin(a * 2.014) * Math.exp(-9.2 * t) +
            0.26 * Math.sin(a * 3.91) * Math.exp(-24 * t));
      }
    }
    buffers.set(key, buf);
    return buf;
  }
  const parts = [];
  for (const [i, [at, bass, melody]] of phrases.entries()) {
    const pan = 0.38 * Math.sin(i * 2.1 + 0.8);
    // 窓は低い弦を左に置き、旋律を一オクターブ下げて右から追わせる。
    parts.push({ at, bowed: true, note: bass, pan: -0.32, level: 0.91 });
    parts.push({
      at: at + 0.46,
      bowed: true,
      note: melody - 12,
      pan: 0.38,
      level: 0.58,
    });
    // 葉は短い問いと応え。四節目に間を残す。
    parts.push({
      at: at + [0.36, 0.83, 0.62, 0.48][i % 4],
      note: melody,
      pan,
      level: [1, 0.8, 0.9, 0.7][i % 4],
    });
    if (i % 4 !== 3)
      parts.push({
        at: at + [1.25, 1.66, 1.97][i % 4],
        note: bass + (i % 4 === 1 ? 24 : 12),
        pan: -pan,
        level: 0.64,
      });
    if (i % 4 === 0)
      parts.push({ at: at + 2.16, note: melody, pan: 0, level: 0.4 });
  }
  parts.sort((a, b) => a.at - b.at);
  const playingParts = new Set();
  let previous = -1,
    next = 0;
  function clear() {
    for (const node of playingParts) node.stop();
    playingParts.clear();
    previous = -1;
    next = 0;
  }
  function sync() {
    if (track.paused || track.readyState < 2) return;
    const position = track.currentTime;
    if (position < previous - 0.15 || position > previous + 1.6) clear();
    previous = position;
    while (next < parts.length && parts[next].at < position + 0.82) {
      const part = parts[next++];
      const late = Math.max(0, position - part.at);
      if (late >= (part.bowed ? 4.65 : 2.08)) continue;
      const source = context.createBufferSource(),
        pan = context.createStereoPanner(),
        gain = context.createGain();
      source.buffer = tone(part.note, part.bowed);
      pan.pan.value = part.pan;
      gain.gain.value = part.level;
      source
        .connect(pan)
        .connect(gain)
        .connect(part.bowed ? strings : wood);
      source.onended = () => {
        playingParts.delete(source);
        source.disconnect();
        pan.disconnect();
        gain.disconnect();
      };
      playingParts.add(source);
      source.start(context.currentTime + Math.max(0, part.at - position), late);
    }
  }
  for (const event of ["playing", "timeupdate", "seeked"])
    track.addEventListener(event, sync);
  for (const event of ["waiting", "seeking", "pause"])
    track.addEventListener(event, clear);
  return selectScene;
}
