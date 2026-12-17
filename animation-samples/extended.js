/* Optional adapters for samples 61–100. No additional animation framework. */
(() => {
  const timers = new WeakMap();
  const $ = (stage, selector) => stage.querySelector(selector);
  function clear(stage) {
    (timers.get(stage) || []).forEach(clearTimeout);
    timers.delete(stage);
  }
  function later(stage, callback, delay) {
    const list = timers.get(stage) || [];
    list.push(setTimeout(callback, delay));
    timers.set(stage, list);
  }
  function restart(stage) {
    stage.classList.remove("playing");
    void stage.offsetWidth;
    stage.classList.add("playing");
  }
  function choose(container, selector, index) {
    container
      .querySelectorAll(selector)
      .forEach((button, i) =>
        button.setAttribute("aria-pressed", String(i === index)),
      );
  }
  function comparison(stage, value) {
    const container = $(stage, ".ex-comparison");
    container.style.setProperty("--cut", `${value}%`);
    container.querySelector("input").value = value;
  }
  function range(stage, value) {
    $(stage, ".ex-range input").value = value;
    $(stage, ".ex-range output").textContent = `${value}%`;
  }
  function step(stage, value) {
    const button = $(stage, ".ex-stepper");
    button.dataset.step = value;
    button.style.setProperty("--step", value / 2);
    button.setAttribute("aria-label", `工程${value + 1}、次の工程へ進む`);
    button
      .querySelectorAll("span")
      .forEach((el, i) => el.classList.toggle("is-complete", i <= value));
  }
  function swipe(stage, value) {
    const container = $(stage, ".ex-swipe");
    container.querySelector("input").value = value;
    container.classList.toggle("is-confirmed", value >= 98);
    container.querySelector("span").textContent =
      value >= 98 ? "確定しました" : "右へスライド";
  }
  function like(stage, active) {
    $(stage, ".ex-like").setAttribute("aria-pressed", active);
    $(stage, ".ex-like span").textContent = active ? "25" : "24";
  }
  function night(stage, active) {
    const button = $(stage, ".ex-daynight");
    button.setAttribute("aria-pressed", active);
    button.setAttribute(
      "aria-label",
      active ? "昼の表示に切り替え" : "夜の表示に切り替え",
    );
  }
  function validate(stage, automatic = false) {
    const container = $(stage, ".ex-validation");
    const valid =
      !automatic &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(container.querySelector("input").value);
    container.classList.remove("is-error", "is-valid");
    void container.offsetWidth;
    container.classList.add(valid ? "is-valid" : "is-error");
    container.querySelector("input").setAttribute("aria-invalid", !valid);
    container.querySelector("span").textContent = valid
      ? "入力形式を確認しました"
      : "メールアドレスの形式を確認してください";
  }
  const adapters = {
    62(stage, active) {
      if (active) {
        stage._flap = ((stage._flap || 1) % 9) + 1;
        $(stage, ".ex-flap span").textContent = String(stage._flap).padStart(
          2,
          "0",
        );
      }
    },
    70(stage, active) {
      if (active) {
        stage._badge = ((stage._badge || 3) % 8) + 1;
        $(stage, ".ex-badge").textContent = stage._badge;
      }
    },
    71(stage, active) {
      choose(
        stage,
        ".ex-tiles button",
        active ? Number(stage.dataset.cycles || 1) % 3 : 0,
      );
    },
    73(stage, active) {
      $(stage, ".ex-flip").setAttribute("aria-pressed", active);
    },
    79(stage, active) {
      comparison(stage, active ? 20 : 50);
      if (active) {
        later(stage, () => comparison(stage, 80), 500);
        later(stage, () => comparison(stage, 50), 1400);
      }
    },
    80(stage, active) {
      choose(
        stage,
        ".ex-gallery button",
        active ? Number(stage.dataset.cycles || 1) % 3 : 0,
      );
    },
    81(stage, active) {
      $(stage, ".ex-check input").checked = active;
    },
    82(stage, active) {
      $(
        stage,
        `.ex-radio input[value="${active ? "plus" : "basic"}"]`,
      ).checked = true;
    },
    83(stage, active) {
      range(stage, active ? 80 : 50);
      if (active) {
        later(stage, () => range(stage, 35), 700);
        later(stage, () => range(stage, 60), 1400);
      }
    },
    84(stage, active) {
      step(stage, active ? 1 : 0);
      if (active) later(stage, () => step(stage, 2), 850);
    },
    85(stage, active) {
      const button = $(stage, ".ex-hold");
      button.querySelector("span").textContent = "長押しで確定";
      button.style.setProperty("--hold", 0);
      if (active)
        later(
          stage,
          () => {
            button.querySelector("span").textContent = "確定しました";
          },
          1500,
        );
    },
    86(stage, active) {
      swipe(stage, 0);
      if (active) later(stage, () => swipe(stage, 100), 1000);
    },
    87: like,
    88: night,
    90(stage, active) {
      if (active) validate(stage, true);
      else {
        const container = $(stage, ".ex-validation");
        container.classList.remove("is-error", "is-valid");
        container.querySelector("input").setAttribute("aria-invalid", "false");
        container.querySelector("span").textContent = "入力例の確認デモ";
      }
    },
  };
  window.extendedMotion = {
    play(stage, active) {
      if (!stage.hasAttribute("data-extended")) return;
      clear(stage);
      adapters[stage.dataset.extended]?.(stage, active);
    },
    stop(stage) {
      clear(stage);
      const hold = $(stage, ".ex-hold");
      if (hold) cancelAnimationFrame(hold._holdFrame);
    },
  };

  document.querySelectorAll(".extended-demo").forEach((stage) => {
    stage.querySelectorAll("[data-action]").forEach((button) =>
      button.addEventListener("click", (event) => {
        const action = button.dataset.action;
        if (action === "hold") return;
        if (action === "tile" || action === "gallery") {
          choose(
            stage,
            action === "tile" ? ".ex-tiles button" : ".ex-gallery button",
            [...button.parentElement.children].indexOf(button),
          );
        } else if (action === "flip") {
          stage.classList.remove("playing");
          button.setAttribute(
            "aria-pressed",
            button.getAttribute("aria-pressed") !== "true",
          );
        } else if (action === "reorder") {
          stage.classList.remove("playing");
          button.classList.toggle("is-swapped");
        } else if (action === "step") {
          step(stage, (Number(button.dataset.step || 0) + 1) % 3);
        } else if (action === "like") {
          like(stage, button.getAttribute("aria-pressed") !== "true");
        } else if (action === "daynight") {
          night(stage, button.getAttribute("aria-pressed") !== "true");
        } else if (action === "validate") {
          validate(stage);
        } else {
          restart(stage);
          window.extendedMotion.play(stage, true);
        }
      }),
    );
    const compareInput = $(stage, ".ex-comparison input");
    compareInput?.addEventListener("input", () => {
      clear(stage);
      comparison(stage, compareInput.value);
    });
    const rangeInput = $(stage, ".ex-range input");
    rangeInput?.addEventListener("input", () => {
      clear(stage);
      range(stage, rangeInput.value);
    });
    const swipeInput = $(stage, ".ex-swipe input");
    swipeInput?.addEventListener("input", () => {
      clear(stage);
      swipe(stage, Number(swipeInput.value));
    });

    const hold = $(stage, ".ex-hold");
    if (!hold) return;
    function cancelHold() {
      cancelAnimationFrame(hold._holdFrame);
      hold.classList.remove("is-holding");
      if (!hold._confirmed) {
        hold.style.setProperty("--hold", 0);
        hold.querySelector("span").textContent = "長押しで確定";
      }
    }
    function beginHold() {
      clear(stage);
      stage.classList.remove("playing");
      hold._confirmed = false;
      hold.classList.add("is-holding");
      hold.querySelector("span").textContent = "そのまま押してください";
      const start = performance.now();
      cancelAnimationFrame(hold._holdFrame);
      function update(now) {
        const progress = Math.min((now - start) / 1300, 1);
        hold.style.setProperty("--hold", progress);
        if (progress < 1) hold._holdFrame = requestAnimationFrame(update);
        else {
          hold._confirmed = true;
          hold.querySelector("span").textContent = "確定しました";
          hold.classList.remove("is-holding");
          if (typeof announce === "function")
            announce("長押し操作が完了しました（デモ）");
        }
      }
      hold._holdFrame = requestAnimationFrame(update);
    }
    hold.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      hold.setPointerCapture(event.pointerId);
      beginHold();
    });
    ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach(
      (type) => hold.addEventListener(type, cancelHold),
    );
    hold.addEventListener("keydown", (event) => {
      if ([" ", "Enter"].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat) beginHold();
      }
    });
    hold.addEventListener("keyup", (event) => {
      if ([" ", "Enter"].includes(event.key)) {
        event.preventDefault();
        cancelHold();
      }
    });
  });
})();
