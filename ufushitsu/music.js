"use strict";
const master = $("#master"),
  music = $("#music");
let muted = false;
let arrangeScene = null;
function setSound(enabled) {
  muted = !enabled;
  master.setAttribute("aria-pressed", String(enabled));
  master.querySelector("span").textContent = enabled ? "音声 ON" : "音声 OFF";
  const level = Number($("#volume").value);
  if (enabled && !level) {
    $("#volume").value = 40;
    $("output").value = "40%";
  }
  player.setVolume(enabled ? level || 40 : 0);
  status(enabled ? "音声をオンにしました" : "すべての音を消しました");
}
master.onclick = () => {
  setSound(muted);
  if (!muted) player.ready().catch(fail);
};
$("#volume").oninput = (e) => {
  $("output").value = e.target.value + "%";
  setSound(Number(e.target.value) > 0);
};
// BGMは最初の演奏かBGMボタンで開始する。全音声と同じ出力を通す。
function installScore(url) {
  const track = new Audio();
  track.preload = "none";
  track.src = url;
  track.loop = true;
  music.hidden = false;
  let manual = false,
    version = 0,
    channel;
  function label(on) {
    music.setAttribute("aria-pressed", String(on));
    music.textContent = on ? "BGM ON" : "BGM OFF";
  }
  async function startMusic() {
    const id = ++version;
    try {
      const ready = player.ready();
      const context = player.context;
      if (!channel) {
        channel = context.createGain();
        channel.gain.value = 0;
        const input = context.createMediaElementSource(track);
        arrangeScene = arrangeScore(track, context, input, channel);
        channel.connect(player.output);
      }
      label(true);
      const launched = track.play();
      await Promise.all([ready, launched]);
      if (id !== version) return;
      channel.gain.setTargetAtTime(0.54, context.currentTime, 0.35);
    } catch {
      if (id !== version) return;
      label(false);
      status("BGMを再生できませんでした。もう一度BGMを押してください。", true);
    }
  }
  function pauseMusic() {
    ++version;
    track.pause();
    if (channel) channel.gain.setValueAtTime(0, player.context.currentTime);
    label(false);
  }
  music.onclick = () => {
    manual = true;
    if (music.getAttribute("aria-pressed") === "true") pauseMusic();
    else {
      if (muted) setSound(true);
      startMusic();
    }
  };
  function begin() {
    if (!muted && !manual) {
      manual = true;
      startMusic();
    }
  }
  surface.addEventListener("pointerdown", (e) => {
    if (e.button === 0) begin();
  });
  surface.addEventListener("click", (e) => {
    if (e.detail === 0) begin();
  });
  master.addEventListener("click", begin);
  $("#play").addEventListener("click", begin);
  window.addEventListener("pagehide", pauseMusic);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseMusic();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#notes").open) pauseMusic();
  });
}
