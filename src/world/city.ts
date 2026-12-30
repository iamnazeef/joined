import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, glowTexture, reflected, rng } from './kit';
import { Bulbs, TURN, show, turnOf, showGLSL } from './lights';

type P2 = [number, number];
interface Tier { y: number; s: number; r?: number }

/** Builds towers from a footprint and a list of tiers, with wall coordinates in metres for the window shader. */
class Towers {
  private pos: number[] = []; private nor: number[] = []; private wall: number[] = []; private info: number[] = []; private turns: number[] = []; private turn = 0;
  tower(cx: number, cz: number, foot: P2[], tiers: Tier[], o: { seed: number; glow?: number; lit?: number; base?: number }) {
    this.turn = cx === NEEDLE.x ? TURN.needle : turnOf(cx);
    const top = tiers[tiers.length - 1].y, n = foot.length;
    const at = (t: Tier, i: number): [number, number, number] => {
      const [x, z] = foot[i % n], c = Math.cos(t.r ?? 0), s = Math.sin(t.r ?? 0);
      return [cx + (x * c - z * s) * t.s, t.y, cz + (x * s + z * c) * t.s];
    };
    for (let k = 0; k + 1 < tiers.length; k++) {
      const a = tiers[k], b = tiers[k + 1]; let u = 0;
      for (let i = 0; i < n; i++) {
        const p = at(a, i), q = at(a, i + 1), P = at(b, i), Q = at(b, i + 1);
        const len = Math.hypot(foot[(i + 1) % n][0] - foot[i][0], foot[(i + 1) % n][1] - foot[i][1]);
        const flat = a.y === b.y;
        this.quad(p, q, Q, P, [u, a.y], [u + len, a.y], [u + len, b.y], [u, b.y], [o.seed, flat ? 1 : 0, o.glow ?? 0.3, o.lit ?? 0.45], top);
        u += len;
      }
    }
    const t = tiers[tiers.length - 1];
    for (let i = 1; i + 1 < n; i++) this.tri(at(t, 0), at(t, i + 1), at(t, i), [0, 0], [0, 0], [0, 0], [o.seed, 1, 0, 0], top);
  }
  private quad(a: number[], b: number[], c: number[], d: number[], ua: P2, ub: P2, uc: P2, ud: P2, i: number[], top: number) { this.tri(a, c, b, ua, uc, ub, i, top); this.tri(a, d, c, ua, ud, uc, i, top); }
  private tri(a: number[], b: number[], c: number[], ua: P2, ub: P2, uc: P2, i: number[], top: number) {
    const A = new THREE.Vector3(...a as P3), B = new THREE.Vector3(...b as P3), C = new THREE.Vector3(...c as P3);
    const N = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
    this.pos.push(...a, ...b, ...c);
    for (const w of [ua, ub, uc]) { this.nor.push(N.x, N.y, N.z); this.wall.push(w[0], w[1], top); this.info.push(...i); this.turns.push(this.turn); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('wall', new THREE.Float32BufferAttribute(this.wall, 3));
    g.setAttribute('info', new THREE.Float32BufferAttribute(this.info, 4));
    g.setAttribute('turn', new THREE.Float32BufferAttribute(this.turns, 1));
    return g;
  }
}
type P3 = [number, number, number];

const rect = (w: number, d: number): P2[] => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
const poly = (r: number, n: number, squash = 1): P2[] => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r * squash]);
const chamfer = (w: number, d: number, c: number): P2[] => [[-w / 2 + c, -d / 2], [w / 2 - c, -d / 2], [w / 2, -d / 2 + c], [w / 2, d / 2 - c], [w / 2 - c, d / 2], [-w / 2 + c, d / 2], [-w / 2, d / 2 - c], [-w / 2, -d / 2 + c]];
/** Three rounded wings around a core, the footprint that lets a very tall tower step back in a spiral. */
const trefoil = (r: number, waist: number, n = 24): P2[] => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = waist + (r - waist) * Math.pow(0.5 + 0.5 * Math.cos(a * 3), 1.6); return [Math.cos(a) * k, Math.sin(a) * k]; });
const straight = (h: number): Tier[] => [{ y: 0, s: 1 }, { y: h, s: 1 }];
function stepped(steps: [number, number][]): Tier[] { const t: Tier[] = [{ y: 0, s: steps[0][1] }]; steps.forEach(([y, s], i) => { t.push({ y, s }); if (steps[i + 1]) t.push({ y, s: steps[i + 1][1] }); }); return t; }

export const NEEDLE = { x: 9, z: -200, h: 142 };
export const SCREEN = { x: -19, y: 33, z: -157.2, w: 32, h: 18 };

export function buildCity(low: string) {
  const group = new THREE.Group(), r = rng(2027), t = new Towers(), bulbs = new Bulbs(), kit = new Kit();
  const GROUND = 0;

  // The needle: a supertall that narrows in a spiral of setbacks.
  const tiers: Tier[] = [{ y: 0, s: 1 }]; let s = 1, y = 0;
  for (let i = 0; i < 11; i++) { y += 13.5 - i * 0.55; tiers.push({ y, s, r: i * 0.09 }); s *= 0.875 - i * 0.006; tiers.push({ y, s, r: (i + 1) * 0.09 }); }
  tiers.push({ y: y + 6, s: s * 0.7, r: 1 });
  t.tower(NEEDLE.x, NEEDLE.z, trefoil(12.5, 5), tiers, { seed: 0.13, glow: 1, lit: 0.62 });
  const tip = y + 6;
  kit.add(new THREE.CylinderGeometry(0.12, 0.75, NEEDLE.h - tip, 6), '#9fc4c9', { p: [NEEDLE.x, (tip + NEEDLE.h) / 2, NEEDLE.z] });
  bulbs.add([NEEDLE.x, NEEDLE.h, NEEDLE.z], '#ff5a4a', 7);
  for (const q of tiers) if (q.y > 5) bulbs.add([NEEDLE.x, q.y, NEEDLE.z + 12 * q.s], '#fff1dc', 3 * Math.sqrt(q.s), 1, q.y / 100);

  // Art-deco setback tower with a lit crown.
  t.tower(-62, -196, chamfer(20, 20, 3), stepped([[34, 1], [56, 0.8], [72, 0.6], [80, 0.42], [86, 0.26]]), { seed: 0.42, glow: 0.7, lit: 0.55 });
  kit.add(new THREE.ConeGeometry(2.6, 17, 8), '#e9b872', { p: [-62, 94, -196] });
  bulbs.add([-62, 103, -196], '#ffd9a0', 6);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; for (const [yy, k] of [[56, 8], [72, 6], [80, 4.2], [86, 2.7]]) bulbs.add([-62 + Math.cos(a) * k, yy, -196 + Math.sin(a) * k], '#ffcf8a', 3.4, 0.4, i / 8); }

  // A tower that turns a quarter as it rises.
  t.tower(46, -188, chamfer(15, 15, 2.5), Array.from({ length: 27 }, (_, i) => ({ y: i * 3.1, s: 1 - i * 0.008, r: i * 0.058 })), { seed: 0.71, glow: 0.9, lit: 0.5 });
  // Twin towers joined by a sky bridge.
  for (const dx of [-8, 8]) {
    t.tower(-100 + dx, -190, poly(5.6, 14), stepped([[46, 1], [58, 0.86], [66, 0.66], [71, 0.4]]), { seed: 0.3 + dx * 0.001, glow: 0.6, lit: 0.6 });
    kit.add(new THREE.ConeGeometry(0.7, 13, 6), '#b8d4d6', { p: [-100 + dx, 77, -190] }); bulbs.add([-100 + dx, 84, -190], '#fff0d0', 4);
  }
  kit.box(12, 2.4, 3, '#e8c9a0', { p: [-100, 38, -190] });
  // Observation tower: a thin shaft with a pod.
  t.tower(92, -182, poly(2, 10), straight(66), { seed: 0.9, glow: 0.4, lit: 0.1 });
  t.tower(92, -182, poly(7.5, 20), [{ y: 60, s: 0.3 }, { y: 65, s: 1 }, { y: 70, s: 1 }, { y: 74, s: 0.35 }], { seed: 0.91, glow: 1, lit: 0.95 });
  kit.add(new THREE.CylinderGeometry(0.15, 0.6, 26, 6), '#c9dadb', { p: [92, 87, -182] }); bulbs.add([92, 100, -182], '#ff5a4a', 6);
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; bulbs.add([92 + Math.cos(a) * 7.6, 67.5, -182 + Math.sin(a) * 7.6], '#fff', 3, 0.9, i / 18); }
  // A sail-shaped hotel at the water's edge.
  const sail = new THREE.Shape(); sail.moveTo(-9, 0); sail.lineTo(9, 0); sail.quadraticCurveTo(10, 30, -7, 47); sail.quadraticCurveTo(-3, 22, -9, 0);
  const sailGeo = new THREE.ExtrudeGeometry(sail, { depth: 5, bevelEnabled: false, curveSegments: 14 });
  // Slab tower that carries the city's big screen.
  t.tower(SCREEN.x, -163, chamfer(38, 11, 1.5), stepped([[21, 1], [46, 0.94], [50, 0.7]]), { seed: 0.55, glow: 0.45, lit: 0.5 });

  // The rest of town, in three rows that rise toward the middle and fade with distance.
  const taken: [number, number, number][] = [[NEEDLE.x, NEEDLE.z, 17], [-62, -196, 15], [46, -188, 13], [-100, -190, 19], [92, -182, 11], [SCREEN.x, -163, 23], [128, -160, 13]];
  for (const [row, z, n, hMin, hMax] of [[0, -164, 40, 8, 26], [1, -186, 46, 18, 50], [2, -212, 50, 26, 72], [3, -246, 46, 30, 84]] as const) {
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * (430 + row * 60) + (r() - 0.5) * 6, zz = z + (r() - 0.5) * 9;
      const w = 7 + r() * 8, d = 7 + r() * 6;
      if (taken.some(([a, b, c]) => Math.hypot(a - x, b - zz) < c)) { r(); continue; }
      const mid = Math.exp(-((x / 120) ** 2)), h = (hMin + (hMax - hMin) * r() * r() ) * (0.45 + 0.75 * mid) + 3;
      const f = r(), seed = r(), lit = 0.24 + r() * 0.4;
      if (f < 0.55) t.tower(x, zz, rect(w, d), straight(h), { seed, lit, glow: r() * 0.35 });
      else if (f < 0.8) t.tower(x, zz, chamfer(w, d, 1.4), stepped([[h * 0.62, 1], [h * 0.88, 0.78], [h, 0.5]]), { seed, lit, glow: 0.3 + r() * 0.4 });
      else t.tower(x, zz, poly(w * 0.52, 12), stepped([[h * 0.93, 1], [h, 0.7]]), { seed, lit, glow: 0.4 + r() * 0.4 });
      if (h > 34 && r() > 0.5) { const m = 4 + r() * 7; kit.add(new THREE.CylinderGeometry(0.08, 0.22, m, 4), '#5d7a80', { p: [x, h + m / 2, zz] }); bulbs.add([x, h + m, zz], '#ff5a4a', 3.4); }
    }
  }

  const skyline = new THREE.Mesh(t.build(), new THREE.ShaderMaterial({
    uniforms: { ...show, uHaze: { value: new THREE.Color(low) } },
    vertexShader: `attribute vec3 wall; attribute vec4 info; attribute float turn; varying float vT; varying vec3 vWall,vW,vN; varying vec4 vI; void main(){ vWall=wall; vT=turn; vI=info; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `${showGLSL}
      uniform vec3 uHaze; varying float vT; varying vec3 vWall,vW,vN; varying vec4 vI;
      void main(){
        float pw=power(vT), seed=vI.x, side=.55+.45*max(dot(vN,normalize(vec3(-.5,.25,.8))),0.);
        vec2 cs=vec2(1.25+fract(seed*7.)*.9,2.0+fract(seed*13.)*.7), q=vWall.xy/cs, g=floor(q), f=fract(q), w=fwidth(q);
        float far=smoothstep(.45,1.1,max(w.x,w.y));
        float r=hash(g+floor(seed*997.)), r2=hash(g.yx*1.7+seed*313.);
        float floorLit=step(.86,hash(vec2(g.y,seed*91.)));
        float alive=step(.985,hash(g+floor(uTime*.13+r*9.)));
        float lit=clamp(step(1.-vI.w,r)+floorLit*.8-alive,0.,1.);
        float strip=step(.6,fract(seed*31.)); // some towers have ribbon windows
        vec2 m=smoothstep(vec2(.5),vec2(.5)-max(w*.8,vec2(.03)),abs(f-.5)*vec2(mix(1.45,1.02,strip),1.6));
        float win=mix(m.x*m.y*lit,vI.w*.42,far);
        vec3 warm=mix(vec3(1.,.66,.36),vec3(1.,.86,.68),r2), cool=vec3(.74,.88,1.);
        vec3 wc=mix(warm,cool,step(.86,r2)+step(.93,seed)*.8);
        vec4 sh=showAt(vW,seed); float amt=vI.z*sh.a*pw;
        vec3 body=mix(vec3(.006,.013,.020),vec3(.016,.028,.038),fract(seed*3.7))*side;
        body=body*(.35+.65*uCity)+uHaze*.35*exp(-vW.y*.05)*side*uCity; 
        body+=uFlash*.09*side*smoothstep(-10.,70.,vW.y);
        vec3 col=body*(1.-.35*m.x*m.y*(1.-far))+wc*win*(.45+.55*r)*pw*1.05;
        if(vI.y<.5){
          float band=smoothstep(.16,.0,abs(f.y-.5)-.02)*step(mod(g.y,5.),.5);
          float crown=smoothstep(vWall.z-7.,vWall.z,vW.y);
          col+=sh.rgb*amt*(mix(band,.12,far)*1.0+crown*.42+.10);
        }
        float haze=smoothstep(170.,330.,distance(vW,vec3(0.,0.,30.)))*.55;
        col=mix(col,(uHaze*.42+vec3(.002,.006,.010))*(.3+.7*uCity),haze*(1.-.5*win));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }));
  group.add(skyline);

  // Far bank: embankment wall, promenade lights, waterfront trees.
  kit.box(560, 4, 130, '#0b2a33', { p: [0, GROUND - 2.2, -217] });
  kit.box(560, 0.7, 1, '#c98a62', { p: [0, 0.1, -151.6] });
  const g2 = sailGeo; kit.add(g2, '#d9ece8', { p: [128, 0, -162], r: [0, 0.25, 0] });
  for (let i = 0; i < 9; i++) kit.box(15 - i * 1.1, 0.5, 0.4, i % 2 ? '#ffd9a0' : '#fff4dc', { p: [128 + (i > 6 ? -1 : 0.6) - i * 0.25, 4 + i * 4.2, -156.8], r: [0, 0.25, 0] });
  for (let x = -262; x <= 262; x += 5.2) { bulbs.add([x, 1.6, -151.2], '#ffc98c', 4.2); if (r() > 0.35) kit.add(new THREE.IcosahedronGeometry(1.5 + r() * 1.3, 0), '#12453f', { p: [x + r() * 4, 1.6, -154 - r() * 2] }, true); }
  // Low hills and faraway shores at both ends of the river.
  for (const [x, z, w, h] of [[-420, -330, 260, 34], [-560, -200, 220, 24], [430, -340, 280, 40], [590, -170, 240, 30], [-300, -420, 260, 46], [300, -430, 240, 38]] as const)
    kit.add(new THREE.SphereGeometry(1, 20, 10, 0, 6.283, 0, 1.571), '#07131b', { p: [x, -2, z], s: [w / 2, h, 60] });

  // White searchlights on six rooftops. Faint and slow on an ordinary night; at midnight they move together, on the beat.
  const cones: THREE.BufferGeometry[] = [], roofs = [[-100, -190, 72], [-62, -196, 88], [SCREEN.x, -163, 51], [NEEDLE.x, NEEDLE.z, 122], [46, -188, 81], [92, -182, 75]];
  roofs.forEach(([x, z, h], id) => {
    const c = new THREE.CylinderGeometry(4.6, 0.35, 210, 10, 1, true).translate(0, 105, 0), n = c.attributes.position.count;
    c.setAttribute('root', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [x, h, z, id]).flat(), 4)); cones.push(c);
  });
  const aims = roofs.map(() => new THREE.Vector2()), strength = { value: 0.3 };
  const beams = new THREE.Mesh(mergeGeometries(cones), new THREE.ShaderMaterial({
    uniforms: { ...show, uAim: { value: aims }, uStrength: strength }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `${showGLSL} attribute vec4 root; uniform vec2 uAim[6]; uniform float uStrength; varying float vY,vE,vA;
      void main(){ int id=int(root.w+.5); float a=uAim[id].x, b=uAim[id].y; vec3 p=position; vY=p.y/210.;
        p.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.yz; p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
        vE=abs(normalize(normalMatrix*normal).z); vA=uStrength*power(3.5); gl_Position=projectionMatrix*viewMatrix*vec4(p+root.xyz,1.); }`,
    fragmentShader: `varying float vY,vE,vA; void main(){ gl_FragColor=vec4(vec3(.90,.95,1.)*vA*pow(1.-vY,1.7)*vE*vE*.24,1.);
      #include <colorspace_fragment>
    }`,
  }));
  beams.frustumCulled = false; beams.renderOrder = 2; group.add(beams);
  const sweep = (dt: number, t: number, beat: number, party: boolean) => {
    strength.value += ((party ? 1 : 0.28) - strength.value) * Math.min(1, dt * 1.5);
    aims.forEach((v, i) => {
      const side = (i - 2.5) / 2.5, bar = Math.floor(beat / 16) % 2; // four bars of opening and closing, then four of a wave
      const a = !party ? Math.sin(t * 0.07 + i * 1.9) * 0.3 : bar ? Math.sin(beat * Math.PI / 4 - i * 0.7) * 0.5 : -side * 0.62 * Math.cos(beat * Math.PI / 4);
      const b = party ? 0.14 + 0.1 * Math.sin(beat * Math.PI / 8 + i) : 0.1, k = Math.min(1, dt * (party ? 5 : 0.8)); v.x += (a - v.x) * k; v.y += (b - v.y) * k;
    });
  };

  const paint = new THREE.MeshBasicMaterial({ fog: false, vertexColors: true }), props = kit.mesh(paint); group.add(props);
  group.add(bulbs.build(glowTexture(), turnOf));
  return { group: reflected(group), update(dt: number, t: number, beat: number, party: boolean) { sweep(dt, t, beat, party); paint.color.setScalar(0.03 + 0.72 * show.uCity.value); } };
}
