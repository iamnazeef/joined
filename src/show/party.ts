import * as THREE from 'three';
import { rng } from '../world/kit';
import { show, showGLSL } from '../world/lights';
import { FLOOR, SPOT, TOP } from '../world/floor';
import { uLevel } from '../world/park';

const PAPER = ['#ff6a3d', '#ffc56b', '#3fe0cf', '#ff70a8', '#fff1dc', '#5aa2ff'];

/** The dance floor's own sky: a mirror ball, moving beams, and a net of balloons waiting for midnight. */
export class DanceFloor {
  readonly group = new THREE.Group(); private ball: THREE.Mesh; private beams: THREE.InstancedMesh; private balloons: THREE.InstancedMesh; private bits: { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; w: number; go: number; home: [number, number, number] }[] = []; private o = new THREE.Object3D(); private falling = false; private c = new THREE.Color();
  constructor(count: number) {
    const mat = (vertex: string, fragment: string, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms: { ...show, uLevel }, vertexShader: vertex, fragmentShader: `${showGLSL} uniform float uLevel; ${fragment}`, ...extra });
    this.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 4), mat('varying vec3 vN,vP; void main(){ vN=normalize(mat3(modelMatrix)*normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      'varying vec3 vN,vP; void main(){ vec3 d=normalize(vP); vec2 q=vec2(atan(d.z,d.x)*5.1,asin(d.y)*5.1), g=floor(q*1.6), f=abs(fract(q*1.6)-.5); float k=hash(g), flick=pow(.5+.5*sin(k*40.+uTime*(2.+k*3.)),8.); vec3 c=vec3(.10,.13,.16)*(.6+.8*k)+showColor(k)*.35*uLevel+vec3(1.,.97,.9)*flick*1.1; gl_FragColor=vec4(c*uPark*smoothstep(.5,.42,max(f.x,f.y)),1.);\n#include <colorspace_fragment>\n}'));
    this.ball.position.set(FLOOR.x, 5.5, FLOOR.z); this.group.add(this.ball);
    // The ball's reflections, sliding across the floor and out over the grass.
    const dots = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), mat('varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      'varying vec2 vP; void main(){ float r=length(vP), el=atan(r,5.4)*5.2, ring=floor(el), n=floor(6.+ring*4.5), a=(atan(vP.y,vP.x)/6.28318+uTime*.021*(mod(ring,2.)*.5+.75))*n, k=hash(vec2(floor(a),ring)); vec2 f=vec2(fract(a)-.5,fract(el)-.5)*vec2(6.28318*max(r,.6)/n*.62,1.); float s=smoothstep(.26,.12,length(f))*step(.3,k); gl_FragColor=vec4(mix(vec3(1.,.96,.88),showColor(k),.55)*s*(.10+.32*uLevel)*uPark*smoothstep(12.,7.,r),1.);\n#include <colorspace_fragment>\n}', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    dots.rotation.x = -Math.PI / 2; dots.position.set(FLOOR.x, 0.075, FLOOR.z); this.group.add(dots);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), mat('varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', 'varying vec2 vP; void main(){ float r=length(vP), b=exp(-2.5*fract(uBeat)); float s=smoothstep(.10,.03,abs(r-.86))+smoothstep(.05,.0,abs(r-.62))*.6+smoothstep(1.3,.5,r)*.16*b; gl_FragColor=vec4(mix(vec3(1.,.86,.5),showColor(floor(uBeat*.25)*.21),.4)*s*(.6+.4*b)*uPark,1.);\n#include <colorspace_fragment>\n}', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(SPOT.x, 0.09, SPOT.z); this.group.add(ring);
    this.beams = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.95, 7.4, 14, 1, true).translate(0, -3.7, 0), mat('varying float vH; varying vec3 vC; varying vec3 vN,vV; varying float vD; void main(){ vH=-position.y/7.4; vC=instanceColor; vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vN=normalize(normalMatrix*mat3(instanceMatrix)*normal); vV=normalize(-p.xyz); vD=-p.z; gl_Position=projectionMatrix*p; }',
      'varying float vH,vD; varying vec3 vC,vN,vV; void main(){ float e=pow(abs(dot(vN,vV)),1.6); gl_FragColor=vec4(showColor(vC.r+uBeat*.03)*e*(1.-vH)*(.05+.26*uLevel*(.45+.55*exp(-2.*fract(uBeat+vC.r))))*smoothstep(2.5,8.,vD)*uPark,1.);\n#include <colorspace_fragment>\n}', { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 6);
    this.beams.frustumCulled = false; for (let i = 0; i < 6; i++) this.beams.setColorAt(i, this.c.setRGB(i / 6, 0, 0)); this.group.add(this.beams);
    const r = rng(31), cols = ['#ffd98a', '#fff1dc', '#e5533d', '#ff8fb4', '#3fcfc0', '#ffc04d'];
    this.balloons = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10).scale(1, 1.14, 1), new THREE.MeshLambertMaterial({ emissive: '#2a2320' }), count); this.balloons.frustumCulled = false;
    for (let i = 0; i < count; i++) { const home: [number, number, number] = [FLOOR.x + (r() - 0.5) * 7.6, TOP + 0.35 + r() * 0.75, FLOOR.z + (r() - 0.5) * 7.6]; if (Math.hypot(home[0] - FLOOR.x, home[2] - FLOOR.z) < 1) home[0] += 2; this.bits.push({ x: home[0], y: home[1], z: home[2], vx: 0, vy: 0, vz: 0, r: 0.24 + r() * 0.1, w: r() * 6.3, go: 0, home }); this.balloons.setColorAt(i, this.c.set(cols[i % 6])); }
    this.group.add(this.balloons); this.settle();
  }
  private settle() { this.bits.forEach((b, i) => { [b.x, b.y, b.z] = b.home; b.vx = b.vy = b.vz = 0; this.place(b, i); }); this.balloons.instanceMatrix.needsUpdate = true; }
  private place(b: DanceFloor['bits'][number], i: number) { this.o.position.set(b.x, b.y, b.z); this.o.rotation.set(Math.sin(b.w + b.x) * 0.3, b.w, Math.sin(b.w + b.z) * 0.3); this.o.scale.setScalar(b.r); this.o.updateMatrix(); this.balloons.setMatrixAt(i, this.o.matrix); }
  /** Let the net go. */
  drop() { if (this.falling) this.settle(); this.falling = true; this.bits.forEach(b => (b.go = Math.random() * 7)); }
  /** Back up in the net, for the next countdown. */
  reset() { if (this.falling) { this.falling = false; this.settle(); } }
  update(dt: number, now: number, beat: number, people: Iterable<{ x: number; z: number; speed: number }>, gather = 0) {
    this.ball.rotation.y = now * 0.35;
    for (let i = 0; i < 6; i++) { const side = i % 2 ? 1 : -1, z = (i >> 1) - 1; this.o.position.set(FLOOR.x + side * 6, TOP + 0.1, FLOOR.z + z * 5.2); const k = 1 - gather; /* before a drop the beams close in on the middle */ this.o.rotation.set((Math.sin(beat * 0.5 + i * 1.9) * 0.5 - z * 0.25) * k + z * 0.67 * gather, 0, (-side * 0.35 + Math.sin(beat * 0.39 + i * 2.6) * 0.42) * k - side * 0.74 * gather); this.o.scale.setScalar(1); this.o.updateMatrix(); this.beams.setMatrixAt(i, this.o.matrix); } this.beams.instanceMatrix.needsUpdate = true;
    if (!this.falling) return; const near = [...people].filter(p => Math.abs(p.x - FLOOR.x) < 12 && Math.abs(p.z - FLOOR.z) < 12);
    this.bits.forEach((b, i) => {
      if ((b.go -= dt) > 0) return; const low = 0.06 + b.r * 1.1; b.vy += (-1.15 - b.vy) * Math.min(1, dt * 1.7); const drag = Math.exp(-dt * (b.y < low + 0.05 ? 1.6 : 0.8)); b.vx = b.vx * drag + Math.sin(now * 1.3 + b.w * 3) * dt * 0.35; b.vz = b.vz * drag + Math.cos(now * 1.1 + b.w * 2) * dt * 0.35;
      for (const p of near) { const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz); if (d < 0.36 + b.r && b.y < 1.75 + b.r && d > 0.01) { const k = 0.8 + p.speed * 0.45; b.vx = dx / d * k; b.vz = dz / d * k; b.vy = Math.max(b.vy, b.y > 1.4 ? 1.1 : 0.5 + p.speed * 0.45); } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < low) { b.y = low; b.vy = Math.abs(b.vy) * 0.45; } this.place(b, i);
    });
    this.balloons.instanceMatrix.needsUpdate = true;
  }
}

/** Paper from hand-held poppers. */
export class Poppers {
  readonly mesh: THREE.InstancedMesh; private bits: { p: THREE.Vector3; v: THREE.Vector3; a: number; s: number; t: number }[] = []; private at = 0; private o = new THREE.Object3D();
  constructor(private n: number, private each: number) { this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); this.mesh.frustumCulled = false; this.mesh.visible = false; for (let i = 0; i < n; i++) { this.mesh.setColorAt(i, new THREE.Color(PAPER[i % 6])); this.bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), a: 0, s: 0, t: 0 }); } }
  fire(x: number, y: number, z: number, heading: number) { this.mesh.visible = true; for (let i = 0; i < this.each; i++) { const b = this.bits[this.at = (this.at + 1) % this.n], q = 4 + Math.random() * 7, a = heading + (Math.random() - 0.5) * 1.1; b.p.set(x, y, z); b.v.set(Math.sin(a) * q * 0.55, q * (0.75 + Math.random() * 0.35), Math.cos(a) * q * 0.55); b.a = Math.random() * 6; b.s = 5 + Math.random() * 9; b.t = 4.5 + Math.random() * 2; } }
  update(dt: number) {
    if (!this.mesh.visible) return; let alive = false;
    this.bits.forEach((b, i) => { b.t -= dt; const on = b.t > 0; if (on) { alive = true; if (b.p.y > 0.07 || b.v.y > 0) { b.v.multiplyScalar(Math.exp(-dt * 2.4)); b.v.y -= dt * 3.4; b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(b.a) * dt * 0.5; b.a += b.s * dt; } else b.p.y = 0.07; } this.o.position.copy(b.p); this.o.rotation.set(b.p.y > 0.08 ? b.a : -1.57, b.a * 0.7, b.p.y > 0.08 ? b.s : 0); this.o.scale.setScalar(on ? Math.min(1, b.t * 2) : 0); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); });
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = alive;
  }
}
