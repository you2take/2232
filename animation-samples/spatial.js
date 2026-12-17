import * as THREE from "./vendor/three.module.min.js";
import { spatialExamples } from "./spatial-data.js?v=2232-20261218-1";
import { createSpatialScene } from "./spatial-scenes.js?v=2232-20261218-1";

const specs = new Map(spatialExamples.map((s) => [String(s.id), s]));
const stages = [...document.querySelectorAll("[data-spatial]")];
const motion = document.querySelector("#motion-toggle");
const media = matchMedia("(prefers-reduced-motion: reduce)");
const visible = new Set(),
  states = new Map();
let renderer,
  frame = 0,
  lastFrame = 0;
const stopped = () => motion.checked || media.matches;
function fallback(stage, message) {
  stage.dataset.unavailable = "";
  stage.querySelector(".spatial-fallback span").textContent = message;
  stage.querySelector("canvas").tabIndex = -1;
  stage.querySelector(".replay").disabled = true;
}
try {
  // One context for all 100 views, following Three.js' multiple-scenes copy pattern.
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    stages.forEach((s) => {
      delete s.dataset.rendered;
      fallback(s, "3D表示が中断されました。ページを再読み込みしてください。");
    });
    renderer = undefined;
  });
} catch {
  stages.forEach((s) =>
    fallback(s, "この環境では3Dを表示できません。下の説明をご覧ください。"),
  );
}
function stateFor(stage) {
  if (states.has(stage)) return states.get(stage);
  const canvas = stage.querySelector("canvas");
  const state = {
    model: createSpatialScene(specs.get(stage.dataset.spatial)),
    ctx: canvas.getContext("2d"),
    canvas,
    time: 0.8,
    x: 0,
    y: 0,
    last: performance.now(),
    hold: 0,
    dirty: true,
  };
  states.set(stage, state);
  return state;
}
function render(stage, s) {
  const rect = stage.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(devicePixelRatio || 1, 1.5),
    w = Math.min(600, Math.round(rect.width * dpr)),
    h = Math.round((w * rect.height) / rect.width);
  if (s.canvas.width !== w || s.canvas.height !== h) {
    s.canvas.width = w;
    s.canvas.height = h;
  }
  if (renderer.domElement.width !== w || renderer.domElement.height !== h)
    renderer.setSize(w, h, false);
  s.model.camera.aspect = w / h;
  s.model.camera.updateProjectionMatrix();
  s.model.update(s.time, s.x, s.y);
  renderer.render(s.model.scene, s.model.camera);
  s.ctx.globalCompositeOperation = "copy";
  s.ctx.drawImage(renderer.domElement, 0, 0, w, h);
  stage.dataset.rendered = "true";
  s.canvas.tabIndex = 0;
  stage.dataset.frames = String(Number(stage.dataset.frames || 0) + 1);
  s.dirty = false;
}
function tick(now) {
  frame = 0;
  if (!renderer || document.hidden || !visible.size) return;
  const due = now - lastFrame >= 1000 / 30;
  if (due) {
    lastFrame = now - ((now - lastFrame) % (1000 / 30));
    visible.forEach((stage) => {
      try {
        const s = stateFor(stage),
          delta = Math.min((now - s.last) / 1000, 0.08);
        s.last = now;
        const active =
          !stopped() &&
          now > s.hold &&
          document.activeElement !== s.canvas &&
          !s.drag;
        if (active) s.time += delta;
        if (active || s.dirty) render(stage, s);
      } catch (error) {
        console.error("3D sample " + stage.dataset.spatial, error);
        visible.delete(stage);
        fallback(stage, "3Dの読み込みに失敗しました。下の説明をご覧ください。");
      }
    });
  }
  if (
    visible.size &&
    (!stopped() || [...visible].some((el) => states.get(el)?.dirty))
  )
    frame = requestAnimationFrame(tick);
}
function wake() {
  if (renderer && !frame && !document.hidden && visible.size)
    frame = requestAnimationFrame(tick);
}
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        visible.add(entry.target);
        if (states.has(entry.target)) states.get(entry.target).dirty = true;
      } else {
        visible.delete(entry.target);
        const s = states.get(entry.target);
        if (s) {
          s.model.dispose();
          states.delete(entry.target);
        }
      }
    });
    wake();
  },
  { threshold: 0, rootMargin: "0px" },
);
const resize = new ResizeObserver((entries) => {
  entries.forEach((e) => {
    const s = states.get(e.target);
    if (s) s.dirty = true;
  });
  wake();
});
stages.forEach((stage) => {
  if (renderer) {
    observer.observe(stage);
    resize.observe(stage);
  }
  const canvas = stage.querySelector("canvas");
  let start;
  canvas.addEventListener("pointerdown", (e) => {
    if (!renderer) return;
    const s = stateFor(stage);
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, rx: s.x, ry: s.y };
    s.hold = performance.now() + 8000;
    if (e.pointerType === "mouse") {
      s.drag = true;
      canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y,
      s = stateFor(stage);
    if (!s.drag) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        start = undefined;
        return;
      }
      if (Math.abs(dx) < 8) return;
      s.drag = true;
      canvas.setPointerCapture(e.pointerId);
    }
    s.y = start.ry + dx * 0.008;
    s.x = Math.max(-1.2, Math.min(1.2, start.rx + dy * 0.008));
    s.dirty = true;
    wake();
  });
  const release = () => {
    start = undefined;
    const s = states.get(stage);
    if (s) {
      s.drag = false;
      s.hold = performance.now() + 3000;
    }
    wake();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("keydown", (e) => {
    if (
      !renderer ||
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home"].includes(
        e.key,
      )
    )
      return;
    e.preventDefault();
    const s = stateFor(stage);
    if (e.key === "Home") {
      s.x = 0;
      s.y = 0;
      s.time = 0.8;
    }
    if (e.key === "ArrowLeft") s.y -= 0.15;
    if (e.key === "ArrowRight") s.y += 0.15;
    if (e.key === "ArrowUp") s.x = Math.max(-1.2, s.x - 0.15);
    if (e.key === "ArrowDown") s.x = Math.min(1.2, s.x + 0.15);
    s.dirty = true;
    wake();
  });
  canvas.addEventListener("blur", wake);
});
function refresh() {
  visible.forEach((el) => {
    const s = states.get(el);
    if (s) {
      s.last = performance.now();
      s.dirty = true;
    }
  });
  wake();
}
motion.addEventListener("change", refresh);
media.addEventListener("change", refresh);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelAnimationFrame(frame);
    frame = 0;
  } else refresh();
});
window.spatialMotion = {
  restart(stage) {
    if (!renderer || !visible.has(stage)) return;
    const s = stateFor(stage);
    s.time = 0.8;
    s.x = 0;
    s.y = 0;
    s.dirty = true;
    s.hold = 0;
    wake();
  },
  stats() {
    return {
      revision: THREE.REVISION,
      contexts: renderer ? 1 : 0,
      visible: visible.size,
      scenes: states.size,
      stopped: stopped(),
      frameScheduled: !!frame,
      geometries: renderer?.info.memory.geometries || 0,
    };
  },
};
addEventListener("pageshow", refresh);
addEventListener("pagehide", (event) => {
  cancelAnimationFrame(frame);
  frame = 0;
  if (event.persisted) return;
  observer.disconnect();
  resize.disconnect();
  states.forEach((s) => s.model.dispose());
  states.clear();
  renderer?.dispose();
});
