/* Samples 201–250: click and tap feedback. Web Animations API only, no framework. */
(() => {
  const timers = new WeakMap();
  const reduced = () =>
    typeof motionStopped === "function" ? motionStopped() : false;
  const ms = (value) => (reduced() ? 0 : value);
  const $ = (stage, selector) => stage.querySelector(selector);
  const $$ = (stage, selector) => [...stage.querySelectorAll(selector)];
  const pressed = (el) =>
    el.getAttribute("aria-pressed") === "true" ||
    el.getAttribute("aria-expanded") === "true" ||
    el.getAttribute("aria-checked") === "true";

  function later(stage, callback, delay) {
    const list = timers.get(stage) || [];
    list.push(setTimeout(callback, ms(delay)));
    timers.set(stage, list);
  }
  function clear(stage) {
    (timers.get(stage) || []).forEach(clearTimeout);
    timers.delete(stage);
  }
  function animate(el, keyframes, options) {
    if (reduced()) return null;
    return el.animate(keyframes, { fill: "none", ...options });
  }
  function center(stage, el) {
    const box = stage.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left - box.left + rect.width / 2,
      y: rect.top - box.top + rect.height / 2,
    };
  }
  // Short-lived decoration placed at a stage coordinate and removed after play.
  function spawn(stage, className, point, keyframes, options, html = "") {
    if (reduced()) return;
    const el = document.createElement("span");
    el.className = `ck-fx ${className}`;
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = html;
    el.style.left = `${point.x}px`;
    el.style.top = `${point.y}px`;
    stage.append(el);
    const play = el.animate(keyframes, { fill: "both", ...options });
    play.onfinish = () => el.remove();
    play.oncancel = () => el.remove();
    return el;
  }
  function toggle(el, attribute = "aria-pressed") {
    const next = el.getAttribute(attribute) !== "true";
    el.setAttribute(attribute, String(next));
    return next;
  }
  const pop = (el, scale = 1.2) =>
    animate(
      el,
      [
        { transform: "scale(1)" },
        { transform: `scale(${scale})`, offset: 0.4 },
        { transform: "scale(1)" },
      ],
      { duration: 420, easing: "ease-out" },
    );
  const HEART =
    '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>';
  const SPARK =
    '<svg viewBox="0 0 24 24"><path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12Z"/></svg>';
  const PAPER = ["#e81e62", "#f3f4f6", "#5f1f36", "#464646", "#ff4d85"];

  // Transition samples: cover, swap the visible page, uncover.
  function pages(stage) {
    return {
      a: $(stage, '[data-page="a"]'),
      b: $(stage, '[data-page="b"]'),
      cover: $(stage, ".ck-cover"),
    };
  }
  function show(stage, name) {
    const { a, b } = pages(stage);
    a.hidden = name !== "a";
    b.hidden = name !== "b";
    stage.dataset.page = name;
  }
  function busy(stage, duration) {
    if (stage._ckBusy > performance.now()) return true;
    stage._ckBusy = performance.now() + ms(duration);
    return false;
  }
  function coverSwap(stage, to, coverIn, coverOut, inTime, outTime, swapAt) {
    if (busy(stage, inTime + outTime)) return;
    const { cover } = pages(stage);
    if (reduced()) {
      show(stage, to);
      return;
    }
    cover.animate(coverIn, { duration: inTime, easing: "ease-in-out", fill: "forwards" });
    later(stage, () => show(stage, to), swapAt ?? inTime);
    later(
      stage,
      () =>
        cover.animate(coverOut, {
          duration: outTime,
          easing: "ease-in-out",
          fill: "forwards",
        }),
      inTime,
    );
  }

  const fx = {
    201: (stage, p, el) =>
      animate(
        el,
        [
          { transform: "scale(1)" },
          { transform: "scale(.92)", offset: 0.25 },
          { transform: "scale(1.04)", offset: 0.65 },
          { transform: "scale(1)" },
        ],
        { duration: 520, easing: "ease-out" },
      ),
    202: (stage, p, el) =>
      animate(
        el,
        [
          { transform: "translateY(-3px)", boxShadow: "0 6px 0 #ff4d85" },
          { transform: "translateY(3px)", boxShadow: "0 0 0 #ff4d85", offset: 0.3 },
          { transform: "translateY(-3px)", boxShadow: "0 6px 0 #ff4d85" },
        ],
        { duration: 420, easing: "ease-out" },
      ),
    203: (stage, p, el) =>
      animate(
        el,
        [
          { transform: "scale(1,1)" },
          { transform: "scale(1.25,.75)", offset: 0.2 },
          { transform: "scale(.85,1.15)", offset: 0.45 },
          { transform: "scale(1.05,.95)", offset: 0.7 },
          { transform: "scale(1,1)" },
        ],
        { duration: 700, easing: "ease-out" },
      ),
    204(stage) {
      const box = $(stage, ".ck-shake");
      box.classList.add("is-error");
      $(stage, ".ck-shake-msg").textContent = "メールアドレスを入力してください";
      animate(
        $(stage, ".ck-shake label"),
        [0, -8, 8, -6, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 420, easing: "ease-out" },
      );
      later(stage, () => {
        box.classList.remove("is-error");
        $(stage, ".ck-shake-msg").textContent = "";
      }, 1800);
    },
    205: (stage, p, el) =>
      animate(
        el,
        [
          [1, 1],
          [1.25, 0.75],
          [0.75, 1.25],
          [1.15, 0.85],
          [0.95, 1.05],
          [1.05, 0.95],
          [1, 1],
        ].map(([x, y]) => ({ transform: `scale(${x},${y})` })),
        { duration: 800, easing: "ease-out" },
      ),
    206: (stage) =>
      animate(
        $(stage, ".ck-arrow-icon"),
        [
          { transform: "translateX(0)", opacity: 1 },
          { transform: "translateX(28px)", opacity: 0, offset: 0.45 },
          { transform: "translateX(-28px)", opacity: 0, offset: 0.46 },
          { transform: "translateX(0)", opacity: 1 },
        ],
        { duration: 600, easing: "ease-in-out" },
      ),
    207: (stage, p, el) =>
      animate(
        el,
        [
          { boxShadow: "0 0 0 0 rgba(232, 30, 98, .55)" },
          { boxShadow: "0 0 0 18px rgba(232, 30, 98, 0)" },
        ],
        { duration: 650, easing: "ease-out" },
      ),
    208: (stage, p, el) => {
      toggle(el);
      pop(el, 0.96);
    },
    209(stage, p, el) {
      const rect = el.getBoundingClientRect();
      const box = stage.getBoundingClientRect();
      el.style.setProperty("--x", `${p.x - (rect.left - box.left)}px`);
      el.style.setProperty("--y", `${p.y - (rect.top - box.top)}px`);
      toggle(el);
    },
    210(stage, p, el) {
      if (el.classList.contains("is-loading")) return;
      if (el.classList.contains("is-done")) {
        el.classList.remove("is-done");
        return;
      }
      el.classList.add("is-loading");
      later(stage, () => {
        el.classList.replace("is-loading", "is-done");
        pop(el, 1.12);
      }, 900);
    },

    211: (stage, p) =>
      spawn(stage, "ck-ripple", p, [
        { transform: "scale(0)", opacity: 0.35 },
        { transform: "scale(1)", opacity: 0 },
      ], { duration: 650, easing: "ease-out" }),
    212(stage, p) {
      [0, 140].forEach((delay, i) =>
        spawn(stage, "ck-ring", p, [
          { transform: "scale(.8)", opacity: 0.7 },
          { transform: `scale(${i ? 2.8 : 2})`, opacity: 0 },
        ], { duration: 700, delay, easing: "ease-out" }),
      );
      pop($(stage, ".ck-rings"), 0.9);
    },
    213(stage, p, el) {
      for (let i = 0; i < 8; i++) {
        const a = i * 45;
        spawn(stage, "ck-ray", p, [
          { transform: `rotate(${a}deg) translateY(-34px) scaleY(1)`, opacity: 1 },
          { transform: `rotate(${a}deg) translateY(-56px) scaleY(0)`, opacity: 0.6 },
        ], { duration: 480, easing: "ease-out" });
      }
      pop(el, 1.15);
    },
    214(stage, p) {
      for (let i = 0; i < 28; i++) {
        const dx = (Math.random() - 0.5) * 260;
        const up = 60 + Math.random() * 70;
        const spin = (Math.random() - 0.5) * 900;
        const paper = spawn(stage, "ck-paper", p, [
          { transform: "translate(0,0) rotate(0)", opacity: 1 },
          { transform: `translate(${dx * 0.6}px,${-up}px) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.4 },
          { transform: `translate(${dx}px,${-up + 120}px) rotate(${spin}deg)`, opacity: 0 },
        ], { duration: 1100 + Math.random() * 400, easing: "cubic-bezier(.2,.6,.4,1)" });
        if (paper) paper.style.background = PAPER[i % PAPER.length];
      }
    },
    215(stage, p, el) {
      pop(el, 1.15);
      for (let i = 0; i < 5; i++) {
        const drift = (Math.random() - 0.5) * 60;
        spawn(stage, "ck-heart", p, [
          { transform: "translate(0,0) scale(.4)", opacity: 0 },
          { transform: `translate(${drift / 2}px,-40px) scale(1)`, opacity: 1, offset: 0.3 },
          { transform: `translate(${drift}px,-100px) scale(.8)`, opacity: 0 },
        ], { duration: 1000, delay: i * 90, easing: "ease-out" }, HEART);
      }
    },
    216(stage, p, el) {
      const count = el.querySelector("b");
      count.textContent = String(Number(count.textContent) + 1);
      pop(count, 1.3);
      spawn(stage, "ck-float", { x: p.x + 40, y: p.y - 16 }, [
        { transform: "translateY(0)", opacity: 0 },
        { transform: "translateY(-14px)", opacity: 1, offset: 0.3 },
        { transform: "translateY(-40px)", opacity: 0 },
      ], { duration: 800, easing: "ease-out" }, "+1");
    },
    217(stage, p, el) {
      const rect = el.getBoundingClientRect();
      pop(el, 0.95);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const point = {
          x: p.x + Math.cos(a) * (rect.width / 2 + 10),
          y: p.y + Math.sin(a) * (rect.height / 2 + 12),
        };
        spawn(stage, "ck-twinkle", point, [
          { transform: "scale(0) rotate(0)", opacity: 0 },
          { transform: "scale(1) rotate(45deg)", opacity: 1, offset: 0.4 },
          { transform: "scale(0) rotate(90deg)", opacity: 0 },
        ], { duration: 700, delay: i * 50, easing: "ease-out" }, SPARK);
      }
    },
    218: (stage, p) =>
      spawn(stage, "ck-mark", p, [
        { transform: "scale(0)", opacity: 1 },
        { transform: "scale(1)", opacity: 1, offset: 0.1 },
        { transform: "scale(1)", opacity: 0.5, offset: 0.6 },
        { transform: "scale(.6)", opacity: 0 },
      ], { duration: 2400, easing: "ease-out" }),
    219(stage, p, el) {
      if (busy(stage, 1100)) return;
      animate(el, [
        { transform: "scale(1)", opacity: 1 },
        { transform: "scale(1.15)", opacity: 1, offset: 0.4 },
        { transform: "scale(1.4)", opacity: 0, offset: 0.6 },
        { transform: "scale(0)", opacity: 0, offset: 0.61 },
        { transform: "scale(0)", opacity: 0, offset: 0.75 },
        { transform: "scale(1)", opacity: 1 },
      ], { duration: 1100, easing: "ease-out" });
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const d = 64 + Math.random() * 24;
        spawn(stage, "ck-drop-dot", p, [
          { transform: "translate(0,0) scale(1)", opacity: 1 },
          { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.3)`, opacity: 0 },
        ], { duration: 520, delay: 200, easing: "ease-out" });
      }
    },
    220(stage, p, el) {
      const tiles = $$(stage, ".ck-tiles button");
      const origin = el.getBoundingClientRect();
      tiles.forEach((tile) => tile.classList.toggle("is-hit", tile === el));
      tiles.forEach((tile) => {
        if (tile === el) return pop(tile, 0.8);
        const rect = tile.getBoundingClientRect();
        const dx = rect.left - origin.left;
        const dy = rect.top - origin.top;
        const distance = Math.hypot(dx, dy);
        const push = 10 / Math.max(1, distance / 42);
        animate(tile, [
          { transform: "translate(0,0)" },
          { transform: `translate(${(dx / distance) * push}px,${(dy / distance) * push}px)`, offset: 0.35 },
          { transform: "translate(0,0)" },
        ], { duration: 520, delay: distance * 1.6, easing: "ease-out" });
      });
    },

    221: (stage, p, el) => {
      if (toggle(el)) pop(el, 1.15);
    },
    222(stage, p, el) {
      el.classList.add("is-stretch");
      later(stage, () => toggle(el, "aria-checked"), 120);
      later(stage, () => el.classList.remove("is-stretch"), 320);
    },
    223: (stage, p, el) => {
      if (toggle(el)) pop(el.querySelector("i"), 1.25);
    },
    224: (stage, p, el) =>
      el.setAttribute("aria-label", toggle(el) ? "一時停止" : "再生"),
    225: (stage, p, el) =>
      el.setAttribute("aria-label", toggle(el, "aria-expanded") ? "メニューを閉じる" : "メニュー"),
    226: (stage, p, el) => toggle(el, "aria-expanded"),
    227: (stage, p, el) => {
      el.querySelector("span").textContent = toggle(el) ? "フォロー中" : "フォロー";
    },
    228(stage, p, el) {
      const cart = $(stage, ".ck-cart");
      const target = center(stage, cart);
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      spawn(stage, "ck-fly", p, [
        { transform: "translate(0,0) scale(1)" },
        { transform: `translate(${dx * 0.5}px,${dy - 50}px) scale(1.1)`, offset: 0.5 },
        { transform: `translate(${dx}px,${dy}px) scale(.4)` },
      ], { duration: 620, easing: "ease-in-out" });
      later(stage, () => {
        const badge = cart.querySelector("b");
        badge.textContent = String((Number(badge.textContent) + 1) % 10);
        pop(cart, 1.18);
        pop(badge, 1.4);
      }, 600);
      pop(el, 0.95);
    },
    229(stage) {
      const box = $(stage, ".ck-copy");
      box.classList.add("is-copied");
      box.querySelector("em").textContent = "コピーしました";
      later(stage, () => box.classList.remove("is-copied"), 1500);
    },
    230(stage, p, el) {
      const rate = Number(el?.dataset.rate || 0);
      $$(stage, "[data-rate]").forEach((star, i) => {
        const on = i < rate;
        const was = star.getAttribute("aria-pressed") === "true";
        later(stage, () => {
          star.setAttribute("aria-pressed", String(on));
          if (on && !was) pop(star, 1.3);
        }, on ? i * 70 : 0);
      });
      stage.dataset.rate = String(rate);
    },

    231: (stage, p, el) => toggle(el, "aria-expanded"),
    232: (stage, p, el) => toggle(el, "aria-expanded"),
    233: (stage, p, el) => toggle(el, "aria-expanded"),
    234: (stage, p, el) => toggle(el, "aria-expanded"),
    235: (stage, p, el) => toggle(el, "aria-expanded"),
    236(stage, p, el) {
      const open = toggle(el, "aria-expanded");
      const input = $(stage, ".ck-search input");
      input.tabIndex = open ? 0 : -1;
      el.setAttribute("aria-label", open ? "検索を閉じる" : "検索を開く");
    },
    237: (stage, p, el) => toggle(el, "aria-expanded"),
    238(stage, p, el) {
      const button = $(stage, ".ck-sheet-wrap > button");
      const open = el.hasAttribute("data-close") ? false : !pressed(button);
      button.setAttribute("aria-expanded", String(open));
    },
    239: (stage, p, el) => toggle(el, "aria-expanded"),
    240: (stage, p, el) => {
      el.textContent = toggle(el, "aria-expanded") ? "閉じる" : "続きを読む";
    },

    // jinzai-kenkyusho.co.jp/about: 0.3s wipe in from the left, page change at
    // 0.2s, then a 0.4s wipe out to the right on the next page.
    241: (stage, p, el) =>
      coverSwap(
        stage,
        el.dataset.go,
        [
          { transform: "scaleX(0)", transformOrigin: "left center" },
          { transform: "scaleX(1)", transformOrigin: "left center" },
        ],
        [
          { transform: "scaleX(1)", transformOrigin: "right center" },
          { transform: "scaleX(0)", transformOrigin: "right center" },
        ],
        300,
        400,
        200,
      ),
    242(stage, p, el) {
      const { cover } = pages(stage);
      const screen = $(stage, ".ck-screen").getBoundingClientRect();
      const box = stage.getBoundingClientRect();
      const at = `${p.x - (screen.left - box.left)}px ${p.y - (screen.top - box.top)}px`;
      cover.style.clipPath = "circle(0%)";
      cover.style.transform = "none";
      coverSwap(
        stage,
        el.dataset.go,
        [
          { clipPath: `circle(0% at ${at})` },
          { clipPath: `circle(150% at ${at})` },
        ],
        [{ opacity: 1, clipPath: "circle(150%)" }, { opacity: 0, clipPath: "circle(150%)" }],
        450,
        300,
      );
    },
    243: (stage, p, el) =>
      coverSwap(
        stage,
        el.dataset.go,
        [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
        [{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }],
        350,
        400,
      ),
    244(stage, p, el) {
      if (busy(stage, 900)) return;
      if (reduced()) return show(stage, el.dataset.go);
      $$(stage, ".ck-strips i").forEach((strip, i) => {
        strip.animate(
          [
            { transform: "translateY(-101%)" },
            { transform: "translateY(0)", offset: 0.45 },
            { transform: "translateY(0)", offset: 0.55 },
            { transform: "translateY(101%)" },
          ],
          { duration: 800, delay: i * 50, easing: "ease-in-out" },
        );
      });
      later(stage, () => show(stage, el.dataset.go), 480);
    },
    245(stage, p, el) {
      if (busy(stage, 650)) return;
      const to = el.dataset.go;
      const current = el.closest(".ck-page");
      if (reduced()) return show(stage, to);
      current.animate(
        [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(.92)", opacity: 0 }],
        { duration: 260, easing: "ease-in", fill: "forwards" },
      );
      later(stage, () => {
        current.getAnimations().forEach((a) => a.cancel());
        show(stage, to);
        pages(stage)[to].animate(
          [{ transform: "scale(1.04)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }],
          { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" },
        );
      }, 260);
    },
    246(stage, p, el) {
      if (busy(stage, 750)) return;
      const { cover } = pages(stage);
      const screen = $(stage, ".ck-screen").getBoundingClientRect();
      const going = el.dataset.go === "b";
      if (going) {
        const rect = el.getBoundingClientRect();
        stage._ckCard = { x: rect.left - screen.left, y: rect.top - screen.top, w: rect.width, h: rect.height };
      }
      if (reduced() || !stage._ckCard) return show(stage, el.dataset.go);
      const card = stage._ckCard;
      const small = {
        transform: `translate(${card.x}px,${card.y}px) scale(${card.w / screen.width},${card.h / screen.height})`,
        borderRadius: "6px",
        opacity: 1,
      };
      const full = { transform: "translate(0,0) scale(1,1)", borderRadius: "0px", opacity: 1 };
      cover.style.transformOrigin = "0 0";
      cover.style.background = "#0f0f0f";
      cover.animate(going ? [small, full, { ...full, opacity: 0 }] : [{ ...full, opacity: 0 }, full, small, { ...small, opacity: 0 }], {
        duration: 700,
        easing: "cubic-bezier(.16,1,.3,1)",
      });
      if (going) later(stage, () => show(stage, "b"), 450);
      else show(stage, "a");
    },
    247: (stage, p, el) => {
      const { cover } = pages(stage);
      cover.style.inset = "0 -40%";
      coverSwap(
        stage,
        el.dataset.go,
        [{ transform: "skewX(-18deg) translateX(-110%)" }, { transform: "skewX(-18deg) translateX(0)" }],
        [{ transform: "skewX(-18deg) translateX(0)" }, { transform: "skewX(-18deg) translateX(110%)" }],
        350,
        350,
      );
    },
    248(stage, p, el) {
      if (busy(stage, 900)) return;
      if (reduced()) return show(stage, el.dataset.go);
      $$(stage, ".ck-blinds i").forEach((blind, i) => {
        blind.animate(
          [
            { transform: "scaleY(0)", transformOrigin: "top" },
            { transform: "scaleY(1)", transformOrigin: "top", offset: 0.45 },
            { transform: "scaleY(1)", transformOrigin: "bottom", offset: 0.55 },
            { transform: "scaleY(0)", transformOrigin: "bottom" },
          ],
          { duration: 800, delay: i * 40, easing: "ease-in-out" },
        );
      });
      later(stage, () => show(stage, el.dataset.go), 470);
    },
    249(stage, p, el) {
      if (busy(stage, 800)) return;
      const to = el.dataset.go;
      const current = el.closest(".ck-page");
      if (reduced()) return show(stage, to);
      const screen = $(stage, ".ck-screen").getBoundingClientRect();
      if (to === "b") {
        const tile = el.getBoundingClientRect();
        stage._ckOrigin = `${tile.left - screen.left + tile.width / 2}px ${tile.top - screen.top + tile.height / 2}px`;
      }
      const origin = stage._ckOrigin || "50% 50%";
      if (to === "b") {
        current.animate(
          [{ transform: "scale(1)", opacity: 1, transformOrigin: origin }, { transform: "scale(4)", opacity: 0, transformOrigin: origin }],
          { duration: 420, easing: "ease-in", fill: "forwards" },
        );
        later(stage, () => {
          current.getAnimations().forEach((a) => a.cancel());
          show(stage, "b");
          pages(stage).b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
        }, 400);
      } else {
        show(stage, "a");
        pages(stage).a.animate(
          [{ transform: "scale(4)", opacity: 0, transformOrigin: origin }, { transform: "scale(1)", opacity: 1, transformOrigin: origin }],
          { duration: 480, easing: "cubic-bezier(.16,1,.3,1)" },
        );
      }
    },
    250(stage, p, el) {
      if (busy(stage, 560)) return;
      const to = el.dataset.go;
      const from = to === "b" ? "a" : "b";
      const list = pages(stage);
      if (reduced()) return show(stage, to);
      const dir = to === "b" ? -1 : 1;
      list[to].hidden = false;
      const options = { duration: 520, easing: "cubic-bezier(.65,0,.35,1)" };
      list[from].animate([{ transform: "translateX(0)" }, { transform: `translateX(${dir * 100}%)` }], options);
      list[to].animate([{ transform: `translateX(${-dir * 100}%)` }, { transform: "translateX(0)" }], options);
      later(stage, () => show(stage, to), 520);
    },
  };

  // Samples whose autoplay should undo themselves at the end of each cycle.
  const stateful = (stage) => {
    const n = Number(stage.dataset.click);
    if (n >= 241) return stage.dataset.page === "b";
    if (n === 230) return Number(stage.dataset.rate || 0) > 0;
    if (n === 210) return $(stage, ".ck-morph").classList.contains("is-done");
    return $$(stage, "[data-ck]").some(pressed);
  };
  function defaultTarget(stage, active) {
    const n = Number(stage.dataset.click);
    const visible = $$(stage, "[data-ck]").filter((el) => !el.closest("[hidden]"));
    if (n === 230) return active ? visible[3] : null;
    if (n === 220) return visible[active ? 5 + Math.floor(Math.random() * 6) : 0];
    if (n === 238) return visible[0];
    if (n >= 241 && n !== 250 && visible.length > 1 && active) return visible[1];
    return visible[0];
  }
  function trigger(stage, el, point) {
    const run = fx[stage.dataset.click];
    if (!run) return;
    run(stage, point || (el ? center(stage, el) : { x: 0, y: 0 }), el);
  }

  window.clickMotion = {
    play(stage, active) {
      if (!stage.hasAttribute("data-click")) return;
      const n = Number(stage.dataset.click);
      if (!active) {
        // 218 keeps the marks visible; the rest return to their first state.
        if ([204, 229, 218].includes(n) || !stateful(stage)) return;
        if (n === 230) return trigger(stage, null);
        if (n === 210) return trigger(stage, $(stage, ".ck-morph"));
        return trigger(stage, defaultTarget(stage, false));
      }
      if (stateful(stage) && n !== 216 && n !== 228) return;
      const el = defaultTarget(stage, true);
      if ([211, 218].includes(n)) {
        const pad = center(stage, el);
        const rect = el.getBoundingClientRect();
        const count = n === 218 ? 3 : 1;
        for (let i = 0; i < count; i++) {
          later(stage, () =>
            trigger(stage, el, {
              x: pad.x + (Math.random() - 0.5) * rect.width * 0.7,
              y: pad.y + (Math.random() - 0.5) * rect.height * 0.6,
            }), i * 260);
        }
        return;
      }
      trigger(stage, el);
    },
    // Replay button: return a toggled sample to its first state, then play again.
    replay(stage) {
      if (!stage.hasAttribute("data-click")) return;
      clear(stage);
      stage._ckBusy = 0;
      if (!stateful(stage)) return this.play(stage, true);
      this.play(stage, false);
      later(stage, () => {
        stage._ckBusy = 0;
        this.play(stage, true);
      }, 800);
    },
    stop: clear,
  };

  document.querySelectorAll(".click-demo").forEach((stage) => {
    if (Number(stage.dataset.click) >= 241) show(stage, "a");
    stage.addEventListener("click", (event) => {
      const el = event.target.closest("[data-ck]");
      if (!el || !stage.contains(el)) return;
      const box = stage.getBoundingClientRect();
      // Keyboard activation reports no pointer position; use the control centre.
      const point = event.detail
        ? { x: event.clientX - box.left, y: event.clientY - box.top }
        : center(stage, el);
      trigger(stage, el, point);
      // Move focus with the page so keyboard users are not left on a hidden control.
      if (el.dataset.go && !event.detail) {
        later(stage, () => {
          pages(stage)[el.dataset.go]?.querySelector("[data-ck]")?.focus({ preventScroll: true });
        }, 520);
      }
    });
  });
})();
