"use strict";

// 先に次の曲の再生を確認し、読み込みを待つ間は今の曲を残す。
function createSoundtrack(context, output, scores) {
  const tracks = scores.map(({ url, level }) => {
    const audio = new Audio();
    audio.preload = "none";
    audio.loop = true;
    audio.src = url;
    const fader = context.createGain();
    const trim = context.createGain();
    fader.gain.value = 0;
    trim.gain.value = level;
    context.createMediaElementSource(audio).connect(trim).connect(fader).connect(output);
    return { audio, gain: fader.gain };
  });
  let request = 0;
  let cleanup;
  function stop() {
    request++;
    clearTimeout(cleanup);
    for (const { audio, gain } of tracks) {
      gain.cancelScheduledValues(context.currentTime);
      gain.setValueAtTime(0, context.currentTime);
      audio.pause();
    }
  }

  async function play(index) {
    const token = ++request;
    clearTimeout(cleanup);
    await tracks[index].audio.play();
    if (token !== request) return;
    const now = context.currentTime;
    const start = tracks.map(({ gain }) => gain.value);
    const duration = start.some((v) => v > 0) ? 3.2 : 0.85;
    // 音量の二乗和を保つ。連続で景色を変えたら、その瞬間の音量からつなぐ。
    tracks.forEach(({ gain }, i) => {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(start[i], now);
      for (let step = 1; step <= 48; step++) {
        const t = step / 48;
        const mix = Math.sin(t * Math.PI / 2) ** 2;
        const power = start[i] ** 2 * (1 - mix) + (i === index ? mix : 0);
        gain.linearRampToValueAtTime(Math.sqrt(power), now + duration * t);
      }
    });
    // ゲインがゼロになってから休止し、戻ったら続きから流す。
    cleanup = setTimeout(() => {
      if (token !== request) return;
      tracks.forEach(({ audio }, i) => {
        if (i !== index) audio.pause();
      });
    }, duration * 1000 + 80);
  }
  return { play, stop };
}
