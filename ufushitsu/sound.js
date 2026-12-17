"use strict";

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const sampleRateHz = 24000;
const materials = [
  {
    modes: [
      [1250, 0.6, 0.033],
      [1940, 0.28, 0.074],
      [3170, 0.16, 0.052],
      [4530, 0.08, 0.029],
    ],
    sweep: 0.035,
    noise: 0.74,
    noiseDecay: 0.01,
    damping: 0.64,
    hits: 52,
    bed: 0.37,
  },
  {
    modes: [
      [790, 0.64, 0.015],
      [1340, 0.27, 0.011],
      [2180, 0.13, 0.008],
    ],
    sweep: 0.49,
    noise: 0.57,
    noiseDecay: 0.014,
    damping: 0.39,
    hits: 10,
    bed: 0.2,
  },
  {
    modes: [
      [283, 0.66, 0.076],
      [493, 0.28, 0.042],
      [905, 0.16, 0.032],
    ],
    sweep: 0.08,
    noise: 0.48,
    noiseDecay: 0.021,
    damping: 0.12,
    hits: 23,
    bed: 0.46,
  },
];

// 同じ励振音を、一滴の試聴、連続音、標本の波形に使う。
function makeStrike(kind, variant) {
  const material = materials[kind];
  const random = seededRandom(1927 + kind * 41 + variant * 61);
  const pitch = 0.8 + 0.095 * variant;
  const values = new Float32Array(Math.round(sampleRateHz * 0.38));
  const phases = material.modes.map(() => 0);
  let filteredNoise = 0;
  for (let i = 0; i < values.length; i++) {
    const t = i / sampleRateHz;
    const bentPitch = pitch * (1 + material.sweep * Math.exp(-t / 0.008));
    filteredNoise += material.damping * (2 * random() - 1 - filteredNoise);
    let sample =
      filteredNoise * material.noise * Math.exp(-t / material.noiseDecay);
    material.modes.forEach(([hz, strength, decay], k) => {
      phases[k] += (2 * Math.PI * hz * bentPitch) / sampleRateHz;
      sample += strength * Math.sin(phases[k]) * Math.exp(-t / decay);
    });
    values[i] = sample * Math.min(1, t / 0.0016) * 0.7;
  }
  return values;
}

// 水面を打つ低い成分と、直後に縮む気泡の上昇音。末尾に岸からの弱い反射。
function makePlop(context, leaf = false) {
  const buffer = context.createBuffer(
    2,
    Math.round(0.64 * sampleRateHz),
    sampleRateHz,
  );
  const noise = seededRandom(leaf ? 2233 : 2232);
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1);
  let air = 0;
  function bubble(t, low, rise, life) {
    if (t <= 0) return 0;
    const phase =
      2 *
      Math.PI *
      ((low + rise) * t - rise * 0.029 * (1 - Math.exp(-t / 0.029)));
    return (
      (1 - Math.exp(-t / 0.003)) *
      Math.exp(-t / life) *
      (Math.sin(phase) + 0.12 * Math.sin(phase * 2.02))
    );
  }
  for (let i = 0; i < left.length; i++) {
    // 葉先の小さな滴は気泡の収縮が速い。水球より軽く、余韻も短くする。
    const t = (i / sampleRateHz) * (leaf ? 1.24 : 1);
    air += 0.43 * (2 * noise() - 1 - air);
    const spray = Math.max(0, t - 0.052);
    const surface =
      air *
      (0.63 * Math.exp(-t / 0.016) +
        0.36 * (1 - Math.exp(-spray / 0.007)) * Math.exp(-spray / 0.058));
    const drop =
      (leaf ? 0.57 : 0.83) * bubble(t, 163, 58, 0.034) +
      0.86 * bubble(t - (leaf ? 0.026 : 0.016), 329, 215, 0.038) +
      0.35 * bubble(t - 0.047, 590, 112, 0.015) +
      0.19 * bubble(t - 0.073, 864, 383, 0.014) +
      0.13 * bubble(t - 0.111, 1280, 190, 0.012);
    const sample = 0.148 * ((leaf ? 0.68 : 1) * surface + drop);
    left[i] = sample + 0.105 * (right[i - 1872] || 0);
    right[i] = sample + 0.087 * (left[i - 2381] || 0);
  }
  return buffer;
}

class RainPlayer {
  constructor() {
    this.context = null;
    this.output = null;
    this.analyser = null;
    this.buffers = new Map();
    this.impulses = new Map();
    this.cues = new Map();
    this.voice = null;
    this.shots = new Set();
    this.volume = 0.4;
    this.generation = 0;
    this.shotEpoch = 0;
    this.waterEnabled = false;
  }

  strike(kind, variant) {
    const key = kind * 6 + variant;
    if (!this.impulses.has(key))
      this.impulses.set(key, makeStrike(kind, variant));
    return this.impulses.get(key);
  }

  async ready() {
    this.waterEnabled = true;
    if (!this.context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error("unsupported");
      this.context = new Audio();
      this.output = this.context.createGain();
      this.output.gain.value = this.volume ** 1.4;
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.connect(this.output);
      this.output.connect(this.context.destination);
    }
    if (this.context.state !== "running") await this.context.resume();
  }

  setVolume(percent) {
    this.volume = percent / 100;
    if (this.output)
      this.output.gain.setTargetAtTime(
        this.volume ** 1.4,
        this.context.currentTime,
        0.018,
      );
  }

  makeBuffer(kind) {
    const material = materials[kind];
    const random = seededRandom(719 + kind * 23);
    const length = sampleRateHz * 12;
    const buffer = this.context.createBuffer(2, length, sampleRateHz);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    let lowL = 0,
      lowR = 0,
      breeze = 0;
    for (let i = 0; i < length; i++) {
      const common = random() * 1.3 - 0.65;
      lowL += material.damping * (common + random() * 0.7 - 0.35 - lowL);
      lowR += material.damping * (common + random() * 0.7 - 0.35 - lowR);
      breeze += 0.015 * (random() * 2 - 1 - breeze);
      const swell = 0.67 + 0.13 * Math.sin((i * Math.PI * 4) / length);
      left[i] = (lowL * swell + breeze * 0.46) * material.bed;
      right[i] = (lowR * swell + breeze * 0.41) * material.bed;
    }
    const events = [];
    for (let hit = 0; hit < material.hits * 12; hit++) {
      const start = Math.floor(random() * length);
      const variant = Math.floor(random() * 6);
      const samples = this.strike(kind, variant);
      const amplitude = 0.04 + random() ** 4 * 0.75;
      const pan = 0.08 + random() * 0.84;
      const gainL = amplitude * Math.sqrt(1 - pan),
        gainR = amplitude * Math.sqrt(pan);
      for (let i = 0; i < samples.length; i++) {
        const position = (start + i) % length;
        left[position] += samples[i] * gainL;
        right[position] += samples[i] * gainR;
      }
      if (amplitude > 0.56)
        events.push({
          time: start / sampleRateHz,
          x: pan,
          y: 0.18 + (0.68 * variant) / 5,
          force: amplitude,
        });
    }
    this.cues.set(
      kind,
      events.sort((a, b) => a.time - b.time),
    );
    let peak = 0.001;
    for (let i = 0; i < length; i++)
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    const gain = 0.73 / peak;
    for (let i = 0; i < length; i++) {
      left[i] *= gain;
      right[i] *= gain;
    }
    return buffer;
  }

  async drop(kind, x, y, level = 1) {
    const epoch = this.shotEpoch;
    await this.ready();
    if (epoch !== this.shotEpoch) return false;
    const samples = this.strike(kind, Math.min(5, Math.floor(y * 6)));
    const buffer = this.context.createBuffer(2, samples.length, sampleRateHz);
    buffer.copyToChannel(
      Float32Array.from(samples, (n) => n * Math.sqrt(1 - x) * 0.85 * level),
      0,
    );
    buffer.copyToChannel(
      Float32Array.from(samples, (n) => n * Math.sqrt(x) * 0.85 * level),
      1,
    );
    this.playShot(buffer);
    return true;
  }

  plop(origin) {
    if (
      !this.waterEnabled ||
      this.context?.state !== "running" ||
      this.volume === 0
    )
      return;
    const buffer = origin === "leaf"
      ? (this.leafBuffer ??= makePlop(this.context, true))
      : (this.waterBuffer ??= makePlop(this.context));
    this.playShot(buffer, 0.956 + Math.random() * 0.088);
  }

  playShot(buffer, rate = 1) {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(this.analyser);
    if (this.shots.size >= 6) {
      const oldest = this.shots.values().next().value;
      oldest.stop();
      this.shots.delete(oldest);
    }
    this.shots.add(source);
    source.onended = () => {
      this.shots.delete(source);
      source.disconnect();
    };
    source.start();
  }

  releaseVoice() {
    if (!this.voice) return;
    const { source, envelope } = this.voice;
    const now = this.context.currentTime;
    envelope.gain.cancelScheduledValues(now);
    envelope.gain.setTargetAtTime(0, now, 0.014);
    source.stop(now + 0.09);
    this.voice = null;
  }

  async start(kind) {
    const generation = ++this.generation;
    await this.ready();
    if (generation !== this.generation) return false;
    if (!this.buffers.has(kind)) this.buffers.set(kind, this.makeBuffer(kind));
    const source = this.context.createBufferSource();
    const envelope = this.context.createGain();
    source.buffer = this.buffers.get(kind);
    source.loop = true;
    source.connect(envelope);
    envelope.connect(this.analyser);
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
    };
    this.releaseVoice();
    const now = this.context.currentTime;
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(1, now + 0.07);
    source.start(now);
    this.voice = { source, envelope, start: now, kind };
    return true;
  }

  stop() {
    this.waterEnabled = false;
    this.generation++;
    this.shotEpoch++;
    this.releaseVoice();
    for (const shot of this.shots) shot.stop();
    this.shots.clear();
    this.tails?.forEach((voice) => voice.stop());
    this.tails?.clear();
  }
}

// 指で弾いた音にだけ、五音の余韻を重ねる。音色ごとに倍音と減衰を変える。
RainPlayer.prototype.resonate = function (kind, x, y, weight = 1) {
  const ctx = this.context;
  const step = Math.min(9, Math.floor((1 - y) * 10));
  const note = [0, 2, 5, 7, 9][step % 5] + (step >= 5 ? 12 : 0);
  const fundamental = [220, 293.665, 146.832][kind] * 2 ** (note / 12);
  const duration = [2.7, 1.4, 3.6][kind];
  const pan = ctx.createStereoPanner();
  pan.pan.value = x * 2 - 1;
  pan.connect(this.analyser);
  const now = ctx.currentTime;
  const voices = [];
  const release = {
    stop() {
      for (const { envelope, oscillator } of voices) {
        envelope.gain.cancelScheduledValues(ctx.currentTime);
        envelope.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
        oscillator.stop(ctx.currentTime + 0.09);
      }
    },
  };
  this.tails ??= new Set();
  if (this.tails.size >= 18) {
    const first = this.tails.values().next().value;
    first.stop();
    this.tails.delete(first);
  }
  this.tails.add(release);
  for (const [i, ratio] of [1, [3.015, 2.005, 1.504][kind], 2.001].entries()) {
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    const t = now + [0, 0.004, 0.225][i];
    const level = [0.13, 0.026, 0.037][i] * weight;
    oscillator.frequency.setValueAtTime(fundamental * ratio * 1.015, t);
    oscillator.frequency.exponentialRampToValueAtTime(
      fundamental * ratio,
      t + 0.038,
    );
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(level, t + 0.012);
    envelope.gain.exponentialRampToValueAtTime(
      0.0001,
      t + duration * [1, 0.45, 0.75][i],
    );
    oscillator.connect(envelope).connect(pan);
    oscillator.start(t);
    oscillator.stop(t + duration);
    voices.push({ oscillator, envelope });
    if (i === 2)
      oscillator.onended = () => {
        pan.disconnect();
        this.tails.delete(release);
      };
  }
};
