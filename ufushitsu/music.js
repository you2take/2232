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
function installScore(scores) {
  music.hidden = false;
  let manual = false,
    version = 0,
    soundtrack;
  function label(on) {
    music.setAttribute("aria-pressed", String(on));
    music.textContent = on ? "BGM ON" : "BGM OFF";
  }
  async function startMusic(index = selected) {
    const id = ++version;
    try {
      const ready = player.ready();
      soundtrack ??= createSoundtrack(player.context, player.output, scores);
      label(true);
      await Promise.all([ready, soundtrack.play(index)]);
    } catch {
      if (id !== version) return;
      pauseMusic();
      status("BGMを再生できませんでした。もう一度BGMを押してください。", true);
    }
  }
  function pauseMusic() {
    ++version;
    soundtrack?.stop();
    label(false);
  }
  arrangeScene = (index) => {
    if (music.getAttribute("aria-pressed") === "true") startMusic(index);
  };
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
