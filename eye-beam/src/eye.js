import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 瞳の色ごとの性格
export const EYE_TYPES = {
  red: {
    level: 1, mult: 1, open: 3.6, lid: 0.22, dil: 1.25, gaze: 'still', gazeSpeed: 1.2, saccade: 0,
    A: '#b3141f', B: '#5c0a12', line: '#ffb08a', pupil: '#140304', swatch: '#b3141f',
  },
  black: {
    level: 2, mult: 2, open: 2.5, lid: 0.04, dil: 0.95, gaze: 'wander', gazeSpeed: 7, saccade: 0.2,
    A: '#1d1714', B: '#33291f', line: '#9a9088', pupil: '#020202', swatch: '#2a221d',
  },
  blue: {
    level: 3, mult: 3, open: 1.7, lid: 0.0, dil: 0.76, gaze: 'avoid', gazeSpeed: 12, saccade: 0.12,
    A: '#2f74dc', B: '#123c86', line: '#c4e6ff', pupil: '#03060d', swatch: '#2f74dc',
  },
  white: {
    level: 4, mult: 5, open: 1.9, lid: 0.0, dil: 0.68, gaze: 'jump', gazeSpeed: 22, saccade: 0.2,
    A: '#efeeea', B: '#e2e0db', line: '#f7f6f2', pupil: '#dcdad5', swatch: '#efeeea',
  },
};
export const EYE_ORDER = ['red', 'black', 'blue', 'white'];

// 中心からの距離（虹彩の半径を1とした値）と点数。瞳孔が縮むと的も縮む
const RINGS = [
  { r: 0.13, pts: 50 },
  { r: 0.3, pts: 30 },
  { r: 0.52, pts: 20 },
  { r: 0.78, pts: 10 },
];

const IRIS_GLSL = /* glsl */ `
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uLine;
uniform vec3 uPupil;
uniform vec3 uHeatColor;
uniform float uR;
uniform float uDil;
uniform float uGlow;
uniform float uHeat;
uniform float uCharge;
uniform vec2 uHitPos;
varying vec3 vIrisPos;

float ih(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float inoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ih(i), ih(i + vec2(1.0, 0.0)), f.x), mix(ih(i + vec2(0.0, 1.0)), ih(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

function irisMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.55, metalness: 0.0, clearcoat: 0.0 });
  const uniforms = {
    uA: { value: new THREE.Color() },
    uB: { value: new THREE.Color() },
    uLine: { value: new THREE.Color() },
    uPupil: { value: new THREE.Color() },
    uHeatColor: { value: new THREE.Color('#d46bff') },
    uR: { value: 0.48 },
    uDil: { value: 1 },
    uGlow: { value: 0 },
    uHeat: { value: 0 },
    uCharge: { value: 0 },
    uHitPos: { value: new THREE.Vector2(9, 9) },
  };
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIrisPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIrisPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + IRIS_GLSL)
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        /* glsl */ `
        vec2 ip = vIrisPos.xy / uR;
        float r = length(ip);
        float ang = atan(ip.y, ip.x);
        float k = uDil;
        float rb = 0.13 * k;
        float r3 = 0.3 * k;
        float r2 = 0.52 * k;
        float r1 = min(0.78 * k, 0.93);
        float sx = (ang / 6.28318 + 0.5) * 20.0;
        float alt = mod(floor(sx + 0.5), 2.0);
        float fib = inoise(vec2(ang * 38.0, r * 6.0)) * 0.6 + inoise(vec2(ang * 95.0, r * 15.0)) * 0.4;
        float swapZone = (r > r3 && r < r2) || (r > r1) ? 1.0 : 0.0;
        vec3 base = mix(mix(uA, uB, alt), mix(uB, uA, alt) * 0.92, swapZone);
        base *= 0.72 + 0.56 * fib;
        base *= 1.0 + 0.3 * (1.0 - smoothstep(0.0, 0.07, abs(r - rb * 1.7)));
        float aa = fwidth(r) * 1.5;
        float wires = 0.0;
        wires = max(wires, 1.0 - smoothstep(0.0, 0.007 + aa, abs(r - r3)));
        wires = max(wires, 1.0 - smoothstep(0.0, 0.007 + aa, abs(r - r2)));
        wires = max(wires, 1.0 - smoothstep(0.0, 0.007 + aa, abs(r - r1)));
        float edgeDist = abs(fract(sx) - 0.5) * 0.31416 * r;
        float radial = (1.0 - smoothstep(0.0, 0.004 + aa, edgeDist)) * step(rb, r) * step(r, r1);
        wires = max(wires, radial * 0.8);
        vec3 col = mix(base, uLine, wires * 0.75);
        col *= mix(1.0, 0.3, smoothstep(0.84, 1.0, r));
        float pupil = 1.0 - smoothstep(rb - 0.014, rb + 0.004, r);
        col = mix(col, uPupil, pupil);
        vec4 diffuseColor = vec4(col, opacity);
        float hd = length(ip - uHitPos);
        vec3 irisGlow = uLine * (wires * uGlow * 1.8 + smoothstep(0.88, 1.0, r) * uGlow * 0.9);
        irisGlow += uHeatColor * uHeat * (exp(-hd * hd / 0.004) * 4.0 + exp(-hd * hd / 0.04) * 0.7);
        irisGlow += uHeatColor * uCharge * (0.25 + 4.0 * pupil + wires * 1.5);
        `
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += irisGlow;');
  };
  return mat;
}

function scleraMaterial(veins) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d9d2cb'),
    roughness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    sheen: 0.3,
    sheenColor: new THREE.Color('#ffd9d2'),
  });
  const uniforms = { uVeins: { value: veins }, uRed: { value: 0 } };
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vEyeUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uVeins;\nuniform float uRed;\nvarying vec2 vEyeUv;')
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        /* glsl */ `
        vec4 diffuseColor = vec4( diffuse, opacity );
        float tt = 1.0 - vEyeUv.y;
        float vein = texture2D(uVeins, vEyeUv).r;
        float amt = clamp(vein * (0.28 + uRed * 1.7), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.035, 0.045), amt);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.55, 0.52), uRed * 0.42 * smoothstep(0.02, 0.3, tt));
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 0.06, tt));
        `
      );
  };
  return mat;
}

export async function loadEye(base = 'assets/') {
  const [gltf, params, veins] = await Promise.all([
    new GLTFLoader().loadAsync(base + 'eye.glb'),
    fetch(base + 'eye_params.json').then((r) => r.json()),
    new THREE.TextureLoader().loadAsync(base + 'sclera_veins.png'),
  ]);
  veins.flipY = false;
  veins.colorSpace = THREE.NoColorSpace;
  veins.anisotropy = 4;
  return new Eye(gltf, params, veins);
}

const D2R = Math.PI / 180;

export class Eye {
  constructor(gltf, P, veins) {
    this.P = P;
    this.group = new THREE.Group();
    this.inner = new THREE.Group();
    this.group.add(this.inner);
    this.inner.add(gltf.scene);

    const get = (n) => gltf.scene.getObjectByName(n);
    this.eyeball = get('Eyeball');
    this.sclera = get('Sclera');
    this.iris = get('Iris');
    this.cornea = get('Cornea');
    this.lids = [get('LidUpper'), get('LidLower')];
    this.lashes = [get('LashesUpper'), get('LashesLower')];

    this.irisMat = irisMaterial();
    this.irisU = this.irisMat.userData.uniforms;
    this.irisU.uR.value = P.irisRadius;
    this.iris.material = this.irisMat;

    this.scleraMat = scleraMaterial(veins);
    this.scleraU = this.scleraMat.userData.uniforms;
    this.sclera.material = this.scleraMat;

    // 角膜は反射だけを足す。濡れた光沢と映り込みが出る
    this.cornea.material = new THREE.MeshPhysicalMaterial({
      color: 0x000000,
      roughness: 0.12,
      metalness: 0,
      ior: 1.376,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.6,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.cornea.renderOrder = 2;

    // まぶたは肌を見せず、眼球を背景の黒で切り抜く
    const occluder = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.lids.forEach((m) => { m.material = occluder; m.castShadow = true; });

    const lashMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#15121b'),
      roughness: 0.5,
      metalness: 0.0,
      clearcoat: 0.0,
      sheen: 1,
      sheenColor: new THREE.Color('#9d8cff'),
      side: THREE.DoubleSide,
    });
    this.lashes.forEach((m) => { m.material = lashMat; m.castShadow = true; });
    this.sclera.receiveShadow = true;
    this.iris.receiveShadow = true;

    this.morphs = [...this.lids, ...this.lashes].map((m) => {
      const dict = m.morphTargetDictionary || {};
      return { mesh: m, idx: dict.Blink ?? 0 };
    });

    // 状態
    this.typeKey = 'black';
    this.type = EYE_TYPES.black;
    this.redness = 0;
    this.dil = 1;
    this.squint = 0;
    this.heat = 0;
    this.glow = 0;
    this.charge = 0;
    this.shake = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.gazeTarget = new THREE.Vector2();
    this.saccadeT = 0;
    this.blinkPhase = 'open';
    this.blinkT = 0;
    this.openFor = 3;
    this.blinkV = 0;
    this.closure = 0;
    this.autoBlink = true;
    this.colorSwap = null; // まばたきで閉じた瞬間に呼ぶ
    this.onBlink = null;
    this.lookOverride = null;
    this.wide = 0;
    this.tempo = 1; // ラスト10秒でまばたきを速める
    this.followSpeed = null; // lookOverride を追う速さ。null なら瞳の色の速さ
    this.setType('black');
  }

  setType(key) {
    this.typeKey = key;
    this.type = EYE_TYPES[key];
    const u = this.irisU;
    u.uA.value.set(this.type.A);
    u.uB.value.set(this.type.B);
    u.uLine.value.set(this.type.line);
    u.uPupil.value.set(this.type.pupil);
  }

  reset() {
    this.redness = 0;
    this.dil = 1;
    this.squint = 0;
    this.heat = 0;
    this.charge = 0;
    this.shake = 0;
    this.wide = 0;
    this.lookOverride = null;
    this.tempo = 1;
    this.blinkPhase = 'open';
    this.blinkT = 0;
    this.openFor = this.type.open;
  }

  blinkNow() {
    if (this.blinkPhase === 'open') {
      this.blinkPhase = 'closing';
      this.blinkT = 0;
    }
  }

  // 目が開いてすぐ
  get justOpened() {
    return this.blinkPhase === 'open' && this.blinkT < 0.5;
  }

  // 瞳孔の縮みと色の倍率をかけた、いまの的の大きさ
  get ringScale() {
    return this.dil * this.type.dil;
  }

  margin(phi, upper, s) {
    const P = this.P;
    const u = phi / P.phiCorner;
    const c = P.tilt * Math.max(-1.3, Math.min(1.3, u));
    let w = 0;
    if (Math.abs(u) < 1) w = Math.pow(1 - u * u, P.wPow) * (1 + (upper ? P.upperSkew : P.lowerSkew) * u);
    const opened = upper ? c + P.upperOpen * w : c - P.lowerOpen * w;
    const closed = c - P.closedDrop * w;
    return opened + (closed - opened) * s;
  }

  update(dt, t, aimNdc) {
    const ty = this.type;

    // まばたき
    if (this.blinkPhase === 'open') {
      this.blinkT += dt;
      this.blinkV = 0;
      if (this.autoBlink && this.blinkT > this.openFor) {
        this.blinkPhase = 'closing';
        this.blinkT = 0;
      }
    } else if (this.blinkPhase === 'closing') {
      this.blinkT += dt;
      this.blinkV = Math.min(1, this.blinkT / 0.085);
      if (this.blinkT >= 0.085) {
        this.blinkPhase = 'closed';
        this.blinkT = 0;
        if (this.onBlink) this.onBlink();
      }
    } else if (this.blinkPhase === 'closed') {
      this.blinkT += dt;
      this.blinkV = 1;
      if (this.blinkT >= 0.07) {
        if (this.colorSwap) this.colorSwap();
        this.blinkPhase = 'opening';
        this.blinkT = 0;
      }
    } else {
      this.blinkT += dt;
      const k = Math.min(1, this.blinkT / 0.14);
      this.blinkV = 1 - k * k * (3 - 2 * k);
      if (this.blinkT >= 0.14) {
        this.blinkPhase = 'open';
        this.blinkT = 0;
        this.openFor = this.type.open * (0.8 + Math.random() * 0.4) * this.tempo;
        if (this.typeKey === 'white') this.glow = 1;
      }
    }

    this.squint = Math.max(0, this.squint - dt * 1.6);
    const baseLid = Math.max(0, ty.lid - this.wide * 0.5);
    this.closure = Math.min(1, Math.max(0, baseLid + this.squint + this.blinkV * (1 - baseLid)));
    for (const m of this.morphs) m.mesh.morphTargetInfluences[m.idx] = this.closure;

    // 視線
    this.saccadeT -= dt;
    if (this.lookOverride) {
      this.gazeTarget.copy(this.lookOverride);
    } else if (ty.gaze === 'still') {
      // ほとんど動かない
      this.gazeTarget.set(Math.sin(t * 0.4) * 0.03, Math.sin(t * 0.31) * 0.02);
    } else if (ty.gaze === 'jump') {
      // 見えにくいうえに、小刻みに跳ぶ
      if (this.saccadeT <= 0) {
        this.saccadeT = 0.38 + Math.random() * 0.3;
        this.gazeTarget.set((Math.random() - 0.5) * ty.saccade * 3, (Math.random() - 0.5) * ty.saccade * 1.8);
      }
    } else if (ty.gaze === 'avoid') {
      if (this.saccadeT <= 0) {
        this.saccadeT = 0.35 + Math.random() * 0.5;
        this.jitter = new THREE.Vector2((Math.random() - 0.5) * ty.saccade * 2, (Math.random() - 0.5) * ty.saccade);
      }
      this.gazeTarget.set(-aimNdc.x * 0.5, -aimNdc.y * 0.34).add(this.jitter || new THREE.Vector2());
    } else if (this.saccadeT <= 0) {
      this.saccadeT = 0.8 + Math.random() * 1.1;
      this.gazeTarget.set((Math.random() - 0.5) * ty.saccade * 3, (Math.random() - 0.5) * ty.saccade * 1.8);
    }
    this.gazeTarget.x = THREE.MathUtils.clamp(this.gazeTarget.x, -0.3, 0.3);
    this.gazeTarget.y = THREE.MathUtils.clamp(this.gazeTarget.y, -0.17, 0.17);
    const speed = this.lookOverride && this.followSpeed ? this.followSpeed : ty.gazeSpeed;
    const gk = 1 - Math.exp(-dt * speed);
    if (!Number.isFinite(this.yaw)) this.yaw = 0;
    if (!Number.isFinite(this.pitch)) this.pitch = 0;
    this.yaw += (this.gazeTarget.x - this.yaw) * gk;
    this.pitch += (this.gazeTarget.y - this.pitch) * gk;
    this.eyeball.rotation.set(-this.pitch, this.yaw, 0);

    // 光を浴びた瞳孔は少しずつ戻る
    this.dil = Math.min(1, this.dil + dt * 0.035);
    this.heat = Math.max(0, this.heat - dt * 0.7);
    this.glow = Math.max(0, this.glow - dt / 0.5);

    const u = this.irisU;
    u.uDil.value = this.ringScale;
    u.uHeat.value = this.heat;
    u.uGlow.value = this.glow;
    u.uCharge.value = this.charge;
    this.scleraU.uRed.value = this.redness;

    // 暗闇に浮かぶゆれと、当たったときのふるえ
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const sh = this.shake * this.shake * 0.05;
    this.inner.position.set(
      Math.sin(t * 0.7) * 0.012 + (Math.random() - 0.5) * sh,
      Math.sin(t * 0.53 + 1.3) * 0.02 + (Math.random() - 0.5) * sh,
      0
    );
    this.inner.rotation.set(Math.sin(t * 0.41) * 0.025, Math.sin(t * 0.33 + 2) * 0.035, Math.sin(t * 0.29) * 0.01);
  }

  // 照準の光線が目のどこに当たるか
  hitTest(rayWorld) {
    const P = this.P;
    this.inner.updateMatrixWorld(true);
    const inv = this.inner.matrixWorld.clone().invert();
    const ray = rayWorld.clone().applyMatrix4(inv);
    ray.direction.normalize();
    const lidR = P.lidRadiusUpper;
    const pLid = ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), lidR), new THREE.Vector3());
    const pEye = ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), P.eyeRadius), new THREE.Vector3());
    const toWorld = (v) => v.clone().applyMatrix4(this.inner.matrixWorld);

    if (!pLid) {
      return { kind: 'miss', point: toWorld(ray.at(14, new THREE.Vector3())) };
    }
    const pt = pEye || pLid;
    const len = pt.length();
    const theta = Math.asin(pt.y / len) / D2R;
    const phi = Math.atan2(pt.x, pt.z) / D2R;
    const s = this.closure;
    const inOpening = pEye && Math.abs(phi) < P.phiCorner && theta < this.margin(phi, true, s) && theta > this.margin(phi, false, s);

    if (!inOpening) {
      const covered = theta < P.upperOuter && theta > P.lowerOuter && Math.abs(phi) < P.phiMax && pt.z > 0;
      if (covered) {
        return { kind: 'lid', point: toWorld(pLid), normal: pLid.clone().normalize().transformDirection(this.inner.matrixWorld) };
      }
      return { kind: 'miss', point: toWorld(ray.at(14, new THREE.Vector3())) };
    }

    // 眼球の回転を戻して、虹彩の上の位置にする
    const q = this.eyeball.quaternion.clone().invert();
    const local = pEye.clone().applyQuaternion(q);
    const alpha = Math.acos(Math.min(1, local.z / P.eyeRadius));
    const limbus = P.limbusDeg * D2R;
    const normal = pEye.clone().normalize().transformDirection(this.inner.matrixWorld);
    if (alpha >= limbus) {
      return { kind: 'sclera', point: toWorld(pEye), normal, points: 0 };
    }
    const ip = new THREE.Vector2(local.x, local.y).divideScalar(P.irisRadius);
    const r = ip.length();
    const k = this.ringScale;
    let points = 5;
    for (const ring of RINGS) {
      const rr = ring.pts === 10 ? Math.min(ring.r * k, 0.93) : ring.r * k;
      if (r < rr) { points = ring.pts; break; }
    }
    return { kind: 'iris', point: toWorld(pEye), normal, points, irisPos: ip };
  }

  react(res) {
    if (res.kind === 'iris') {
      const bull = res.points >= 50;
      this.squint = Math.max(this.squint, bull ? 0.55 : 0.32);
      this.redness = Math.min(1, this.redness + 0.05 + (res.points / 50) * 0.07);
      this.dil = Math.max(0.5, this.dil - ({ 50: 0.13, 30: 0.09, 20: 0.06, 10: 0.04 }[res.points] || 0.02));
      this.heat = 1;
      this.irisU.uHitPos.value.copy(res.irisPos);
      this.shake = bull ? 1 : 0.6;
    } else if (res.kind === 'sclera') {
      this.squint = Math.max(this.squint, 0.2);
      this.redness = Math.min(1, this.redness + 0.035);
      this.shake = 0.45;
    } else if (res.kind === 'lid') {
      this.squint = Math.max(this.squint, 0.5);
      this.shake = 0.7;
    }
  }

  // 撃ち返すときのビームの出どころ
  pupilWorld(target = new THREE.Vector3()) {
    this.eyeball.updateMatrixWorld(true);
    return target.set(0, 0, 1.14).applyMatrix4(this.eyeball.matrixWorld);
  }
}
