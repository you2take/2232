if (location.protocol === "file:") {
  const local = document.createElement("script");
  local.src = "assets/local-score.js";
  document.head.append(local);
} else installScore("assets/mizu-no-ma.mp3");
