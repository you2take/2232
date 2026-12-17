import * as THREE from 'three';

export const BEAM_COLOR = new THREE.Color('#d46bff');

const BEAM_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const BEAM_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uLife;
uniform float uTime;
uniform float uSeed;
uniform float uTaper;
varying vec2 vUv;
void main() {
  float v = (vUv.y - 0.5) * 2.0;
  float u = vUv.x;
  float core = exp(-v * v * 70.0);
  float glow = exp(-v * v * 5.0);
  float ripple = 0.72 + 0.28 * sin(u * 90.0 - uTime * 120.0 + uSeed) * sin(u * 21.0 + uTime * 47.0 + uSeed * 2.0);
  float ends = smoothstep(0.0, 0.03, u) * mix(1.0, smoothstep(1.0, 0.82, u), uTaper);
  float a = (core * 1.4 + glow * 0.6 * ripple) * uLife * ends;
  vec3 col = mix(uColor, vec3(1.0), clamp(core * 1.3, 0.0, 1.0)) * (1.0 + core * 3.0);
  gl_FragColor = vec4(col, a);
}
`;

function radialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.18)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

class Beam {
  constructor(scene) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: BEAM_COLOR.clone() },
        uLife: { value: 0 },
        uTime: { value: 0 },
        uSeed: { value: Math.random() * 10 },
        uTaper: { value: 0 },
      },
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), this.mat);
    this.mesh.geometry.translate(0.5, 0, 0);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.life = 0;
    this.dur = 0.3;
    this.width = 0.05;
    this.grow = 0;
  }

  start(a, b, { dur = 0.3, width = 0.05, color = BEAM_COLOR, taper = 0, grow = 0 } = {}) {
    this.a.copy(a);
    this.b.copy(b);
    this.dur = dur;
    this.width = width;
    this.life = 1;
    this.age = 0;
    this.grow = grow;
    this.mat.uniforms.uColor.value.copy(color);
    this.mat.uniforms.uTaper.value = taper;
    this.mat.uniforms.uSeed.value = Math.random() * 10;
    this.mesh.visible = true;
  }

  update(dt, t, camera) {
    if (!this.mesh.visible) return;
    this.age += dt;
    this.life = Math.max(0, 1 - this.age / this.dur);
    if (this.life <= 0) {
      this.mesh.visible = false;
      return;
    }
    const k = this.life;
    const burst = this.age < 0.05 ? 1.8 : 1;
    const w = this.width * (0.35 + 0.65 * k) * burst * (1 + this.grow * (1 - k));
    const d = new THREE.Vector3().subVectors(this.b, this.a);
    const len = d.length();
    const dn = d.clone().divideScalar(len);
    const mid = new THREE.Vector3().addVectors(this.a, this.b).multiplyScalar(0.5);
    const view = new THREE.Vector3().subVectors(camera.position, mid).normalize();
    const side = new THREE.Vector3().crossVectors(dn, view).normalize();
    const nrm = new THREE.Vector3().crossVectors(side, dn);
    this.mesh.matrix.makeBasis(dn.multiplyScalar(len), side.multiplyScalar(w), nrm);
    this.mesh.matrix.setPosition(this.a);
    this.mat.uniforms.uLife.value = Math.pow(k, 0.7);
    this.mat.uniforms.uTime.value = t;
  }
}

class Sparks {
  constructor(scene, max = 600) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.dur = new Float32Array(max);
    this.size = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: BEAM_COLOR.clone() }, uScale: { value: 300 } },
      vertexShader: /* glsl */ `
        attribute float aLife;
        attribute float aSize;
        varying float vLife;
        uniform float uScale;
        void main() {
          vLife = aLife;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale * (0.4 + 0.6 * aLife) / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vLife;
        void main() {
          if (vLife <= 0.0) discard;
          vec2 c = gl_PointCoord - 0.5;
          float d = dot(c, c) * 4.0;
          float a = exp(-d * 5.0) * vLife;
          vec3 col = mix(uColor, vec3(1.0, 0.95, 0.9), vLife * vLife) * (1.0 + vLife * 2.5);
          gl_FragColor = vec4(col, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 11;
    scene.add(this.points);
    this.cursor = 0;
  }

  burst(at, normal, count, speed = 3, spread = 1) {
    const n = normal.clone().normalize();
    for (let i = 0; i < count; i++) {
      const j = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const r = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
      if (r.dot(n) < 0) r.reflect(n);
      r.lerp(n, 1 - spread).normalize();
      const s = speed * (0.3 + Math.random());
      this.pos[j * 3] = at.x;
      this.pos[j * 3 + 1] = at.y;
      this.pos[j * 3 + 2] = at.z;
      this.vel[j * 3] = r.x * s;
      this.vel[j * 3 + 1] = r.y * s;
      this.vel[j * 3 + 2] = r.z * s;
      this.dur[j] = 0.35 + Math.random() * 0.75;
      this.life[j] = 1;
      this.size[j] = 0.03 + Math.random() * 0.05;
    }
  }

  update(dt) {
    const drag = Math.exp(-dt * 2.2);
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] = Math.max(0, this.life[i] - dt / this.dur[i]);
      this.vel[i * 3] *= drag;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * drag - 3.2 * dt;
      this.vel[i * 3 + 2] *= drag;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aLife.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }
}

export class Lasers {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.beams = Array.from({ length: 10 }, () => new Beam(scene));
    this.sparks = new Sparks(scene);
    const tex = radialTexture();
    this.tex = tex;

    this.flashes = Array.from({ length: 6 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, color: BEAM_COLOR, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      }));
      s.visible = false;
      s.renderOrder = 12;
      scene.add(s);
      return { s, age: 0, dur: 0.4, size: 1 };
    });

    this.light = new THREE.PointLight(BEAM_COLOR, 0, 7, 2);
    scene.add(this.light);
    this.lightLevel = 0;

    // 画面の下の両端が、こちらの両目
    this.muzzles = [-1, 1].map(() => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, color: BEAM_COLOR, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0,
      }));
      s.renderOrder = 13;
      camera.add(s);
      return s;
    });
    this.chargeLevel = 0;
    this.t = 0;
  }

  muzzleLocal(side) {
    const d = 1.6;
    const hy = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * d;
    const hx = hy * this.camera.aspect;
    return new THREE.Vector3(side * hx * 0.82, -hy * 1.08, -d);
  }

  layoutMuzzles() {
    this.muzzles.forEach((s, i) => s.position.copy(this.muzzleLocal(i ? 1 : -1)));
  }

  beam(a, b, opts) {
    const free = this.beams.find((x) => !x.mesh.visible) || this.beams[0];
    free.start(a, b, opts);
    return free;
  }

  flash(at, size, dur = 0.4, color = BEAM_COLOR) {
    const f = this.flashes.find((x) => !x.s.visible) || this.flashes[0];
    f.s.position.copy(at);
    f.s.material.color.copy(color);
    f.s.visible = true;
    f.age = 0;
    f.dur = dur;
    f.size = size;
  }

  setCharge(v) {
    this.chargeLevel = v;
  }

  // 照準の先へ撃つ。res は Eye.hitTest の結果
  fire(res) {
    this.camera.updateMatrixWorld(true);
    const end = res.point.clone();
    for (const side of [-1, 1]) {
      const a = this.camera.localToWorld(this.muzzleLocal(side));
      this.beam(a, end, { dur: 0.32, width: 0.07, taper: res.kind === 'miss' ? 1 : 0 });
    }
    const n = res.normal || new THREE.Vector3().subVectors(this.camera.position, end).normalize();
    if (res.kind === 'iris') {
      const bull = res.points >= 50;
      this.flash(end, bull ? 0.9 : 0.65, 0.35);
      this.flash(end, 0.35, 0.25, new THREE.Color('#ffffff'));
      this.sparks.burst(end, n, bull ? 160 : 90, bull ? 3.6 : 2.6, 0.9);
      this.lightLevel = bull ? 22 : 14;
    } else if (res.kind === 'sclera') {
      this.flash(end, 0.7, 0.35);
      this.sparks.burst(end, n, 60, 2.2, 0.9);
      this.lightLevel = 12;
    } else if (res.kind === 'lid') {
      // 弾かれて、あさっての方向へ
      this.flash(end, 0.6, 0.3, new THREE.Color('#ffffff'));
      const away = n.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.6 + Math.random(), 0)).normalize();
      this.beam(end, end.clone().addScaledVector(away, 6), { dur: 0.25, width: 0.05, taper: 1 });
      this.sparks.burst(end, n, 70, 3.2, 1);
      this.lightLevel = 18;
    } else {
      this.lightLevel = 4;
    }
    this.light.position.copy(end).addScaledVector(n, 0.4);
  }

  // 目からの撃ち返し
  counter(from) {
    const to = this.camera.position.clone().add(new THREE.Vector3(0, -0.05, 0));
    this.beam(from, to, { dur: 1.6, width: 0.5, grow: 4, color: BEAM_COLOR });
    this.beam(from, to, { dur: 1.2, width: 0.18, grow: 2, color: new THREE.Color('#ffffff') });
    this.flash(from, 2.6, 1.0);
    this.sparks.burst(from, new THREE.Vector3(0, 0, 1), 260, 4.5, 0.8);
    this.lightLevel = 120;
    this.light.position.copy(from).add(new THREE.Vector3(0, 0, 0.6));
  }

  update(dt) {
    this.t += dt;
    for (const b of this.beams) b.update(dt, this.t, this.camera);
    this.sparks.update(dt);
    for (const f of this.flashes) {
      if (!f.s.visible) continue;
      f.age += dt;
      const k = 1 - f.age / f.dur;
      if (k <= 0) { f.s.visible = false; continue; }
      const s = f.size * (0.6 + 0.4 * (1 - k));
      f.s.scale.set(s, s, 1);
      f.s.material.opacity = k * k;
    }
    this.lightLevel *= Math.exp(-dt * 9);
    this.light.intensity = this.lightLevel;
    const c = this.chargeLevel;
    this.muzzles.forEach((s, i) => {
      const flick = 0.85 + 0.15 * Math.sin(this.t * 40 + i * 2);
      s.material.opacity = Math.min(1, c * 1.1) * flick;
      const sz = 0.18 + c * 0.55;
      s.scale.set(sz, sz, 1);
    });
  }
}
