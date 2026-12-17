// 照準。PCはマウス、スマホは傾き。押しているあいだは揺れが小さくなり、離すと撃つ

export const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

export class Aim {
  constructor() {
    this.raw = { x: innerWidth / 2, y: innerHeight * 0.45 };
    this.smooth = { ...this.raw };
    this.x = this.raw.x;
    this.y = this.raw.y;
    this.charging = false;
    this.chargeTime = 0;
    this.enabled = false;
    this.onFire = null;
    this.onChargeStart = null;
    this.gyro = false;
    this.gyroBase = null;
    this.gyroSeen = false;
    this.lastOrient = null;

    addEventListener('pointermove', (e) => {
      if (this.gyro && e.pointerType === 'touch') return;
      this.raw.x = e.clientX;
      this.raw.y = e.clientY - (e.pointerType === 'touch' ? 70 : 0);
    });
    addEventListener('pointerdown', (e) => {
      if (!this.enabled || e.button > 0) return;
      // ボタンを押したときは撃たない
      if (e.target.closest && e.target.closest('button')) return;
      if (!this.gyro && e.pointerType === 'touch') {
        this.raw.x = e.clientX;
        this.raw.y = e.clientY - 70;
        this.smooth.x = this.raw.x;
        this.smooth.y = this.raw.y;
      }
      this.charging = true;
      this.chargeTime = 0;
      if (this.onChargeStart) this.onChargeStart();
    });
    const release = () => {
      if (!this.charging) return;
      this.charging = false;
      if (this.enabled && this.onFire) this.onFire(this.chargeTime);
    };
    addEventListener('pointerup', release);
    addEventListener('pointercancel', () => { this.charging = false; });
    addEventListener('blur', () => { this.charging = false; });
  }

  // iOSでは押した瞬間にしか許可を求められない
  async requestGyro() {
    if (!IS_TOUCH || typeof DeviceOrientationEvent === 'undefined') return false;
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') return false;
      }
    } catch {
      return false;
    }
    addEventListener('deviceorientation', (e) => {
      if (e.beta == null || e.gamma == null) return;
      this.lastOrient = { beta: e.beta, gamma: e.gamma };
      if (!this.gyroSeen) {
        this.gyroSeen = true;
        this.gyro = true;
        this.recenter();
      }
      this.applyGyro();
    });
    return true;
  }

  recenter() {
    if (this.lastOrient) this.gyroBase = { ...this.lastOrient };
  }

  applyGyro() {
    if (!this.gyroBase || !this.lastOrient) return;
    let db = this.lastOrient.beta - this.gyroBase.beta;
    let dg = this.lastOrient.gamma - this.gyroBase.gamma;
    const angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    let dx = dg;
    let dy = db;
    if (angle === 90) { dx = db; dy = -dg; }
    else if (angle === -90 || angle === 270) { dx = -db; dy = dg; }
    const k = Math.min(innerWidth, innerHeight) / 32;
    this.raw.x = innerWidth / 2 + dx * k;
    this.raw.y = innerHeight * 0.48 + dy * k;
  }

  center() {
    this.raw.x = this.smooth.x = innerWidth / 2;
    this.raw.y = this.smooth.y = innerHeight * 0.48;
    this.recenter();
  }

  update(dt, t) {
    if (this.charging) this.chargeTime += dt;
    // 追従の速さ：押しているほど落ち着く
    const rate = this.gyro ? (this.charging ? 5 : 14) : (this.charging ? 18 : 30);
    const a = 1 - Math.exp(-dt * rate);
    this.smooth.x += (this.raw.x - this.smooth.x) * a;
    this.smooth.y += (this.raw.y - this.smooth.y) * a;
    // 手ぶれ。ふだんは大きくふらつき、押し続けるとほぼ止まる
    const k = this.charging ? Math.min(1, this.chargeTime / 0.55) : 0;
    const steady = 1 - (1 - 0.06) * (k * k * (3 - 2 * k));
    const base = Math.min(innerWidth, innerHeight) * (this.gyro ? 0.04 : 0.05);
    const amp = Math.max(this.gyro ? 16 : 20, Math.min(base, 44)) * steady;
    const sx = Math.sin(t * 0.9) * 0.45 + Math.sin(t * 2.3 + 1.2) * 0.3 + Math.sin(t * 5.1 + 0.4) * 0.15 + Math.sin(t * 9.7) * 0.1;
    const sy = Math.sin(t * 0.7 + 2.1) * 0.45 + Math.sin(t * 2.9 + 0.7) * 0.3 + Math.sin(t * 5.8 + 2.2) * 0.15 + Math.sin(t * 10.3 + 1) * 0.1;
    this.x = Math.min(innerWidth, Math.max(0, this.smooth.x + sx * amp));
    this.y = Math.min(innerHeight, Math.max(0, this.smooth.y + sy * amp));
  }

  get ndc() {
    return { x: (this.x / innerWidth) * 2 - 1, y: -(this.y / innerHeight) * 2 + 1 };
  }

  get steadiness() {
    return this.charging ? Math.min(1, this.chargeTime / 0.55) : 0;
  }
}
