const $$ = (s, r = document) => [...r.querySelectorAll(s)];
$$('a[href="#"]').forEach((a) =>
  a.addEventListener("click", (e) => e.preventDefault()),
);
// split
$$(".split").forEach((el) => {
  const t = el.textContent;
  el.textContent = "";
  [...t].forEach((ch, i) => {
    const s = document.createElement("span");
    s.style.setProperty("--i", i);
    s.textContent = ch === " " ? " " : ch;
    el.appendChild(s);
  });
});
// typewriter
function typeIt(el) {
  if (el.dataset.done) return;
  el.dataset.done = 1;
  const t = el.dataset.text;
  let i = 0;
  el.textContent = "";
  clearInterval(el._typeTimer);
  const iv = (el._typeTimer = setInterval(() => {
    el.textContent = t.slice(0, ++i);
    if (i >= t.length) clearInterval(iv);
  }, 120));
}
// count
function countUp(el) {
  if (el.dataset.done) return;
  el.dataset.done = 1;
  const to = +el.dataset.to,
    st = performance.now();
  cancelAnimationFrame(el._countFrame);
  (function f(n) {
    const p = Math.min((n - st) / 1600, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString();
    if (p < 1) el._countFrame = requestAnimationFrame(f);
  })(st);
}
// scramble
const CH = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
function scramble(el) {
  if (motionStopped()) {
    el.textContent = el.dataset.text;
    return;
  }
  if (el._run) return;
  el._run = 1;
  const t = el.dataset.text;
  let f = 0;
  const iv = setInterval(() => {
    el.textContent = [...t]
      .map((c, i) =>
        c === " "
          ? " "
          : i < f / 3
            ? c
            : CH[Math.floor(Math.random() * CH.length)],
      )
      .join("");
    if (++f > t.length * 3) {
      clearInterval(iv);
      el.textContent = t;
      el._run = 0;
    }
  }, 30);
}
// observer (replays each time)
const targets = $$(".s1,.s2w,.s5,.s6,.s7,.s8,.t1,.t2,.t5,.t7,.t8,.t10");
function checkIn() {
  const vh = innerHeight;
  targets.forEach((el) => {
    if (motionStopped()) {
      el.classList.add("is-in");
      if (el.dataset.text) el.textContent = el.dataset.text;
      if (el.dataset.to)
        el.textContent = Number(el.dataset.to).toLocaleString();
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.top < vh * 0.85 && r.bottom > 0) {
      if (!el.classList.contains("is-in")) {
        el.classList.add("is-in");
        if (el.classList.contains("t1")) typeIt(el);
        if (el.classList.contains("s5")) countUp(el);
        if (el.classList.contains("t7")) scramble(el);
      }
    } else if (r.top > vh) {
      el.classList.remove("is-in");
      delete el.dataset.done;
    }
  });
}
$$(".t7").forEach((el) =>
  el.addEventListener("mouseenter", () => scramble(el)),
);
// scroll: progress, parallax, header, horizontal
const bar = document.querySelector(".progress"),
  head = document.querySelector(".site-head"),
  hs = document.querySelector(".hs"),
  tr = document.querySelector(".hs-track");
let lastY = scrollY,
  tick = false;
function onScroll() {
  const y = scrollY,
    max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  head.classList.toggle("is-hidden", !motionStopped() && y > lastY && y > 120);
  lastY = y;
  $$(".s3 .l").forEach((l) => {
    const r = l.parentElement.getBoundingClientRect();
    const c = r.top + r.height / 2 - innerHeight / 2;
    l.style.transform = `translateY(${c * +l.dataset.sp}px)`;
  });
  if (motionStopped()) {
    checkIn();
    tick = false;
    return;
  }
  const r = hs.getBoundingClientRect(),
    p = Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 1);
  tr.style.transform = `translateX(${-p * (tr.scrollWidth - tr.parentElement.clientWidth)}px)`;
  checkIn();
  tick = false;
}
addEventListener(
  "scroll",
  () => {
    if (!tick) {
      tick = true;
      requestAnimationFrame(onScroll);
    }
  },
  { passive: true },
);
addEventListener("resize", onScroll);
onScroll();
// hover JS (mouse devices)
if (matchMedia("(hover:hover)").matches && !motionStopped()) {
  $$(".b3").forEach((b) => {
    const s = b.querySelector("span");
    b.addEventListener("mousemove", (e) => {
      const r = b.getBoundingClientRect(),
        x = e.clientX - r.left - r.width / 2,
        y = e.clientY - r.top - r.height / 2;
      b.style.transform = `translate(${x * 0.35}px,${y * 0.35}px)`;
      s.style.transform = `translate(${x * 0.15}px,${y * 0.15}px)`;
    });
    b.addEventListener("mouseleave", () => {
      b.style.transform = "";
      s.style.transform = "";
    });
  });
  $$(".h4").forEach((c) => {
    c.addEventListener("mousemove", (e) => {
      const r = c.getBoundingClientRect(),
        x = (e.clientX - r.left) / r.width - 0.5,
        y = (e.clientY - r.top) / r.height - 0.5;
      c.style.transform = `perspective(800px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
    });
    c.addEventListener("mouseleave", () => (c.style.transform = ""));
  });
  $$(".b9").forEach((b) =>
    b.addEventListener("mouseenter", (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--x", e.clientX - r.left + "px");
      b.style.setProperty("--y", e.clientY - r.top + "px");
    }),
  );
  $$(".b9").forEach((b) =>
    b.addEventListener("mouseleave", (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--x", e.clientX - r.left + "px");
      b.style.setProperty("--y", e.clientY - r.top + "px");
    }),
  );
  $$(".h8").forEach((b) =>
    b.addEventListener("mousemove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--mx", e.clientX - r.left + "px");
      b.style.setProperty("--my", e.clientY - r.top + "px");
    }),
  );
  $$(".h10").forEach((box) => {
    const d = box.querySelector(".dot");
    let tx = 0,
      ty = 0,
      cx = 0,
      cy = 0;
    box.addEventListener("mousemove", (e) => {
      const r = box.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
    });
    let cursorFrame;
    function loop() {
      if (motionStopped()) return;
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      d.style.transform = `translate(${cx}px,${cy}px)`;
      cursorFrame = requestAnimationFrame(loop);
    }
    box.addEventListener("mouseenter", () => {
      cancelAnimationFrame(cursorFrame);
      loop();
    });
    box.addEventListener("mouseleave", () => cancelAnimationFrame(cursorFrame));
    const a = box.querySelector("a");
    a.addEventListener("mouseenter", () => d.classList.add("big"));
    a.addEventListener("mouseleave", () => d.classList.remove("big"));
  });
}
// ripple
$$(".b6").forEach((b) =>
  b.addEventListener("click", (e) => {
    const r = b.getBoundingClientRect(),
      s = document.createElement("span");
    s.className = "rip";
    s.style.left = e.clientX - r.left + "px";
    s.style.top = e.clientY - r.top + "px";
    b.appendChild(s);
    s.addEventListener("animationend", () => s.remove());
  }),
);
// UI
$$(".u1").forEach((b) =>
  b.addEventListener("click", () => {
    b.classList.toggle("on");
    b.setAttribute("aria-expanded", b.classList.contains("on"));
  }),
);
$$(".u2 .it button").forEach((b) =>
  b.addEventListener("click", () => {
    b.parentElement.classList.toggle("on");
    b.setAttribute("aria-expanded", b.parentElement.classList.contains("on"));
    b.nextElementSibling.inert = !b.parentElement.classList.contains("on");
  }),
);
$$(".u3").forEach((t) => {
  const ind = t.querySelector(".ind"),
    pn = t.querySelector(".pn");
  const mv = (b) => {
    ind.style.left = b.offsetLeft + "px";
    ind.style.width = b.offsetWidth + "px";
  };
  $$("button", t).forEach((b) =>
    b.addEventListener("click", () => {
      $$("button", t).forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      mv(b);
      pn.textContent = b.dataset.p;
    }),
  );
  mv(t.querySelector("button.on"));
  addEventListener("resize", () => mv(t.querySelector("button.on")));
});
const dlg = document.querySelector("dialog.u4");
document.querySelector(".u4btn").onclick = () => dlg.showModal();
dlg.querySelector("button").onclick = () => dlg.close();
dlg.addEventListener("click", (e) => {
  const r = dlg.getBoundingClientRect();
  if (
    e.target === dlg &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
    dlg.close();
});
const toast = document.querySelector(".toast");
let tt;
document.querySelector(".u6btn").onclick = () => {
  toast.classList.add("on");
  clearTimeout(tt);
  tt = setTimeout(() => toast.classList.remove("on"), 2500);
};
document.querySelector(".u10btn").onclick = () => {
  document.body.classList.add("dr");
  document.querySelector(".drawer").inert = false;
  document.querySelector(".drawer .x").focus();
};
$$(".ov,.drawer .x").forEach(
  (el) =>
    (el.onclick = () => {
      document.body.classList.remove("dr");
      document.querySelector(".drawer").inert = true;
      document.querySelector(".u10btn").focus();
    }),
);
document.documentElement.classList.add("demo-ready");
