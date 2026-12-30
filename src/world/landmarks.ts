import * as THREE from 'three';
import { Kit, glowTexture, reflected } from './kit';
import { Bulbs, TURN, power, show, showGLSL } from './lights';

/** Steel arch bridge with four stone pylons, side-on to the park. */
export const BRIDGE = { from: new THREE.Vector3(150, 0, -92), to: new THREE.Vector3(20, 0, -150), deck: 11 };

export function buildBridge() {
  const group = new THREE.Group(), kit = new Kit(), bulbs = new Bulbs();
  const L = BRIDGE.from.distanceTo(BRIDGE.to), D = BRIDGE.deck, half = L / 2, N = 26, W = 4.5;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const A = half * 0.8;
  const upper = (x: number) => 15 + 31 * (1 - (x / A) ** 2), lower = (x: number) => 1 + 38 * (1 - (x / A) ** 2);
  for (const z of [-W, W]) for (let i = 0; i < N; i++) {
    const x0 = -A + (2 * A * i) / N, x1 = -A + (2 * A * (i + 1)) / N, xm = (x0 + x1) / 2;
    const steel = z > 0 ? '#5d8a90' : '#33565d';
    kit.beam(v(x0, upper(x0), z), v(x1, upper(x1), z), 1, steel);
    kit.beam(v(x0, lower(x0), z), v(x1, lower(x1), z), 1.1, steel);
    kit.beam(v(x0, lower(x0), z), v(x0, upper(x0), z), 0.5, steel);
    kit.beam(v(x0, i < N / 2 ? upper(x0) : lower(x0), z), v(x1, i < N / 2 ? lower(x1) : upper(x1), z), 0.4, steel);
    if (lower(x0) > D + 1) kit.beam(v(x0, D, z), v(x0, lower(x0), z), 0.28, '#466f76');
    for (const x of [x0, xm]) { bulbs.add([x, upper(x) + 0.8, z], '#fff', 4.6, 1, i / N); if (z > 0) bulbs.add([x, lower(x), z + 0.6], '#fff', 3, 0.8, i / N + 0.3); }
    if (z > 0) for (const x of [x0]) kit.beam(v(x, upper(x), -W), v(x, upper(x), W), 0.35, '#33565d');
  }
  kit.box(L + 60, 1.1, W * 2 + 3, '#2b4a52', { p: [0, D, 0] });
  kit.box(L + 60, 0.35, 0.3, '#f0b27c', { p: [0, D + 0.8, W + 1.4] });
  for (const x of [-A - 3, A + 3]) for (const z of [-W - 2, W + 2]) {
    const c = z > 0 ? '#d9a883' : '#8f6e5b';
    kit.box(6.5, 28, 4, c, { p: [x, 12, z] }); kit.box(7.6, 1.3, 5, '#f0c39c', { p: [x, 19, z] }); kit.box(5, 5, 3.4, c, { p: [x, 28, z] }); kit.box(6, 0.9, 4.2, '#f0c39c', { p: [x, 31, z] });
    bulbs.add([x, 33, z], '#ffd9a0', 7); bulbs.add([x, 13, z + 3], '#ff9d5c', 13);
  }
  for (let x = -L / 2 - 28; x < L / 2 + 28; x += 6) { kit.box(1.4, 14, 5, '#1f3c44', { p: [Math.abs(x) > A + 6 ? x : A + 9, D - 7, 0] }); bulbs.add([x, D + 2.6, W + 1], '#ffd09a', 3.4); }
  const steelwork = new THREE.MeshBasicMaterial({ fog: false, vertexColors: true });
  group.add(kit.mesh(steelwork), bulbs.build(glowTexture(), TURN.bridge));

  // Traffic: head and tail lights sliding along the deck.
  const cars = 34, g = new THREE.BufferGeometry(), pos = new Float32Array(cars * 3), col = new Float32Array(cars * 3), seeds = Array.from({ length: cars }, (_, i) => ({ u: (i * 0.618) % 1, dir: i % 2 ? 1 : -1, sp: 0.03 + ((i * 7) % 5) * 0.004 }));
  seeds.forEach((c, i) => new THREE.Color(c.dir > 0 ? '#ff5a3c' : '#fff0c8').toArray(col, i * 3));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const traffic = new THREE.Points(g, new THREE.PointsMaterial({ fog: false, size: 3, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  traffic.frustumCulled = false; group.add(traffic);

  group.position.copy(BRIDGE.from).add(BRIDGE.to).multiplyScalar(0.5);
  const d = BRIDGE.to.clone().sub(BRIDGE.from); group.rotation.y = Math.atan2(-d.z, d.x) + Math.PI;
  reflected(group);
  return {
    group,
    update(t: number) {
      const on = power(TURN.bridge); steelwork.color.setScalar(0.03 + 0.8 * Math.min(on, 1.25)); traffic.visible = on > 0.5;
      seeds.forEach((c, i) => { let u = (c.u + t * c.sp) % 1; if (c.dir < 0) u = 1 - u; pos[i * 3] = (u - 0.5) * (L + 50); pos[i * 3 + 1] = D + 1.2; pos[i * 3 + 2] = c.dir * 2.4; });
      g.attributes.position.needsUpdate = true;
    },
    /** World point along the deck edge facing the park. u runs 0 to 1. */
    deckPoint(u: number, out = new THREE.Vector3()) { return group.localToWorld(out.set((u - 0.5) * A * 1.9, D - 0.5, W + 1.8)); },
  };
}

export function buildWheel() {
  const R = 27, C = 32, group = new THREE.Group(), turn = new THREE.Group(), kit = new Kit(), rim = new Kit(), bulbs = new Bulbs(), hub = new Bulbs();
  const steel = '#6d9aa0';
  for (const z of [-3, 3]) for (const s of [-1, 1]) kit.beam(new THREE.Vector3(s * 15, 0, z * 2), new THREE.Vector3(0, C, z), 1.1, z > 0 ? steel : '#3b5f66');
  kit.box(40, 3, 12, '#173b44', { p: [0, 1, 0] }); kit.box(40, 0.5, 12.4, '#f0b27c', { p: [0, 2.6, 0] });
  kit.add(new THREE.CylinderGeometry(2, 2, 8, 14), '#ffe2b8', { p: [0, C, 0], r: [Math.PI / 2, 0, 0] });
  for (const z of [-2, 2]) for (const rr of [R, R - 3]) rim.add(new THREE.TorusGeometry(rr, 0.32, 5, 72), steel, { p: [0, 0, z] });
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    rim.beam(new THREE.Vector3(c * 2, s * 2, 0), new THREE.Vector3(c * R, s * R, i % 2 ? 2 : -2), 0.16, '#86b3b8');
    rim.beam(new THREE.Vector3(c * (R - 3), s * (R - 3), 2), new THREE.Vector3(c * R, s * R, 2), 0.25, steel);
    for (let k = 1; k < 9; k++) bulbs.add([c * k * 2.9, s * k * 2.9, 1], '#fff', 2.1, 1, (k / 9 + i / N) % 1);
  }
  for (let i = 0; i < 112; i++) { const a = i / 112 * Math.PI * 2; bulbs.add([Math.cos(a) * R, Math.sin(a) * R, 2.5], '#fff', 3.6, 0.9, (i / 112) * 2 % 1); }
  hub.add([0, C, 5], '#ffd9a0', 22);
  const steelwork = new THREE.MeshBasicMaterial({ fog: false, vertexColors: true }), pods = new THREE.MeshBasicMaterial({ fog: false, vertexColors: true });
  turn.add(rim.mesh(steelwork), bulbs.build(glowTexture(), TURN.wheel));
  turn.position.y = C;

  const cab = new Kit();
  cab.add(new THREE.CapsuleGeometry(1, 1.1, 4, 10), '#ffffff', { r: [0, 0, Math.PI / 2] });
  const cabins = new THREE.InstancedMesh(cab.merge(), pods, N);
  ['#ffc98c', '#ff8f6b', '#ffe6bd', '#7fd6cb'].forEach((c, k) => { for (let i = k; i < N; i += 4) cabins.setColorAt(i, new THREE.Color(c)); });
  cabins.frustumCulled = false;
  const face = wheelFace(R + 0.6); face.mesh.position.set(0, C, 7.5);
  group.add(kit.mesh(steelwork), turn, cabins, hub.build(glowTexture(), TURN.wheel), face.mesh);
  group.position.set(-60, 0, -147); group.rotation.y = 0.3;
  reflected(group);
  const m = new THREE.Matrix4();
  return { group, face, update(t: number, dt: number) {
    const on = Math.min(power(TURN.wheel), 1.25); steelwork.color.setScalar(0.03 + 0.85 * on); pods.color.setScalar(0.03 + 0.95 * on); face.update(dt);
    const a = -t * 0.035; turn.rotation.z = a;
    for (let i = 0; i < N; i++) { const b = a + i / N * Math.PI * 2; cabins.setMatrixAt(i, m.makeTranslation(Math.cos(b) * (R + 1.8), C + Math.sin(b) * (R + 1.8), 0)); }
    cabins.instanceMatrix.needsUpdate = true;
  } };
}

/** World position of the wheel's hub, for anything that wants to look at it. */
export const WHEEL = new THREE.Vector3(-60, 32, -147);

/** A round wall of small lamps over the wheel. It carries the last ten seconds, and is dark the rest of the night. */
function wheelFace(radius: number) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, tex = new THREE.CanvasTexture(c);
  const u = { ...show, uText: { value: tex }, uOn: { value: 0 }, uSweep: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `${showGLSL}
      uniform sampler2D uText; uniform float uOn,uSweep; varying vec2 vUv;
      void main(){
        const float N=58.; vec2 q=vUv*N, mid=(floor(q)+.5)/N; float w=fwidth(q.x);
        float lamp=mix(smoothstep(.52,.30,length(fract(q)-.5)),.62,smoothstep(.25,.6,w));
        vec4 t=texture2D(uText,mid); vec2 p=mid*2.-1.; float r=length(p), a=fract(atan(p.x,p.y)/6.28318);
        float ring=smoothstep(.90,.92,r)*step(r,.985), left=step(uSweep,a);
        vec3 lit=vec3(1.,.80,.46)*t.r*1.25*lamp + vec3(1.,.42,.12)*ring*(.10+.75*left)*lamp;
        vec3 col=lit+vec3(.45,.16,.03)*t.b*.35+vec3(.012,.012,.016)*lamp;
        gl_FragColor=vec4(col,uOn*.985);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 4; mesh.visible = false; let last = '', want = 0;
  return { mesh,
    /** Shows a number, or clears the face with null. `sweep` runs 0 to 1 through each second. */
    show(text: string | null, sweep = 0) {
      want = text === null ? 0 : 1; u.uSweep.value = sweep; if (text === null || text === last) return; last = text;
      x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.textAlign = 'center'; x.textBaseline = 'middle';
      let s = 214; x.font = `850 ${s}px "Big Shoulders Variable", sans-serif`; s *= Math.min(1, 172 / x.measureText(text).width); x.font = `850 ${s}px "Big Shoulders Variable", sans-serif`;
      x.globalCompositeOperation = 'lighter'; x.shadowColor = '#00f'; x.shadowBlur = 34; x.fillStyle = '#00f'; x.fillText(text, 128, 138); x.shadowBlur = 0; x.fillStyle = '#f00'; x.fillText(text, 128, 138); tex.needsUpdate = true;
    },
    update(dt: number) { u.uOn.value += (want - u.uOn.value) * Math.min(1, dt * (want ? 7 : 4)); mesh.visible = u.uOn.value > 0.01; },
  };
}

/** Launch barges in midstream and two ferries strung with lights. */
export function buildBoats() {
  const group = new THREE.Group(), barges = new Kit(), bl = new Bulbs();
  for (const x of [-46, -8, 32]) { barges.box(13, 1.6, 5, '#0f2a32', { p: [x, -0.9, -84] }); barges.box(13.3, 0.25, 5.3, '#a8694c', { p: [x, 0, -84] }); for (let i = -2; i < 3; i++) barges.add(new THREE.CylinderGeometry(0.35, 0.35, 1.5, 6), '#45656b', { p: [x + i * 2, 0.7, -84] }); for (const s of [-6, 6]) bl.add([x + s, 0.9, -81.5], '#ff6a4a', 2.6); }
  const paint = new THREE.MeshBasicMaterial({ fog: false, vertexColors: true });
  group.add(barges.mesh(paint), bl.build(glowTexture(), TURN.always));
  const ferries = [0, 1].map(k => {
    const f = new THREE.Group(), b = new Kit(), l = new Bulbs();
    const hull = new THREE.Shape(); hull.moveTo(-8, 1.6); hull.lineTo(9.5, 1.9); hull.quadraticCurveTo(8, -0.4, 6.5, -0.6); hull.lineTo(-7.4, -0.6); hull.closePath();
    b.add(new THREE.ExtrudeGeometry(hull, { depth: 4.4, bevelEnabled: false }), k ? '#1d6b66' : '#7f3428', { p: [0, 0, -2.2] });
    b.box(12, 1.9, 3.6, '#f6dfc0', { p: [-0.6, 2.7, 0] }); b.box(8, 1.7, 3, '#fff0d8', { p: [-1.4, 4.5, 0] }); b.box(9, 0.25, 3.8, k ? '#1f8f86' : '#d8482f', { p: [-1.4, 5.5, 0] });
    for (const z of [-1.85, 1.85]) for (let i = 0; i < 8; i++) b.box(0.95, 0.9, 0.1, '#ffb45e', { p: [-5.6 + i * 1.45, 2.8, z] });
    b.add(new THREE.CylinderGeometry(0.5, 0.6, 2, 8), k ? '#e8a13a' : '#1d4c55', { p: [-3, 6.5, 0] });
    for (let i = 0; i <= 14; i++) { const u = i / 14; l.add([-8 + u * 17, 8.4 - Math.sin(u * Math.PI) * 1.6 + Math.abs(u - 0.5) * -3, 0], '#ffd9a0', 1.7); }
    l.add([0, 2.8, 2.6], '#ffb05a', 9); l.add([9, 2.6, 0], '#ffffff', 3);
    f.add(b.mesh(paint), l.build(glowTexture(), TURN.boats)); group.add(f); return f;
  });
  reflected(group);
  return { group, update(t: number) {
    paint.color.setScalar(0.04 + 0.85 * Math.min(power(TURN.boats), 1.1));
    ferries.forEach((f, k) => { const s = k ? -1 : 1, span = 330, u = ((t * (2.6 + k * 0.8) + k * 150 + 120) % span) - span / 2; f.position.set(u * s, -1.1 + Math.sin(t * 0.9 + k) * 0.12, k ? -112 : -48); f.rotation.set(Math.sin(t * 0.7 + k) * 0.012, s > 0 ? 0 : Math.PI, Math.sin(t * 0.6) * 0.01); });
  } };
}

/** The big screen above the waterfront. Shows the countdown, then the year. */
export function buildScreen(o: { x: number; y: number; z: number; w: number; h: number }) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 432;
  const x = c.getContext('2d')!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshBasicMaterial({ fog: false, map: tex })); mesh.position.set(o.x, o.y, o.z);
  reflected(mesh); let last = '';
  return { mesh, update() { mesh.material.color.setScalar(Math.min(1, power(4))); }, draw(top: string, big: string, bg: string, ink: string) {
    const key = top + big + bg; if (key === last) return; last = key;
    x.fillStyle = bg; x.fillRect(0, 0, 768, 432); x.fillStyle = ink; x.textAlign = 'center';
    x.font = '600 58px Figtree Variable, sans-serif'; x.fillText(top, 384, 92, 720);
    let s = 330; x.font = `800 ${s}px "Big Shoulders Variable", sans-serif`; const w = x.measureText(big).width; if (w > 710) s *= 710 / w;
    x.font = `800 ${s}px "Big Shoulders Variable", sans-serif`; x.textBaseline = 'middle'; x.fillText(big, 384, 262); x.textBaseline = 'alphabetic';
    tex.needsUpdate = true;
  } };
}
