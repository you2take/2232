/* Catalog controls and isolated motion demos for the 300-sample library. */
const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
const motionToggle = document.querySelector("#motion-toggle");
motionToggle.checked = systemMotion.matches;
function motionStopped() {
  return motionToggle.checked || systemMotion.matches;
}
const cards = [...document.querySelectorAll(".cell")];
const sections = [
  ...document.querySelectorAll("main section:not(#references)"),
];
const searchInput = document.querySelector("#search");
let category = "all";
let messageTimer;

function announce(message) {
  const box = document.querySelector("#announcement");
  box.textContent = message;
  box.classList.add("is-visible");
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => box.classList.remove("is-visible"), 2200);
}

function filterCatalog() {
  const words = searchInput.value
    .trim()
    .toLocaleLowerCase()
    .normalize("NFKC")
    .split(/\s+/)
    .filter(Boolean);
  let count = 0;
  cards.forEach((card) => {
    const corpus =
      `${card.dataset.number.padStart(2, "0")} ${card.querySelector(".sample-meta").textContent}`
        .toLocaleLowerCase()
        .normalize("NFKC");
    const match =
      (category === "all" ||
        (category === "spatial" &&
          Number(card.dataset.number) > 100 &&
          Number(card.dataset.number) <= 200) ||
        (category === "click" &&
          Number(card.dataset.number) > 200 &&
          Number(card.dataset.number) <= 250) ||
        (category === "loading" && Number(card.dataset.number) > 250) ||
        (category === "interface" && Number(card.dataset.number) <= 100) ||
        card.dataset.category === category) &&
      words.every((word) => corpus.includes(word));
    card.hidden = !match;
    if (match) count++;
  });
  sections.forEach((section) => {
    section.hidden = ![...section.querySelectorAll(".cell")].some(
      (card) => !card.hidden,
    );
  });
  document.querySelector(".hs").hidden =
    document.querySelector("#sample-29").hidden;
  document.querySelector(".scroll-detail").hidden =
    document.querySelector("#sample-29").hidden;
  document.querySelector("#result-count").textContent = `${count}件のサンプル`;
  document.querySelector(".empty-state").hidden = count > 0;
  document
    .querySelectorAll(".category")
    .forEach((button) =>
      button.setAttribute("aria-pressed", button.dataset.filter === category),
    );
  requestAnimationFrame(() => {
    if (typeof onScroll === "function") onScroll();
  });
}
searchInput.addEventListener("input", filterCatalog);
document.querySelectorAll(".category").forEach((button) =>
  button.addEventListener("click", () => {
    category = button.dataset.filter;
    filterCatalog();
    document
      .querySelector("#gallery")
      .scrollIntoView({ behavior: "auto", block: "start" });
  }),
);
document.querySelector("#reset-filter").addEventListener("click", () => {
  category = "all";
  searchInput.value = "";
  filterCatalog();
  searchInput.focus();
});

function syncMotion() {
  document.documentElement.classList.toggle("motion-reduced", motionStopped());
  document
    .querySelectorAll(".cell .demo")
    .forEach((stage) => stage.classList.remove("playing"));
  if (motionStopped()) {
    document.querySelectorAll(".t1").forEach((el) => {
      clearInterval(el._typeTimer);
      el.textContent = el.dataset.text;
    });
    document.querySelectorAll(".s5").forEach((el) => {
      cancelAnimationFrame(el._countFrame);
      el.textContent = Number(el.dataset.to).toLocaleString();
    });
  }
  requestAnimationFrame(() => {
    if (typeof onScroll === "function") onScroll();
  });
  if (typeof refreshAutoplay === "function") refreshAutoplay();
}
motionToggle.addEventListener("change", syncMotion);
systemMotion.addEventListener("change", () => {
  motionToggle.checked = systemMotion.matches;
  syncMotion();
});
syncMotion();

function playStage(stage) {
  if (stage.dataset.spatial) {
    window.spatialMotion?.restart(stage);
    return;
  }
  if (motionStopped()) {
    announce("動きを抑えた状態で表示しています");
    return;
  }
  clearTimeout(stage._replayTimer);
  stage.classList.remove("playing");
  const replay = stage.querySelector(".replay");
  replay?.classList.remove("is-running");
  stage
    .querySelectorAll(".is-in")
    .forEach((el) => el.classList.remove("is-in"));
  stage.querySelectorAll("[data-done]").forEach((el) => delete el.dataset.done);
  stage
    .querySelectorAll("*")
    .forEach((el) => el.classList.remove("is-demo-active"));
  void stage.offsetWidth;
  // The layout read above is sufficient to restart CSS motion. Apply control
  // states immediately so a background tab cannot delay the requested action.
  stage.classList.add("playing");
  replay?.classList.add("is-running");
  stage
    .querySelectorAll("*:not(.replay)")
    .forEach((el) => el.classList.add("is-demo-active"));
  if (typeof checkIn === "function") checkIn();
  window.extendedMotion?.play(stage, true);
  window.clickMotion?.replay(stage);
  window.loadMotion?.play(stage, true);
  playLegacyAction(stage);
  if (stage.dataset.effect === "53") morphShape();
  if (stage.dataset.effect === "54") selectSpring((springIndex + 1) % 3);
  if (stage.dataset.effect === "57") saveDemo();
  if (stage.dataset.effect === "59") toggleTools();
  stage._replayTimer = setTimeout(() => {
    stage.classList.remove("playing");
    replay?.classList.remove("is-running");
    stage
      .querySelectorAll(".is-demo-active")
      .forEach((el) => el.classList.remove("is-demo-active"));
  }, 2200);
}

function playLegacyAction(stage) {
  const number = Number(stage.closest(".cell").dataset.number);
  const controls = {
    41: ".u1",
    42: ".u2 button",
    44: ".u4btn",
    45: ".u5 input",
    46: ".u6btn",
    50: ".u10btn",
  };
  if (controls[number]) stage.querySelector(controls[number]).click();
  if (number === 43) {
    const buttons = [...stage.querySelectorAll(".tl button")];
    buttons[
      (buttons.findIndex((button) => button.classList.contains("on")) + 1) %
        buttons.length
    ].click();
  }
  if (number === 6) {
    const button = stage.querySelector(".b6");
    const rect = button.getBoundingClientRect();
    button.dispatchEvent(
      new MouseEvent("click", {
        clientX: rect.x + rect.width / 2,
        clientY: rect.y + rect.height / 2,
      }),
    );
  }
  if (number === 3 || number === 14) {
    const target = stage.querySelector(number === 3 ? ".b3" : ".h4");
    target.animate(
      [
        { transform: "none" },
        {
          transform:
            number === 3
              ? "translate(12px,-5px)"
              : "perspective(800px) rotateY(8deg) rotateX(-5deg)",
        },
        { transform: "none" },
      ],
      { duration: 1200, easing: "ease-in-out" },
    );
  }
  if (number === 18) {
    const target = stage.querySelector(".h8");
    target.style.setProperty("--mx", "50%");
    target.style.setProperty("--my", "50%");
  }
  if (number === 20) {
    const target = stage.querySelector(".dot");
    target.style.opacity = "1";
    target.animate(
      [
        { transform: "translate(35px,50px)" },
        { transform: "translate(150px,90px)" },
      ],
      { duration: 1300, easing: "ease-in-out" },
    );
    setTimeout(() => {
      target.style.opacity = "";
    }, 1400);
  }
  if (number === 24) {
    document
      .querySelector(".progress")
      .animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: 1200,
        easing: "ease-in-out",
      });
  }
  if (number === 29)
    document
      .querySelector(".hs")
      .scrollIntoView({ behavior: "smooth", block: "center" });
  if (number === 30) {
    const target = stage.querySelector(".site-head");
    target.animate(
      [
        { transform: "translateY(0)" },
        { transform: "translateY(-100%)" },
        { transform: "translateY(0)" },
      ],
      { duration: 1400, easing: "ease-in-out" },
    );
  }
  if (number === 58)
    stage
      .querySelector(".scroll-scale")
      .animate([{ transform: "scale(.72)" }, { transform: "scale(1)" }], {
        duration: 1000,
        easing: "ease-in-out",
      });
}

document
  .querySelectorAll(".replay")
  .forEach((button) =>
    button.addEventListener("click", () => playStage(button.closest(".demo"))),
  );
// One scheduler per visible stage. Modal, toast and drawer previews stay inside
// the card, so browsing the library never opens a page-level overlay.
const visibleStages = new Set();
function ambientState(stage, active) {
  stage.classList.toggle("playing", active);
  stage
    .querySelectorAll("*:not(.replay)")
    .forEach((el) => el.classList.toggle("is-demo-active", active));
  const number = Number(stage.closest(".cell").dataset.number);
  const reveal = stage.querySelectorAll(
    ".s1,.s2w,.s6,.s7,.s8,.t2,.t5,.t8,.t10",
  );
  reveal.forEach((el) => el.classList.toggle("is-in", active));
  if (number === 41) {
    const button = stage.querySelector(".u1");
    button.classList.toggle("on", active);
    button.setAttribute("aria-expanded", active);
  }
  if (number === 42) {
    const item = stage.querySelector(".it");
    item.classList.toggle("on", active);
    item.querySelector("button").setAttribute("aria-expanded", active);
    item.querySelector(".bd").inert = !active;
  }
  if (number === 45) stage.querySelector(".u5 input").checked = active;
  window.extendedMotion?.play(stage, active);
  window.clickMotion?.play(stage, active);
  window.loadMotion?.play(stage, active);
  if (!active) return;
  stage.dataset.cycles = String(Number(stage.dataset.cycles || 0) + 1);
  if ([3, 6, 14, 18, 20].includes(number)) playLegacyAction(stage);
  if (number === 25) {
    const el = stage.querySelector(".s5");
    delete el.dataset.done;
    countUp(el);
  }
  if (number === 31) {
    const el = stage.querySelector(".t1");
    delete el.dataset.done;
    typeIt(el);
  }
  if (number === 37) scramble(stage.querySelector(".t7"));
  if (number === 43) {
    const buttons = [...stage.querySelectorAll(".tl button")];
    buttons[Number(stage.dataset.cycles) % buttons.length].click();
  }
  if (number === 53) morphShape();
  if (number === 54) selectSpring((springIndex + 1) % 3);
  if (number === 57) saveDemo();
  if (number === 59) toggleTools();
}
function stopAmbient(stage) {
  window.extendedMotion?.stop(stage);
  window.clickMotion?.stop(stage);
  window.loadMotion?.stop(stage);
  clearTimeout(stage._loopTimer);
  clearTimeout(stage._phaseTimer);
  stage.classList.remove("preview-running");
  stage
    .querySelectorAll("*")
    .forEach((el) => (el.style.animationPlayState = "paused"));
  if (motionStopped()) {
    stage.classList.remove("playing");
    stage
      .querySelectorAll(".is-demo-active")
      .forEach((el) => el.classList.remove("is-demo-active"));
  }
}
function startAmbient(stage, delay = 0) {
  // Spatial scenes share one renderer and own their visibility scheduler.
  if (stage.dataset.spatial) return;
  clearTimeout(stage._loopTimer);
  clearTimeout(stage._phaseTimer);
  if (motionStopped() || document.hidden || !visibleStages.has(stage)) {
    stopAmbient(stage);
    return;
  }
  stage.classList.add("preview-running");
  stage
    .querySelectorAll("*")
    .forEach((el) => (el.style.animationPlayState = "running"));
  stage._loopTimer = setTimeout(() => {
    if (
      performance.now() < (stage._pauseUntil || 0) ||
      stage.contains(document.activeElement)
    ) {
      startAmbient(stage, 1000);
      return;
    }
    ambientState(stage, false);
    void stage.offsetWidth;
    ambientState(stage, true);
    stage._phaseTimer = setTimeout(() => {
      if (
        performance.now() >= (stage._pauseUntil || 0) &&
        !stage.contains(document.activeElement)
      )
        ambientState(stage, false);
    }, 2100);
    stage._loopTimer = setTimeout(() => startAmbient(stage), 3700);
  }, delay);
}
function refreshAutoplay() {
  // This function is also called during initial setup, before the set exists.
  if (!window.autoplayReady) return;
  document
    .querySelectorAll(".demo")
    .forEach((stage) =>
      visibleStages.has(stage) ? startAmbient(stage) : stopAmbient(stage),
    );
}
const visibility = new IntersectionObserver(
  (entries) =>
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        visibleStages.add(entry.target);
        startAmbient(entry.target, 80);
      } else {
        visibleStages.delete(entry.target);
        stopAmbient(entry.target);
      }
    }),
  { threshold: 0.2 },
);
document.querySelectorAll(".demo").forEach((stage) => {
  const pause = () => {
    stage._pauseUntil = performance.now() + 8000;
  };
  stage.addEventListener("pointerdown", pause);
  stage.addEventListener("focusin", pause);
  visibility.observe(stage);
});
window.autoplayReady = true;
document.addEventListener("visibilitychange", refreshAutoplay);

const morphPath = document.querySelector(".morph-path");
const circlePoints = [
  50, 10, 72, 10, 90, 28, 90, 50, 90, 72, 72, 90, 50, 90, 28, 90, 10, 72, 10,
  50, 10, 28, 28, 10, 50, 10,
];
const squarePoints = [
  22, 15, 22, 15, 85, 15, 85, 22, 85, 22, 85, 85, 78, 85, 78, 85, 15, 85, 15,
  78, 15, 78, 15, 15, 22, 15,
];
let morphProgress = 0;
let morphFrame;
function morphShape() {
  cancelAnimationFrame(morphFrame);
  const from = morphProgress;
  const to = morphProgress > 0.5 ? 0 : 1;
  const start = performance.now();
  function update(now) {
    const t = motionStopped() ? 1 : Math.min((now - start) / 800, 1);
    morphProgress = from + (to - from) * (1 - (1 - t) ** 3);
    const p = circlePoints.map(
      (value, i) => value + (squarePoints[i] - value) * morphProgress,
    );
    morphPath.setAttribute(
      "d",
      `M${p[0]} ${p[1]} C${p.slice(2, 8).join(" ")} C${p.slice(8, 14).join(" ")} C${p.slice(14, 20).join(" ")} C${p.slice(20).join(" ")}Z`,
    );
    if (t < 1) morphFrame = requestAnimationFrame(update);
  }
  morphFrame = requestAnimationFrame(update);
}
document.querySelector(".morph-trigger").addEventListener("click", morphShape);
const springButtons = [...document.querySelectorAll(".spring-tabs button")];
let springIndex = 0;
function selectSpring(index) {
  springIndex = index;
  document.querySelector(".spring-ind").style.transform =
    `translateX(${100 * index}%)`;
  springButtons.forEach((button, i) =>
    button.setAttribute("aria-pressed", index === i),
  );
}
springButtons.forEach((button, index) =>
  button.addEventListener("click", () => selectSpring(index)),
);
document.querySelector(".spring-tabs").addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  selectSpring((springIndex + (event.key === "ArrowRight" ? 1 : 2)) % 3);
  springButtons[springIndex].focus();
});
document.querySelector(".stack").addEventListener("click", (event) => {
  const stack = event.currentTarget;
  stack.insertBefore(stack.lastElementChild, stack.firstElementChild);
  playStage(stack.closest(".demo"));
});
document
  .querySelector(".border-light")
  .addEventListener("click", (event) =>
    playStage(event.currentTarget.closest(".demo")),
  );
const stateButton = document.querySelector(".state-button");
let saveTimer, resetTimer;
function saveDemo() {
  clearTimeout(saveTimer);
  clearTimeout(resetTimer);
  stateButton.dataset.state = "saving";
  stateButton.querySelector("span").textContent = "保存中";
  stateButton.querySelector(".state-symbol").textContent = "";
  stateButton.disabled = true;
  saveTimer = setTimeout(
    () => {
      stateButton.dataset.state = "saved";
      stateButton.querySelector("span").textContent = "保存しました";
      stateButton.querySelector(".state-symbol").textContent = "✓";
      resetTimer = setTimeout(() => {
        stateButton.dataset.state = "";
        stateButton.querySelector("span").textContent = "保存する";
        stateButton.querySelector(".state-symbol").textContent = "→";
        stateButton.disabled = false;
      }, 1800);
    },
    motionStopped() ? 0 : 800,
  );
}
stateButton.addEventListener("click", saveDemo);
const toolToggle = document.querySelector(".tool-toggle");
function toggleTools() {
  const open = toolToggle.getAttribute("aria-expanded") !== "true";
  toolToggle.setAttribute("aria-expanded", open);
  document.querySelector("#tool-options").hidden = !open;
}
toolToggle.addEventListener("click", toggleTools);
document
  .querySelectorAll("[data-tool]")
  .forEach((button) =>
    button.addEventListener("click", () =>
      announce(`${button.dataset.tool}を選びました（操作デモ）`),
    ),
  );

let scaleTick = false;
function updateScale() {
  const el = document.querySelector(".scroll-scale");
  const stage = el.closest(".demo");
  const rect = stage.getBoundingClientRect();
  if (!motionStopped() && rect.top < innerHeight && rect.bottom > 0) {
    const progress = Math.min(
      1,
      Math.max(0, (innerHeight - rect.top) / (innerHeight + rect.height)),
    );
    el.style.transform = `scale(${0.72 + 0.28 * Math.sin(progress * Math.PI)})`;
  }
  scaleTick = false;
}
addEventListener(
  "scroll",
  () => {
    if (!scaleTick) {
      scaleTick = true;
      requestAnimationFrame(updateScale);
    }
  },
  { passive: true },
);
addEventListener("resize", updateScale);

document.querySelectorAll(".copy-brief").forEach((button) =>
  button.addEventListener("click", async () => {
    const card = button.closest(".cell");
    const title = card.querySelector("h3").textContent;
    const detail = card.querySelector(".sample-meta > p").textContent;
    const source = card.querySelector(".source-link");
    const reference = `${location.origin}${location.pathname}#${card.id}`;
    const interaction =
      Number(card.dataset.number) > 250
        ? "読み込み中から完了までの状態を示し、完了後は本文へ自然に切り替えてください。読み上げではrole=\"status\"やaria-valuenow等で読み込み中であることと進み具合を伝えてください。表示が一瞬で終わる場合は出さないよう、表示までに短い待ち時間を設けてください。"
        : Number(card.dataset.number) > 200
        ? "クリックに加え、スマートフォンのタップとEnter・Spaceキーで同じ反応を返してください。連続で押しても表示が崩れないようにし、状態が変わる部品はaria-pressed等で状態を伝えてください。"
        : Number(card.dataset.number) > 100
        ? "3Dの表示は指定したエリア内に収め、本文の可読性を保ってください。PC・スマートフォンのドラッグと、矢印キーによる回転に対応してください。画面外では描画を停止してください。"
        : "使用箇所は対象の見出し・ボタン・UI部品に限定し、本文の可読性を保ってください。PCのホバーに加え、スマートフォンのタップとキーボード操作に対応してください。";
    const brief = `「${title}」を参考にしたアニメーションを実装してください。\n${detail}\n${interaction}動きを抑える設定では静止表示にしてください。文字と矢印を左右に置くリンクは、両端に1em以上の内側余白を確保してください。\n見本：${reference}${source ? "\n参考：" + source.href : ""}`;
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(brief);
      announce("依頼文をコピーしました");
    } catch {
      const dialog = document.querySelector("#copy-fallback");
      dialog.querySelector("textarea").value = brief;
      dialog.showModal();
      dialog.querySelector("textarea").select();
    }
  }),
);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.body.classList.contains("dr")) {
    document.querySelector(".drawer .x").click();
  }
  if (event.key === "Tab" && document.body.classList.contains("dr")) {
    event.preventDefault();
    document.querySelector(".drawer .x").focus();
  }
});
