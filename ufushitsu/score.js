"use strict";
const sceneMusic = [
  { url: "assets/mizu-no-ma.mp3", level: 0.54 },
  { url: "assets/ha-no-shizuku.mp3", level: 0.4982 },
  { url: "assets/mado-no-akari.mp3", level: 0.5400 },
];
if (location.protocol === "file:") {
  const local = document.createElement("script");
  local.src = "assets/local-score.js";
  local.onload = () => installScore(
    sceneMusic.map((track, i) => ({ ...track, url: window.rainScoreURLs[i] })),
  );
  document.head.append(local);
} else installScore(sceneMusic);
