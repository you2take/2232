/* Samples 251–300: loading states. Most loops are CSS; this file drives the
   samples that show numbers or steps. catalog.js calls play() once per cycle. */
(() => {
  const timers = new WeakMap();
  const $ = (stage, selector) => stage.querySelector(selector);
  function later(stage, callback, delay) {
    const list = timers.get(stage) || [];
    list.push(setTimeout(callback, delay));
    timers.set(stage, list);
  }
  function clear(stage) {
    (timers.get(stage) || []).forEach(clearTimeout);
    timers.delete(stage);
    cancelAnimationFrame(stage._ldFrame);
  }
  // Calls update(t) with eased progress 0→1 over the given duration.
  function tween(stage, duration, update, done) {
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / duration, 1);
      update(1 - (1 - t) ** 2);
      if (t < 1) stage._ldFrame = requestAnimationFrame(step);
      else done?.();
    };
    stage._ldFrame = requestAnimationFrame(step);
  }
  function progress(stage, selector, value) {
    const bar = $(stage, selector);
    bar.setAttribute("aria-valuenow", String(Math.round(value * 100)));
    return bar;
  }

  const runs = {
    272(stage) {
      const output = $(stage, "output");
      const fill = $(stage, ".ld-progress > i");
      const label = $(stage, ".ld-progress span");
      label.textContent = "データを読み込んでいます";
      tween(stage, 1700, (t) => {
        progress(stage, ".ld-progress", t);
        fill.style.setProperty("--p", t);
        output.textContent = `${Math.round(t * 100)}%`;
      }, () => (label.textContent = "読み込みが完了しました"));
    },
    274(stage) {
      const list = $(stage, ".ld-steps");
      const items = [...list.children];
      items.forEach((item) => item.classList.remove("is-done"));
      list.style.setProperty("--step", 0);
      items.forEach((item, i) =>
        later(stage, () => {
          item.classList.add("is-done");
          list.style.setProperty("--step", i / (items.length - 1));
        }, 200 + i * 550),
      );
    },
    276(stage) {
      const output = $(stage, "output");
      tween(stage, 1700, (t) => {
        progress(stage, ".ld-circle", t);
        $(stage, ".ld-circle").style.setProperty("--p", t);
        output.textContent = String(Math.round(t * 100));
      });
    },
    278(stage) {
      const box = $(stage, ".ld-upload");
      const fill = $(stage, ".ld-upload div > i");
      const status = $(stage, ".ld-upload em");
      box.classList.remove("is-done");
      tween(stage, 1500, (t) => {
        fill.style.setProperty("--p", t);
        status.textContent = `アップロード中 ${Math.round(t * 100)}%`;
      }, () => {
        box.classList.add("is-done");
        status.textContent = "アップロードが完了しました";
      });
    },
    279(stage) {
      const button = $(stage, ".ld-sendbtn");
      const label = button.querySelector("span");
      button.classList.add("is-sending");
      label.textContent = "送信中";
      later(stage, () => (label.textContent = "送信しました"), 1350);
    },
    292(stage) {
      const number = $(stage, ".ld-loader b");
      tween(stage, 1200, (t) => (number.textContent = String(Math.round(t * 100))));
    },
    298(stage) {
      const message = $(stage, ".ld-loader p");
      ["データを取得しています", "画像を準備しています", "まもなく表示します"].forEach(
        (text, i) => later(stage, () => (message.textContent = text), i * 550),
      );
    },
  };
  // Returns a sample to its initial (static) state at the end of a cycle.
  const resets = {
    279(stage) {
      const button = $(stage, ".ld-sendbtn");
      button.classList.remove("is-sending");
      button.querySelector("span").textContent = "送信する";
    },
    292: (stage) => ($(stage, ".ld-loader b").textContent = "0"),
    298: (stage) =>
      ($(stage, ".ld-loader p").textContent = "データを取得しています"),
  };

  window.loadMotion = {
    play(stage, active) {
      if (!stage.hasAttribute("data-load")) return;
      clear(stage);
      const n = stage.dataset.load;
      if (active) runs[n]?.(stage);
      else resets[n]?.(stage);
    },
    stop: clear,
  };
  // The send button is also a real control: pressing it runs the same sequence.
  document.querySelectorAll('[data-load="279"] .ld-sendbtn').forEach((button) =>
    button.addEventListener("click", () => {
      const stage = button.closest(".demo");
      if (button.classList.contains("is-sending")) return;
      window.loadMotion.play(stage, true);
      later(stage, () => resets[279](stage), 2600);
    }),
  );
})();
