"use strict";
let muted = false;
let arrangeScene = null;

function installScore(scores) {
  const master = $("#master"), music = $("#music"), volume = $("#volume");
  const key = "ufushitsu.sound.v1";
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(key));
  } catch {
    // 保存できない環境でも、このページでの操作は有効にする。
  }
  volume.value = Number.isFinite(saved?.volume) ? saved.volume : 40;
  muted = saved?.muted === true || volume.valueAsNumber === 0;
  let wantMusic = saved?.music !== false, wantRain = saved?.rain !== false;
  let soundtrack, version = 0, waiting = false, suspended = false;
  let musicBlocked = false;
  music.hidden = false;

  // 画面を離れたときの一時停止や自動再生の制限は保存しない。
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({
        muted, music: wantMusic, rain: wantRain, volume: volume.valueAsNumber,
      }));
    } catch {
      // ストレージが無効でも再生を続ける。
    }
  }
  function showMaster() {
    master.setAttribute("aria-pressed", String(!muted && !waiting));
    const label = waiting ? "音を聴く" : muted ? "音声 OFF" : "音声 ON";
    master.querySelector("span").textContent = label;
    master.setAttribute("aria-label", waiting ? label : "全音声");
  }
  function label(on) {
    music.setAttribute("aria-pressed", String(on));
    music.textContent = on ? "BGM ON" : "BGM OFF";
  }
  function pauseMusic() {
    soundtrack?.stop();
    label(false);
  }
  function applyVolume() {
    $("output").value = volume.value + "%";
    player.setVolume(muted ? 0 : volume.valueAsNumber);
    showMaster();
  }

  // resume() が操作まで保留される場合もある。play() は同じ操作の中で呼ぶ。
  function begin() {
    if (muted || document.hidden || suspended) return;
    const id = ++version;
    const ready = player.ready();
    musicBlocked = false;
    waiting = player.context?.state !== "running";
    showMaster();
    ready.then(() => {
      if (id !== version) return;
      // 絵を押すと雨音だけ先に解禁されることがある。BGMの再試行を残す。
      waiting = musicBlocked;
      showMaster();
      if (wantRain && !playing) rain(true);
    }).catch(() => {
      if (id !== version) return;
      waiting = true;
      showMaster();
      pauseMusic();
    });
    if (wantMusic && player.context) startMusic(selected, ready, id);
  }
  async function startMusic(index, ready, id) {
    try {
      soundtrack ??= createSoundtrack(player.context, player.output, scores);
      await Promise.all([ready, soundtrack.play(index)]);
      if (id === version) label(true);
    } catch (error) {
      if (id !== version) return;
      pauseMusic();
      if (error.name === "NotAllowedError") {
        musicBlocked = true;
        waiting = true;
        showMaster();
      } else {
        status("BGMを再生できませんでした。もう一度BGMを押してください。", true);
      }
    }
  }
  arrangeScene = () => {
    if (wantMusic && !waiting) begin();
  };

  function setSound(enabled) {
    muted = !enabled;
    waiting = false;
    if (enabled && !volume.valueAsNumber) volume.value = 40;
    applyVolume();
    save();
    if (enabled) begin();
    else {
      ++version;
      pauseMusic();
    }
    status(enabled ? "音声をオンにしました" : "すべての音を消しました");
  }
  master.onclick = () => setSound(muted || waiting);
  volume.oninput = () => {
    const enabled = volume.valueAsNumber > 0;
    if (enabled === muted || waiting) setSound(enabled);
    else {
      applyVolume();
      save();
    }
  };
  music.onclick = () => {
    wantMusic = music.getAttribute("aria-pressed") !== "true";
    if (!wantMusic) {
      ++version;
      pauseMusic();
      save();
    } else setSound(true);
  };
  $("#play").addEventListener("click", () => {
    wantRain = playing;
    save();
    if (waiting) begin();
  });

  function unlock(event) {
    if (!waiting || event.target.closest("#master,#music,#play,#volume,#samples")) return;
    begin();
  }
  document.addEventListener("click", unlock);
  surface.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button === 0) unlock(e);
  });
  surface.addEventListener("pointerup", unlock);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#notes").open) {
      wantRain = wantMusic = waiting = false;
      ++version;
      pauseMusic();
      showMaster();
    } else if (["ArrowLeft", "ArrowRight", "Enter", " "].includes(e.key)) {
      unlock(e);
    }
  });
  function suspend() {
    suspended = true;
    ++version;
    pauseMusic();
  }
  function resume() {
    if (document.hidden) return;
    suspended = false;
    if (wantRain || wantMusic) begin();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else resume();
  });
  window.addEventListener("pagehide", suspend);
  window.addEventListener("pageshow", () => {
    if (suspended) resume();
  });

  applyVolume();
  resume();
}
