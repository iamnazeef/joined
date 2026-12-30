import * as THREE from 'three';

const ease = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * u * (u * (u * 6 - 15) + 10); };
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const RISE = 1.7, SETTLE = 1.7;

/**
 * One unbroken crane shot. It starts from wherever the visitor's camera is, rises behind
 * them until the whole skyline is in view, drifts forward, and settles back.
 * There is never a cut: every frame is a blend between their view and the high one.
 */
export class Cinematic {
  private at = 0; private length = 0; private settle = SETTLE; private from = 1; private drift = 0; private state: 'off' | 'up' | 'down' = 'off';
  private spot = new THREE.Vector3(); private high = new THREE.Vector3();

  /** True while the high view is in charge, before it starts to settle. */
  get flying() { return this.state === 'up'; }

  /** The visitor's own view is fully hidden, so it can be turned without anyone seeing. */
  aloft(now: number) { return this.state === 'up' && now - this.at > RISE; }

  start(now: number, seconds: number, me: { x: number; z: number }) {
    this.state = 'up'; this.at = now; this.length = seconds;
    this.spot.set(me.x * 0.55, 15, Math.max(24, Math.min(50, me.z + 15)));
  }
  /** Give the camera back now, from wherever the move has got to. */
  release(now: number, seconds = SETTLE) { if (this.state !== 'up') return; this.from = ease((now - this.at) / RISE); this.state = 'down'; this.at = now; this.settle = seconds; }

  /** Blends the shot into a camera that has already been placed at the visitor's own view. */
  apply(camera: THREE.PerspectiveCamera, now: number, yaw: number, pitch: number, fov: number) {
    if (this.state === 'up' && now - this.at >= this.length) this.release(now);
    let w = 0;
    if (this.state === 'up') w = ease((now - this.at) / RISE);
    else if (this.state === 'down') { w = this.from * (1 - ease((now - this.at) / this.settle)); if (now - this.at >= this.settle) this.state = 'off'; }
    const wide = fov + (camera.aspect < 0.75 ? 10 : 4) * w;
    if (Math.abs(camera.fov - wide) > 0.001) { camera.fov = wide; camera.updateProjectionMatrix(); }
    if (!w) return;
    this.high.copy(this.spot); if (this.state === 'up') this.drift = (now - this.at) * 1.3;
    this.high.z -= this.drift;
    const aim = Math.atan2(this.high.x - 4, this.high.z + 150);
    camera.position.lerp(this.high, w);
    camera.rotation.set(pitch + (0.16 - pitch) * w, yaw + turn(aim - yaw) * w, 0, 'YXZ');
  }
}
