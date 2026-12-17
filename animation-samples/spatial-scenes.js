import * as T from "./vendor/three.module.min.js";

const TAU = Math.PI * 2;
const BLUE = 0xe81e62,
  PALE = 0xf59ab9,
  INK = 0xd4d4d8,
  WHITE = 0x2a2a2e;
const palette = [BLUE, PALE, INK, WHITE];
const wave = (t, offset = 0) => (Math.sin(t + offset) + 1) / 2;
const fract = (n) => n - Math.floor(n);
const rand = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

// Every scene owns its geometry and materials. Nothing survives scene disposal.
export function createSpatialScene(spec) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x111111);
  scene.add(new T.HemisphereLight(0xffffff, 0x3a3a40, 2.8));
  const key = new T.DirectionalLight(0xffffff, 3.2);
  key.position.set(3, 5, 5);
  scene.add(key);
  const fill = new T.DirectionalLight(0x4ade80, 1.7);
  fill.position.set(-4, 1, -3);
  scene.add(fill);
  const root = new T.Group(),
    content = new T.Group();
  root.add(content);
  scene.add(root);
  const updates = [];
  const material = (color = BLUE, extra = {}) =>
    new T.MeshStandardMaterial({
      color,
      roughness: 0.32,
      metalness: 0.12,
      ...extra,
    });
  function mesh(geometry, color = BLUE, parent = content, extra) {
    const m = new T.Mesh(geometry, material(color, extra));
    parent.add(m);
    return m;
  }
  const box = (x = 1, y = 1, z = 1, c = BLUE, p = content) =>
    mesh(new T.BoxGeometry(x, y, z), c, p);
  const sphere = (r = 0.5, c = BLUE, p = content) =>
    mesh(new T.SphereGeometry(r, 24, 16), c, p);
  const cylinder = (rt = 0.5, rb = 0.5, h = 1, c = BLUE, p = content, n = 32) =>
    mesh(new T.CylinderGeometry(rt, rb, h, n), c, p);
  const torus = (r = 0.8, t = 0.08, c = BLUE, p = content) =>
    mesh(new T.TorusGeometry(r, t, 10, 64), c, p);
  const group = (p = content) => {
    const g = new T.Group();
    p.add(g);
    return g;
  };
  const spin = (m = content, speed = 0.4) =>
    updates.push((t) => {
      m.rotation.y = t * speed;
    });
  function tube(points, r = 0.045, c = BLUE, p = content, closed = false) {
    const curve = new T.CatmullRomCurve3(points, closed);
    return mesh(
      new T.TubeGeometry(curve, Math.max(40, points.length * 3), r, 6, closed),
      c,
      p,
    );
  }
  function polyline(points, c = PALE, p = content, closed = false) {
    const pts = closed ? [...points, points[0]] : points;
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({ color: c }),
    );
    p.add(line);
    return line;
  }
  const v = (x, y, z) => new T.Vector3(x, y, z);
  function ringOrbit(r = 1, c = PALE, p = content) {
    return polyline(
      Array.from({ length: 80 }, (_, i) =>
        v(Math.cos((i / 80) * TAU) * r, 0, Math.sin((i / 80) * TAU) * r),
      ),
      c,
      p,
      true,
    );
  }
  function wire(geometry, c = BLUE, p = content) {
    const m = new T.LineSegments(
      new T.EdgesGeometry(geometry),
      new T.LineBasicMaterial({ color: c }),
    );
    geometry.dispose();
    p.add(m);
    return m;
  }
  function chair() {
    const g = group();
    box(1.2, 0.16, 1, BLUE, g);
    box(1.2, 1, 0.12, PALE, g).position.set(0, 0.5, -0.44);
    for (const x of [-0.48, 0.48])
      for (const z of [-0.35, 0.35])
        box(0.1, 1, 0.1, INK, g).position.set(x, -0.55, z);
    return g;
  }
  function gear(r, c) {
    const g = group();
    cylinder(r, r, 0.2, c, g).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const tooth = box(0.22, 0.3, 0.2, c, g);
      tooth.position.set(Math.cos(a) * (r + 0.08), Math.sin(a) * (r + 0.08), 0);
      tooth.rotation.z = a - Math.PI / 2;
    }
    return g;
  }
  function spherePoints(count, r = 1) {
    return Array.from({ length: count }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / count,
        a = i * 2.399963;
      return v(
        Math.cos(a) * Math.sqrt(1 - y * y) * r,
        y * r,
        Math.sin(a) * Math.sqrt(1 - y * y) * r,
      );
    });
  }

  if (spec.family === "solid") {
    let m;
    switch (spec.recipe) {
      case "cube":
        m = box(1.35, 1.35, 1.35);
        updates.push((t) => m.rotation.set(t * 0.25, t * 0.5, 0.1));
        break;
      case "sphere":
        m = sphere(0.9);
        torus(0.91, 0.018, WHITE, m).rotation.x = Math.PI / 2;
        updates.push((t) => {
          m.position.y = Math.sin(t) * 0.25;
          m.rotation.y = t * 0.5;
        });
        break;
      case "torus":
        m = torus(0.85, 0.22);
        updates.push((t) =>
          m.rotation.set(Math.sin(t * 0.7) * 0.8, t * 0.35, 0),
        );
        break;
      case "knot":
        m = mesh(new T.TorusKnotGeometry(0.65, 0.2, 100, 12));
        updates.push((t) => m.rotation.set(t * 0.25, t * 0.35, 0));
        break;
      case "octa":
        m = mesh(new T.OctahedronGeometry(1));
        spin(m, 0.7);
        break;
      case "icosa":
        m = mesh(new T.IcosahedronGeometry(1));
        updates.push((t) =>
          m.rotation.set(Math.sin(t * 0.6) * 0.5, t * 0.35, Math.sin(t) * 0.2),
        );
        break;
      case "dodeca":
        m = mesh(new T.DodecahedronGeometry(0.95));
        updates.push((t) => m.rotation.set(Math.sin(t) * 0.3, t * 0.22, 0.1));
        break;
      case "tetra":
        m = mesh(new T.TetrahedronGeometry(0.8));
        updates.push((t) => {
          m.position.set(
            Math.cos(t) * 0.35,
            Math.sin(t) * 0.2,
            Math.sin(t) * 0.35,
          );
          m.rotation.y = t;
        });
        break;
      case "cylinder":
        m = cylinder(0.5, 0.5, 1.6);
        m.rotation.z = Math.PI / 2;
        updates.push((t) => (m.rotation.x = t * 0.8));
        break;
      case "cone":
        m = cylinder(0, 0.8, 1.8);
        updates.push((t) =>
          m.rotation.set(Math.sin(t) * 0.25, 0, Math.cos(t) * 0.25),
        );
        break;
      case "capsule":
        m = mesh(new T.CapsuleGeometry(0.42, 1, 6, 16));
        updates.push((t) =>
          m.scale.set(
            1 - 0.12 * wave(t),
            0.8 + 0.4 * wave(t),
            1 - 0.12 * wave(t),
          ),
        );
        break;
      case "ring":
        m = mesh(new T.RingGeometry(0.5, 1, 64), BLUE, content, {
          side: T.DoubleSide,
        });
        updates.push((t) => m.rotation.set(Math.sin(t) * 0.9, t * 0.3, 0));
        break;
      case "wireSphere":
        m = mesh(new T.SphereGeometry(1, 20, 12), BLUE, content, {
          wireframe: true,
        });
        spin(m);
        break;
      case "wireBoxes":
        for (let i = 0; i < 3; i++) {
          m = wire(
            new T.BoxGeometry(1 + i * 0.45, 1 + i * 0.45, 1 + i * 0.45),
            palette[i],
          );
          const n = i;
          const target = m;
          updates.push((t) =>
            target.rotation.set(t * 0.1, t * (n % 2 ? -0.3 : 0.3), 0.1 * n),
          );
        }
        break;
      case "prism":
        m = cylinder(0.75, 0.75, 1.7, BLUE, content, 6);
        updates.push((t) => m.rotation.set(Math.sin(t) * 0.25, t * 0.5, 0));
        break;
      case "star": {
        const s = new T.Shape();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU + Math.PI / 2,
            r = i % 2 ? 0.45 : 1;
          i
            ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
            : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        s.closePath();
        m = mesh(
          new T.ExtrudeGeometry(s, {
            depth: 0.28,
            bevelEnabled: true,
            bevelSize: 0.04,
            bevelThickness: 0.04,
            bevelSegments: 2,
            steps: 1,
          }),
        );
        updates.push((t) => m.rotation.set(Math.sin(t) * 0.25, t * 0.3, 0));
        break;
      }
      case "heart": {
        const s = new T.Shape();
        s.moveTo(0, -0.8);
        s.bezierCurveTo(-1.7, 0.25, -0.7, 1.5, 0, 0.65);
        s.bezierCurveTo(0.7, 1.5, 1.7, 0.25, 0, -0.8);
        m = mesh(
          new T.ExtrudeGeometry(s, {
            depth: 0.25,
            bevelEnabled: true,
            bevelSize: 0.08,
            bevelThickness: 0.08,
            bevelSegments: 3,
            steps: 1,
          }),
        );
        updates.push((t) =>
          m.scale.setScalar(0.9 + 0.1 * Math.sin(t * 3) ** 4),
        );
        break;
      }
      case "helix":
        m = tube(
          Array.from({ length: 100 }, (_, i) => {
            const a = (i / 99) * TAU * 3;
            return v(Math.cos(a) * 0.6, (i / 99 - 0.5) * 2, Math.sin(a) * 0.6);
          }),
          0.09,
        );
        spin(m, 0.5);
        break;
      case "mobius": {
        const pos = [],
          indices = [];
        for (let i = 0; i <= 80; i++)
          for (let j = 0; j < 2; j++) {
            const a = (i / 80) * TAU,
              w = (j - 0.5) * 0.65;
            pos.push(
              (1 + w * Math.cos(a / 2)) * Math.cos(a),
              w * Math.sin(a / 2),
              (1 + w * Math.cos(a / 2)) * Math.sin(a),
            );
          }
        for (let i = 0; i < 80; i++) {
          const n = i * 2;
          indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setIndex(indices);
        g.computeVertexNormals();
        m = mesh(g, BLUE, content, { side: T.DoubleSide });
        spin(m, 0.35);
        break;
      }
      case "morph": {
        const g = new T.SphereGeometry(0.9, 26, 18),
          a = g.attributes.position,
          base = a.array.slice();
        m = mesh(g);
        updates.push((t) => {
          const k = wave(t);
          for (let i = 0; i < a.count; i++) {
            const x = base[i * 3],
              y = base[i * 3 + 1],
              z = base[i * 3 + 2],
              s = 0.9 / Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
            a.setXYZ(
              i,
              x * (1 + (s - 1) * k),
              y * (1 + (s - 1) * k),
              z * (1 + (s - 1) * k),
            );
          }
          a.needsUpdate = true;
          g.computeVertexNormals();
          m.rotation.y = t * 0.25;
        });
        break;
      }
    }
  }

  if (spec.family === "product") {
    switch (spec.recipe) {
      case "bottle":
        cylinder(0.48, 0.48, 1.35);
        cylinder(0.22, 0.48, 0.35).position.y = 0.85;
        cylinder(0.23, 0.23, 0.35, INK).position.y = 1.18;
        cylinder(0.485, 0.485, 0.48, WHITE).position.y = -0.1;
        spin();
        break;
      case "can":
        cylinder(0.6, 0.6, 1.65);
        for (const y of [-0.83, 0.83]) {
          const rim = torus(0.58, 0.035, INK);
          rim.position.y = y;
          rim.rotation.x = Math.PI / 2;
        }
        cylinder(0.61, 0.61, 0.04, WHITE).position.y = 0.84;
        cylinder(0.605, 0.605, 0.5, PALE).position.y = -0.05;
        spin();
        break;
      case "boxLid": {
        box(1.7, 0.9, 1.3);
        const hinge = group();
        hinge.position.set(0, 0.45, -0.65);
        box(1.74, 0.1, 1.34, WHITE, hinge).position.z = 0.67;
        updates.push((t) => (hinge.rotation.x = -wave(t * 0.8) * 1.15));
        break;
      }
      case "laptop": {
        box(2, 0.09, 1.4, INK);
        box(1.7, 0.02, 0.7, PALE).position.set(0, 0.06, -0.1);
        const h = group();
        h.position.z = -0.7;
        box(2, 1.25, 0.07, INK, h).position.y = 0.625;
        box(1.8, 1.05, 0.02, BLUE, h).position.set(0, 0.625, 0.05);
        updates.push((t) => (h.rotation.x = -0.4 - wave(t * 0.7) * 0.8));
        break;
      }
      case "phone":
        box(1, 1.9, 0.12, INK);
        box(0.87, 1.65, 0.02, BLUE).position.z = 0.075;
        sphere(0.045, WHITE).position.set(0, 0.86, 0.08);
        updates.push((t) =>
          content.rotation.set(Math.sin(t * 0.7) * 0.12, Math.sin(t) * 0.65, 0),
        );
        break;
      case "headphones": {
        const pts = Array.from({ length: 35 }, (_, i) => {
          const a = (i / 34) * Math.PI;
          return v(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0);
        });
        tube(pts, 0.11, INK);
        for (const x of [-0.9, 0.9]) {
          const cup = cylinder(0.35, 0.35, 0.3);
          cup.rotation.z = Math.PI / 2;
          cup.position.set(x, -0.1, 0);
        }
        updates.push((t) => {
          content.position.y = Math.sin(t) * 0.15;
          content.rotation.y = Math.sin(t * 0.5) * 0.5;
        });
        break;
      }
      case "camera": {
        box(1.6, 1, 0.7, INK);
        box(0.5, 0.2, 0.3).position.set(-0.4, 0.6, 0);
        const lens = group();
        cylinder(0.4, 0.4, 0.5, BLUE, lens).rotation.x = Math.PI / 2;
        const glass = cylinder(0.32, 0.32, 0.02, INK, lens);
        glass.rotation.x = Math.PI / 2;
        glass.position.z = 0.26;
        lens.position.z = 0.65;
        updates.push((t) => (lens.position.z = 0.6 + wave(t) * 0.25));
        break;
      }
      case "watch": {
        const dial = cylinder(0.8, 0.8, 0.16, WHITE);
        dial.rotation.x = Math.PI / 2;
        torus(0.8, 0.06, INK);
        for (const y of [-1.05, 1.05]) box(0.55, 0.6, 0.1, BLUE).position.y = y;
        const hands = [group(), group()];
        box(0.04, 0.65, 0.05, INK, hands[0]).position.set(0, 0.25, 0.12);
        box(0.07, 0.45, 0.05, BLUE, hands[1]).position.set(0, 0.15, 0.15);
        updates.push((t) => {
          hands[0].rotation.z = -t;
          hands[1].rotation.z = -t / 12;
        });
        break;
      }
      case "speaker": {
        box(1.2, 1.8, 0.6, INK);
        const cone = cylinder(0.42, 0.42, 0.06, BLUE);
        cone.rotation.x = Math.PI / 2;
        cone.position.set(0, -0.25, 0.34);
        sphere(0.18, PALE).position.set(0, 0.55, 0.3);
        updates.push((t) => (cone.position.z = 0.34 + Math.sin(t * 12) * 0.07));
        break;
      }
      case "chair":
        chair();
        spin();
        break;
      case "lamp": {
        cylinder(0.6, 0.6, 0.1, INK).position.y = -0.8;
        cylinder(0.04, 0.04, 1.5, INK);
        const head = group();
        head.position.y = 0.7;
        cylinder(0.22, 0.55, 0.55, BLUE, head);
        updates.push((t) => (head.rotation.z = Math.sin(t) * 0.4));
        break;
      }
      case "mug": {
        cylinder(0.65, 0.55, 1.1, BLUE);
        const top = cylinder(0.58, 0.58, 0.025, INK);
        top.position.y = 0.56;
        const handle = torus(0.4, 0.12, BLUE);
        handle.position.x = 0.65;
        spin();
        break;
      }
      case "jar": {
        cylinder(0.7, 0.7, 0.65, WHITE);
        const lid = cylinder(0.73, 0.73, 0.18, BLUE);
        lid.position.y = 0.45;
        torus(0.73, 0.018, INK, lid).rotation.x = Math.PI / 2;
        updates.push((t) => {
          lid.position.y = 0.45 + wave(t * 0.8) * 0.8;
          lid.rotation.y = t;
        });
        break;
      }
      case "gift": {
        box(1.2, 1, 1.2, PALE);
        box(0.16, 1.02, 1.22, BLUE);
        box(1.22, 1.02, 0.16, BLUE);
        const bows = [];
        for (const x of [-1, 1]) {
          const b = torus(0.27, 0.045, BLUE);
          b.position.set(x * 0.23, 0.68, 0);
          b.scale.y = 0.6;
          bows.push(b);
        }
        updates.push((t) =>
          bows.forEach((b, i) => (b.rotation.y = (i ? 1 : -1) * wave(t) * 0.8)),
        );
        break;
      }
      case "case": {
        const halves = [];
        for (const sign of [-1, 1]) {
          const h = group();
          box(0.9, 1.3, 0.3, sign < 0 ? BLUE : PALE, h).position.x =
            sign * 0.45;
          halves.push(h);
        }
        updates.push((t) => {
          halves[0].rotation.y = -wave(t) * 0.7;
          halves[1].rotation.y = wave(t) * 0.7;
        });
        break;
      }
      case "car": {
        box(2, 0.45, 0.85);
        box(1, 0.5, 0.76, PALE).position.set(-0.1, 0.4, 0);
        const wheels = [];
        for (const x of [-0.65, 0.65])
          for (const z of [-0.48, 0.48]) {
            const w = cylinder(0.28, 0.28, 0.14, INK);
            w.rotation.x = Math.PI / 2;
            w.position.set(x, -0.25, z);
            wheels.push(w);
          }
        updates.push((t) => {
          content.position.x = Math.sin(t) * 0.3;
          wheels.forEach((w) => (w.rotation.y = t * 2));
        });
        break;
      }
      case "drone": {
        sphere(0.35, INK).scale.set(1, 0.4, 1);
        const blades = [];
        for (const x of [-0.65, 0.65])
          for (const z of [-0.65, 0.65]) {
            const arm = box(0.08, 0.08, 1.8, PALE);
            arm.rotation.y = x * z > 0 ? Math.PI / 4 : -Math.PI / 4;
            const b = box(0.75, 0.025, 0.08, BLUE);
            b.position.set(x, 0.1, z);
            blades.push(b);
          }
        updates.push((t) => {
          content.position.y = Math.sin(t) * 0.15;
          blades.forEach((b, i) => (b.rotation.y = t * (i % 2 ? 14 : -14)));
        });
        break;
      }
      case "globe": {
        const axis = group();
        axis.rotation.z = -0.35;
        torus(0.93, 0.025, INK, axis);
        const ball = sphere(0.8, BLUE, axis);
        mesh(new T.SphereGeometry(0.81, 14, 10), WHITE, ball, {
          wireframe: true,
        });
        cylinder(0.05, 0.05, 0.6, INK).position.y = -1;
        cylinder(0.5, 0.5, 0.08, INK).position.y = -1.3;
        spin(ball, 0.4);
        break;
      }
      case "record": {
        box(2, 0.2, 1.7, PALE);
        const disc = cylinder(0.72, 0.72, 0.04, INK);
        disc.position.y = 0.14;
        cylinder(0.2, 0.2, 0.05, BLUE, disc).position.y = 0.03;
        const arm = group();
        arm.position.set(0.8, 0.2, -0.6);
        box(0.04, 0.04, 1, WHITE, arm).position.z = 0.5;
        updates.push((t) => {
          disc.rotation.y = t;
          arm.rotation.y = -0.5 - wave(t * 0.6) * 0.25;
        });
        break;
      }
      case "hourglass": {
        for (const y of [-0.9, 0.9])
          cylinder(0.7, 0.7, 0.1, INK).position.y = y;
        for (const x of [-0.58, 0.58])
          box(0.06, 1.8, 0.06, PALE).position.x = x;
        cylinder(0.6, 0.05, 0.8, PALE).position.y = 0.45;
        cylinder(0.05, 0.6, 0.8, PALE).position.y = -0.45;
        const sand = cylinder(0.42, 0, 0.55, BLUE);
        sand.position.set(0, 0.5, 0.15);
        updates.push((t) => {
          const phase = Math.max(0, Math.min(1, (t % 6) - 3));
          const eased = phase * phase * (3 - 2 * phase);
          content.rotation.z = (Math.floor(t / 6) + eased) * Math.PI;
          sand.scale.y = 0.4 + 0.6 * wave(t);
        });
        break;
      }
    }
  }

  if (spec.family === "structure") {
    const objects = [];
    switch (spec.recipe) {
      case "explode":
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++)
            for (let z = -1; z <= 1; z++) {
              const b = box(0.45, 0.45, 0.45, palette[(x + y + z + 6) % 4]);
              objects.push([b, x, y, z]);
            }
        updates.push((t) =>
          objects.forEach(([b, x, y, z]) =>
            b.position.set(
              x * (0.5 + wave(t) * 0.35),
              y * (0.5 + wave(t) * 0.35),
              z * (0.5 + wave(t) * 0.35),
            ),
          ),
        );
        break;
      case "tower":
        for (let i = 0; i < 8; i++) {
          const b = box(1.3, 0.15, 1.3, palette[i % 4]);
          b.position.y = (i - 3.5) * 0.2;
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach(
            (b, i) => (b.rotation.y = i * 0.2 + Math.sin(t) * i * 0.08),
          ),
        );
        break;
      case "ringHelix":
        for (let i = 0; i < 14; i++) {
          const b = torus(0.5, 0.035, palette[i % 4]);
          b.position.y = (i - 6.5) * 0.12;
          b.rotation.x = Math.PI / 2;
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach((b, i) => {
            b.position.x = Math.sin(i * 0.4 + t) * 0.35;
            b.position.z = Math.cos(i * 0.4 + t) * 0.35;
          }),
        );
        break;
      case "stairs":
        for (let i = 0; i < 10; i++) {
          const b = box(0.24, 0.15, 1, i % 2 ? PALE : BLUE);
          b.position.x = (i - 4.5) * 0.25;
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach(
            (b, i) => (b.position.y = Math.sin(t - i * 0.4) * 0.35),
          ),
        );
        break;
      case "domino":
        for (let i = 0; i < 9; i++) {
          const g = group();
          g.position.x = (i - 4) * 0.25;
          box(0.1, 0.75, 0.4, i % 2 ? PALE : BLUE, g).position.y = 0.375;
          objects.push(g);
        }
        updates.push((t) =>
          objects.forEach(
            (b, i) => (b.rotation.z = -wave(t - i * 0.22) * 1.05),
          ),
        );
        break;
      case "fan": {
        const hub = cylinder(0.18, 0.18, 0.3, INK);
        hub.rotation.x = Math.PI / 2;
        for (let i = 0; i < 8; i++) {
          const g = group();
          g.rotation.z = (i / 8) * TAU;
          box(0.3, 0.85, 0.06, palette[i % 4], g).position.y = 0.6;
        }
        updates.push((t) => (content.rotation.z = t * 0.7));
        break;
      }
      case "gears": {
        const a = gear(0.55, BLUE),
          b = gear(0.55, INK);
        a.position.x = -0.63;
        b.position.x = 0.63;
        updates.push((t) => {
          a.rotation.z = t * 0.5;
          b.rotation.z = -t * 0.5 + Math.PI / 12;
        });
        break;
      }
      case "chain":
        for (let i = 0; i < 7; i++) {
          const r = torus(0.22, 0.06, palette[i % 3]);
          r.position.x = (i - 3) * 0.33;
          r.rotation.y = ((i % 2) * Math.PI) / 2;
          objects.push(r);
        }
        updates.push((t) =>
          objects.forEach(
            (r, i) => (r.position.y = Math.sin(t + i * 0.4) * 0.25),
          ),
        );
        break;
      case "dna":
        for (let i = 0; i < 18; i++) {
          const a = i * 0.5,
            y = (i - 8.5) * 0.12;
          const x = Math.cos(a) * 0.5,
            z = Math.sin(a) * 0.5;
          sphere(0.08, BLUE).position.set(x, y, z);
          sphere(0.08, INK).position.set(-x, y, -z);
          polyline([v(x, y, z), v(-x, y, -z)]);
        }
        spin();
        break;
      case "lattice":
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++)
            for (let z = -1; z <= 1; z++) {
              const b = sphere(0.07);
              b.position.set(x * 0.6, y * 0.6, z * 0.6);
              objects.push([b, x, y, z]);
              if (x < 1)
                polyline([
                  v(x * 0.6, y * 0.6, z * 0.6),
                  v((x + 1) * 0.6, y * 0.6, z * 0.6),
                ]);
              if (y < 1)
                polyline([
                  v(x * 0.6, y * 0.6, z * 0.6),
                  v(x * 0.6, (y + 1) * 0.6, z * 0.6),
                ]);
              if (z < 1)
                polyline([
                  v(x * 0.6, y * 0.6, z * 0.6),
                  v(x * 0.6, y * 0.6, (z + 1) * 0.6),
                ]);
            }
        updates.push((t) =>
          objects.forEach(([b, x, y, z]) =>
            b.scale.setScalar(0.7 + wave(t - Math.hypot(x, y, z)) * 0.8),
          ),
        );
        break;
      case "accordion":
        for (let i = 0; i < 10; i++)
          objects.push(box(0.3, 1, 0.04, palette[i % 3]));
        updates.push((t) =>
          objects.forEach((b, i) => {
            const a = 0.2 + wave(t) * 0.7;
            b.rotation.y = (i % 2 ? 1 : -1) * a;
            b.position.x = (i - 4.5) * 0.3 * Math.cos(a);
          }),
        );
        break;
      case "petals":
        for (let i = 0; i < 10; i++) {
          const g = group();
          g.rotation.y = (i / 10) * TAU;
          const b = sphere(0.5, palette[i % 2]);
          b.scale.set(0.35, 0.12, 1.1);
          b.position.z = 0.65;
          g.add(b);
          objects.push(b);
        }
        sphere(0.2, INK);
        updates.push((t) =>
          objects.forEach((b) => {
            b.position.z = 0.4 + wave(t) * 0.4;
            b.rotation.x = wave(t) * 0.6;
          }),
        );
        break;
      case "beads":
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU;
          const b = sphere(0.12, palette[i % 3]);
          b.position.set(Math.cos(a), 0, Math.sin(a));
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach(
            (b, i) => (b.position.y = Math.sin(t + i * 0.5) * 0.25),
          ),
        );
        break;
      case "frames":
        for (let i = 0; i < 9; i++) {
          const g = group();
          for (const x of [-0.65, 0.65])
            box(0.035, 1.3, 0.035, palette[i % 3], g).position.x = x;
          for (const y of [-0.65, 0.65])
            box(1.3, 0.035, 0.035, palette[i % 3], g).position.y = y;
          g.position.z = (i - 4) * 0.16;
          objects.push(g);
        }
        updates.push((t) =>
          objects.forEach(
            (g, i) => (g.rotation.z = i * 0.08 + Math.sin(t - i * 0.15) * 0.2),
          ),
        );
        break;
      case "columns":
        for (let x = -2; x <= 2; x++)
          for (let z = -2; z <= 2; z++) {
            const b = box(0.2, 1, 0.2, (x + z) % 2 ? BLUE : PALE);
            b.position.set(x * 0.27, 0, z * 0.27);
            objects.push([b, x, z]);
          }
        updates.push((t) =>
          objects.forEach(([b, x, z]) => {
            b.scale.y = 0.25 + wave(t - Math.hypot(x, z) * 0.7);
            b.position.y = b.scale.y * 0.5 - 0.5;
          }),
        );
        break;
      case "cardFan":
        for (let i = 0; i < 8; i++) {
          const g = group();
          box(0.7, 1.1, 0.035, palette[i % 4], g).position.y = 0.5;
          g.position.z = i * 0.045;
          objects.push(g);
        }
        updates.push((t) =>
          objects.forEach(
            (g, i) => (g.rotation.z = (i - 3.5) * wave(t) * 0.16),
          ),
        );
        break;
      case "ribbon":
        for (let i = 0; i < 24; i++)
          objects.push(box(0.14, 0.7, 0.035, palette[Math.floor(i / 6) % 4]));
        updates.push((t) =>
          objects.forEach((b, i) => {
            const a = (i - 11.5) * (0.025 + wave(t) * 0.13);
            b.position.set(Math.sin(a) * 0.9, (Math.cos(a) - 1) * 0.9, 0);
            b.rotation.z = -a;
          }),
        );
        break;
      case "diamondChain":
        for (let i = 0; i < 8; i++) {
          const b = mesh(new T.OctahedronGeometry(0.22), palette[i % 3]);
          b.position.y = (i - 3.5) * 0.35;
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach((b, i) => {
            b.position.x = Math.sin(t + i * 0.4) * 0.25;
            b.rotation.y = t + i;
          }),
        );
        break;
      case "cross":
        box(1.7, 0.3, 0.3);
        box(0.3, 1.7, 0.3, INK);
        box(0.3, 0.3, 1.7, PALE);
        updates.push((t) => content.rotation.set(t * 0.25, t * 0.4, 0));
        break;
      case "layers":
        for (let i = 0; i < 7; i++) {
          const b = box(1.3, 0.05, 1.1, palette[i % 4]);
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach((b, i) => {
            b.position.y = (i - 3) * (0.08 + wave(t) * 0.2);
            b.rotation.y = (i - 3) * 0.06 * wave(t);
          }),
        );
        break;
    }
  }

  if (spec.family === "space") {
    const objects = [];
    switch (spec.recipe) {
      case "moon": {
        sphere(0.65);
        ringOrbit(1.25);
        const moon = sphere(0.18, INK);
        updates.push((t) =>
          moon.position.set(
            Math.cos(t * 0.7) * 1.25,
            0,
            Math.sin(t * 0.7) * 1.25,
          ),
        );
        break;
      }
      case "solar":
        sphere(0.3, INK);
        for (let i = 0; i < 3; i++) {
          const r = 0.65 + i * 0.4;
          ringOrbit(r);
          const s = sphere(0.1 + i * 0.035, palette[i]);
          updates.push((t) =>
            s.position.set(
              Math.cos(t / (i + 1)) * r,
              0,
              Math.sin(t / (i + 1)) * r,
            ),
          );
        }
        break;
      case "saturn": {
        sphere(0.65);
        const r = mesh(new T.RingGeometry(0.9, 1.25, 64), PALE, content, {
          side: T.DoubleSide,
        });
        r.rotation.x = Math.PI / 2 - 0.25;
        updates.push((t) =>
          content.rotation.set(
            0.15,
            Math.sin(t * 0.6) * 0.5,
            Math.sin(t * 0.5) * 0.2,
          ),
        );
        break;
      }
      case "atom":
        sphere(0.18, INK);
        for (let i = 0; i < 3; i++) {
          const g = group();
          g.rotation.set(i * 0.8, 0, (i * Math.PI) / 3);
          const r = torus(1, 0.015, PALE, g),
            s = sphere(0.1, BLUE, g);
          updates.push((t) =>
            s.position.set(
              Math.cos(t * 1.4 + i) * 1,
              Math.sin(t * 1.4 + i) * 1,
              0,
            ),
          );
        }
        break;
      case "armillary":
        for (let i = 0; i < 6; i++) {
          const r = torus(0.9 + i * 0.04, 0.018, palette[i % 3]);
          updates.push((t) =>
            r.rotation.set(i * 0.3 + t * 0.1, i * 0.6 + t * 0.15, i * 0.5),
          );
        }
        sphere(0.15, INK);
        break;
      case "galaxy": {
        const pts = [];
        for (let i = 0; i < 550; i++) {
          const r = Math.sqrt(i / 550) * 1.4,
            a = i * 0.2 + r * 5;
          pts.push(v(Math.cos(a) * r, (rand(i) - 0.5) * 0.12, Math.sin(a) * r));
        }
        const g = new T.BufferGeometry().setFromPoints(pts);
        content.add(
          new T.Points(g, new T.PointsMaterial({ color: BLUE, size: 0.035 })),
        );
        spin(content, 0.15);
        break;
      }
      case "starTunnel":
        for (let i = 0; i < 110; i++) {
          const a = rand(i) * TAU,
            r = 0.6 + rand(i + 200) * 0.8;
          const b = sphere(0.015, BLUE);
          b.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach(
            (b, i) => (b.position.z = fract(rand(i + 100) + t * 0.15) * 4 - 2),
          ),
        );
        break;
      case "orbitPath": {
        const pts = Array.from({ length: 100 }, (_, i) => {
          const a = (i / 100) * TAU;
          return v(Math.cos(a), Math.sin(a * 3) * 0.35, Math.sin(a));
        });
        polyline(pts, PALE, content, true);
        const s = sphere(0.16);
        updates.push((t) =>
          s.position.set(Math.cos(t), Math.sin(t * 3) * 0.35, Math.sin(t)),
        );
        break;
      }
      case "spiralStairs":
        cylinder(0.07, 0.07, 2.2, INK);
        for (let i = 0; i < 20; i++) {
          const g = group();
          g.position.y = (i - 9.5) * 0.1;
          g.rotation.y = i * 0.4;
          box(0.7, 0.045, 0.22, palette[i % 3], g).position.x = 0.35;
        }
        spin();
        break;
      case "island": {
        cylinder(1, 0.4, 0.45, INK, content, 7).position.y = -0.4;
        cylinder(1, 1, 0.05, PALE, content, 7).position.y = -0.15;
        for (let i = 0; i < 3; i++) {
          const g = group();
          g.position.set((i - 1) * 0.5, 0, (i % 2) * 0.35 - 0.15);
          cylinder(0.035, 0.035, 0.5, INK, g);
          cylinder(0, 0.25, 0.65, BLUE, g, 6).position.y = 0.5;
        }
        spin(content, 0.2);
        break;
      }
      case "city":
        for (let x = -2; x <= 2; x++)
          for (let z = -2; z <= 2; z++) {
            const h = 0.3 + rand(x * 13 + z + 80) * 1.2;
            box(0.25, h, 0.25, palette[(x + z + 4) % 4]).position.set(
              x * 0.34,
              h / 2 - 0.7,
              z * 0.34,
            );
          }
        updates.push((t) =>
          key.position.set(Math.cos(t * 0.5) * 4, 3, Math.sin(t * 0.5) * 4),
        );
        break;
      case "terrain": {
        const g = new T.PlaneGeometry(2.4, 2.4, 24, 24);
        g.rotateX(-Math.PI / 2);
        const a = g.attributes.position,
          base = a.array.slice();
        mesh(g, BLUE, content, { side: T.DoubleSide, wireframe: true });
        updates.push((t) => {
          for (let i = 0; i < a.count; i++) {
            a.setY(
              i,
              Math.sin(base[i * 3] * 3 + t) *
                Math.cos(base[i * 3 + 2] * 2 + t * 0.5) *
                0.2,
            );
          }
          a.needsUpdate = true;
        });
        break;
      }
      case "mountains":
        for (let i = 0; i < 7; i++) {
          const h = 0.6 + rand(i) * 1;
          cylinder(0, 0.45, h, palette[i % 3], content, 4).position.set(
            ((i % 4) - 1.5) * 0.5,
            h / 2 - 0.6,
            (Math.floor(i / 4) - 0.5) * 0.6,
          );
        }
        updates.push((t) => (content.rotation.y = Math.sin(t * 0.5) * 0.35));
        break;
      case "portal":
        for (let i = 0; i < 9; i++) {
          const g = group();
          for (const x of [-0.65, 0.65])
            box(0.045, 1.3, 0.045, BLUE, g).position.x = x;
          for (const y of [-0.65, 0.65])
            box(1.3, 0.045, 0.045, BLUE, g).position.y = y;
          objects.push(g);
        }
        updates.push((t) =>
          objects.forEach((g, i) => {
            g.position.z = (fract(i / 9 + t * 0.08) - 0.5) * 3;
            g.rotation.z = Math.sin(t * 0.3) * 0.2;
          }),
        );
        break;
      case "bubbleField":
        for (let i = 0; i < 16; i++) {
          const b = sphere(0.08 + rand(i) * 0.15, palette[i % 3]);
          b.position.set(
            (rand(i + 20) - 0.5) * 2,
            0,
            (rand(i + 40) - 0.5) * 1.5,
          );
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach(
            (b, i) =>
              (b.position.y = Math.sin(t * (0.4 + rand(i) * 0.4) + i) * 0.65),
          ),
        );
        break;
      case "network": {
        const pts = spherePoints(44, 1);
        pts.forEach((p) => sphere(0.035).position.copy(p));
        for (let i = 0; i < pts.length; i++)
          for (let j = i + 1; j < pts.length; j++)
            if (pts[i].distanceTo(pts[j]) < 0.58) polyline([pts[i], pts[j]]);
        spin();
        break;
      }
      case "comet":
        for (let i = 0; i < 28; i++)
          objects.push(sphere(i ? 0.025 : 0.13, i ? PALE : BLUE));
        updates.push((t) =>
          objects.forEach((b, i) => {
            const a = t - i * 0.045;
            b.position.set(
              Math.cos(a),
              Math.sin(a * 0.7) * 0.4,
              Math.sin(a) * 0.65,
            );
            b.scale.setScalar(1 - i / 35);
          }),
        );
        break;
      case "asteroids":
        for (let i = 0; i < 50; i++) {
          const b = mesh(
            new T.IcosahedronGeometry(0.025 + rand(i) * 0.045),
            palette[i % 3],
          );
          objects.push(b);
        }
        updates.push((t) =>
          objects.forEach((b, i) => {
            const a = i * 2.4 + t * 0.25,
              r = 0.85 + rand(i) * 0.3;
            b.position.set(
              Math.cos(a) * r,
              (rand(i + 10) - 0.5) * 0.18,
              Math.sin(a) * r,
            );
            b.rotation.y = t + i;
          }),
        );
        break;
      case "windmill": {
        cylinder(0.6, 0.8, 0.15, PALE).position.y = -0.65;
        box(0.28, 1, 0.28, WHITE).position.y = -0.1;
        const rotor = group();
        rotor.position.set(0, 0.48, 0.2);
        sphere(0.08, INK, rotor);
        for (let i = 0; i < 4; i++) {
          const g = group(rotor);
          g.rotation.z = (i / 4) * TAU;
          box(0.12, 0.65, 0.035, BLUE, g).position.y = 0.36;
        }
        updates.push((t) => (rotor.rotation.z = t * 0.7));
        break;
      }
      case "lighthouse": {
        cylinder(0.22, 0.4, 1.5, WHITE);
        cylinder(0.32, 0.32, 0.3, INK).position.y = 0.85;
        cylinder(0, 0.4, 0.3, BLUE).position.y = 1.12;
        const light = group();
        light.position.y = 0.85;
        const cone = mesh(new T.ConeGeometry(0.3, 1.5, 24), PALE, light, {
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
        });
        cone.rotation.z = Math.PI / 2;
        cone.position.x = 0.75;
        updates.push((t) => (light.rotation.y = t * 0.6));
        break;
      }
    }
  }

  if (spec.family === "particle") {
    const count = spec.recipe === "rain" ? 300 : 650;
    const data = new Float32Array(count * 3),
      base = new Float32Array(count * 3);
    const ball = spherePoints(count, 1);
    for (let i = 0; i < count; i++) {
      base[i * 3] = rand(i * 3) * 2 - 1;
      base[i * 3 + 1] = rand(i * 3 + 1) * 2 - 1;
      base[i * 3 + 2] = rand(i * 3 + 2) * 2 - 1;
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(data, 3));
    const isRain = spec.recipe === "rain";
    const object = isRain
      ? new T.LineSegments(geometry, new T.LineBasicMaterial({ color: BLUE }))
      : new T.Points(
          geometry,
          new T.PointsMaterial({
            color: BLUE,
            size: 0.035,
            sizeAttenuation: true,
          }),
        );
    content.add(object);
    // Lorenz integration is deterministic and calculated once, not per frame.
    const attract = [];
    let lx = 0.1,
      ly = 0,
      lz = 0;
    if (spec.recipe === "attractor") {
      for (let i = 0; i < count + 500; i++) {
        const dx = 10 * (ly - lx),
          dy = lx * (28 - lz) - ly,
          dz = lx * ly - (8 / 3) * lz;
        lx += dx * 0.008;
        ly += dy * 0.008;
        lz += dz * 0.008;
        if (i >= 500) attract.push(v(lx / 18, ly / 24, (lz - 25) / 25));
      }
    }
    function update(t) {
      for (let i = 0; i < count; i++) {
        const u = i / count,
          a = u * TAU,
          seed = rand(i),
          p = ball[i];
        let x = 0,
          y = 0,
          z = 0;
        switch (spec.recipe) {
          case "pointSphere":
            x = p.x;
            y = p.y;
            z = p.z;
            break;
          case "pointCube":
            x = base[i * 3];
            y = base[i * 3 + 1];
            z = base[i * 3 + 2];
            break;
          case "pointTorus": {
            const b = i * 2.4,
              r = 0.8 + 0.25 * Math.cos(b);
            x = r * Math.cos(a);
            y = 0.25 * Math.sin(b);
            z = r * Math.sin(a);
            break;
          }
          case "spherePlane": {
            const k = wave(t * 0.6);
            x = p.x * (1 - k) + (((i % 26) / 25) * 2 - 1) * k;
            y = p.y * (1 - k);
            z = p.z * (1 - k) + ((Math.floor(i / 26) / 24) * 2 - 1) * k;
            break;
          }
          case "sineField":
            x = ((i % 26) / 25) * 2 - 1;
            z = (Math.floor(i / 26) / 24) * 2 - 1;
            y = Math.sin(x * 3 + t) * Math.cos(z * 3 + t * 0.6) * 0.3;
            break;
          case "vortex": {
            const r = fract(seed + t * 0.12);
            x = Math.cos(a * 4 + t * 2) * r;
            y = (r - 0.5) * 1.5;
            z = Math.sin(a * 4 + t * 2) * r;
            break;
          }
          case "fountain": {
            const f = fract(seed + t * 0.22);
            x = Math.cos(a) * f * 0.9;
            y = -0.8 + 3.8 * f * (1 - f);
            z = Math.sin(a) * f * 0.9;
            break;
          }
          case "snow":
            x = base[i * 3] + Math.sin(t + i) * 0.06;
            y = fract(seed - t * 0.1) * 2 - 1;
            z = base[i * 3 + 2];
            break;
          case "rain": {
            const j = Math.floor(i / 2),
              f = fract(rand(j) - t * 0.55);
            x = (rand(j + 500) - 0.5) * 2;
            y = f * 2 - 1 + (i % 2) * 0.08;
            z = (rand(j + 1000) - 0.5) * 2;
            break;
          }
          case "firework": {
            const f = fract(t * 0.22);
            x = p.x * f * 1.6;
            y = p.y * f * 1.6 - f * f * 0.6;
            z = p.z * f * 1.6;
            break;
          }
          case "pulseSphere": {
            const r = 1 + Math.sin(t * 2 + p.y * 6) * 0.12;
            x = p.x * r;
            y = p.y * r;
            z = p.z * r;
            break;
          }
          case "pointDna": {
            const b = u * TAU * 4 + (i % 2) * Math.PI;
            x = Math.cos(b) * 0.6;
            y = u * 2 - 1;
            z = Math.sin(b) * 0.6;
            break;
          }
          case "pointRibbon":
            x = u * 2.4 - 1.2;
            y = Math.sin(u * TAU * 2 + t) * 0.35;
            z = Math.cos(u * TAU * 2 + t) * 0.3 + ((i % 7) - 3) * 0.025;
            break;
          case "attractor":
            x = attract[i].x;
            y = attract[i].y;
            z = attract[i].z;
            break;
          case "assemble": {
            const k = wave(t * 0.7);
            x = base[i * 3] * (1 - k) * 1.5 + p.x * k;
            y = base[i * 3 + 1] * (1 - k) * 1.5 + p.y * k;
            z = base[i * 3 + 2] * (1 - k) * 1.5 + p.z * k;
            break;
          }
          case "scatter": {
            const r = 0.65 + wave(t * 0.8) * (seed * 0.8 + 0.2);
            x = p.x * r;
            y = p.y * r;
            z = p.z * r;
            break;
          }
          case "figureEight": {
            const b = a + t * 0.4;
            x = Math.sin(b);
            y = Math.sin(b * 2) * 0.55;
            z = Math.cos(b * 3) * 0.4;
            break;
          }
          case "audioRing": {
            const r = 0.9 + Math.sin(a * 12 + t * 3) * 0.12;
            x = Math.cos(a) * r;
            y = Math.sin(a * 8 + t * 2) * 0.1;
            z = Math.sin(a) * r;
            break;
          }
          case "pointCone": {
            const r = Math.sqrt(u);
            x = Math.cos(i * 2.4) * r;
            y = 1 - r * 2;
            z = Math.sin(i * 2.4) * r;
            break;
          }
          case "volumeWave": {
            x = (i % 9) / 4 - 1;
            y = Math.floor(i / 81) / 3.5 - 1;
            z = (Math.floor(i / 9) % 9) / 4 - 1;
            const r = Math.hypot(x, y, z);
            y += Math.sin(t * 2 - r * 4) * 0.15;
            break;
          }
        }
        data[i * 3] = x;
        data[i * 3 + 1] = y;
        data[i * 3 + 2] = z;
      }
      geometry.attributes.position.needsUpdate = true;
      if (
        [
          "pointSphere",
          "pointCube",
          "pointTorus",
          "pointDna",
          "attractor",
          "pointCone",
        ].includes(spec.recipe)
      )
        content.rotation.y = t * 0.25;
    }
    update(0);
    updates.push(update);
  }

  // Sample a visible pose before framing; animations are bounded to this viewport.
  updates.forEach((fn) => fn(0.8));
  content.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(content),
    size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3());
  // Translate with a wrapper so content animations can still move around their origin.
  const fit = new T.Group();
  root.remove(content);
  fit.add(content);
  root.add(fit);
  const scale = 2.35 / Math.max(size.x, size.y, size.z, 0.1);
  fit.scale.setScalar(scale);
  fit.position.copy(center).multiplyScalar(-scale);
  const camera = new T.PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.set(3, 2.2, 5.4);
  camera.lookAt(0, 0, 0);
  return {
    scene,
    camera,
    root,
    update(time, rx = 0, ry = 0) {
      updates.forEach((fn) => fn(time));
      root.rotation.set(rx, ry, 0);
    },
    dispose() {
      const geometries = new Set(),
        materials = new Set();
      scene.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        if (o.material)
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) =>
            materials.add(m),
          );
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      scene.clear();
    },
  };
}
