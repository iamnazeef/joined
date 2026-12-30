import * as THREE from 'three';
import type { Kit } from './kit';
import { show, showGLSL, type Bulbs } from './lights';
import type { Solid } from './park';

/** The photo booth: a gold sequin wall to stand in front of. */
export const BOOTH = { x: 20, z: 19 };
export const MARK = { x: BOOTH.x, z: BOOTH.z + 1.5 };

export function buildBooth(lit: Kit, bulbs: Bulbs, solids: Solid[], letter: (ch: string, x: number, y: number, z: number) => void, mark: string) {
  const { x, z } = BOOTH, wood = '#23383c';
  for (const s of [-1, 1]) { lit.box(0.16, 3.5, 0.16, wood, { p: [x + s * 2.45, 1.75, z] }); lit.box(0.14, 0.14, 1.5, wood, { p: [x + s * 2.45, 0.09, z - 0.3] }); }
  lit.box(5.06, 0.16, 0.2, wood, { p: [x, 3.5, z] }); lit.box(5, 3.1, 0.08, '#172a2f', { p: [x, 1.95, z - 0.12] });
  // Two studio lamps and a camera on a tripod.
  for (const s of [-1, 1]) { lit.box(0.06, 2.3, 0.06, wood, { p: [x + s * 2.7, 1.15, z + 3.1] }); lit.add(new THREE.ConeGeometry(0.42, 0.4, 4), '#33474b', { p: [x + s * 2.7, 2.35, z + 3.1], r: [Math.PI / 2 + 0.2, Math.PI / 4, 0] }); bulbs.add([x + s * 2.65, 2.32, z + 2.85], '#ffe9cc', 1.6); }
  for (let i = 0; i < 3; i++) { const a = i * 2.09; lit.beam(new THREE.Vector3(x + Math.sin(a) * 0.42, 0, z + 5.6 + Math.cos(a) * 0.42), new THREE.Vector3(x, 1.35, z + 5.6), 0.045, wood); }
  lit.box(0.36, 0.26, 0.22, '#16292d', { p: [x, 1.46, z + 5.6] }); lit.add(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 14), '#4d666b', { p: [x, 1.46, z + 5.42], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 26; i++) { const u = i / 25; bulbs.add([x - 2.45 + u * 4.9, 3.62, z + 0.12], i % 2 ? '#ffdfa8' : '#ffc56b', 0.5); }
  [...mark].forEach((ch, i) => letter(ch, x + (i - (mark.length - 1) / 2) * 1.12, 3.64, z)); for (const s of [-1.9, -0.65, 0.65, 1.9]) solids.push({ x: x + s, z, r: 0.62 }); solids.push({ x, z: z + 5.6, r: 0.42 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4.74, 3.1), new THREE.ShaderMaterial({ uniforms: show, vertexShader: 'varying vec3 vP; varying vec3 vW; void main(){ vP=position; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `${showGLSL} varying vec3 vP,vW; void main(){ vec2 q=vP.xy*15.; q.x+=mod(floor(q.y),2.)*.5; vec2 g=floor(q), f=fract(q)-.5; float k=hash(g), d=length(f); vec3 e=normalize(cameraPosition-vW); float tilt=k*6.28+uTime*.7+e.x*9.+e.y*7.; float s=pow(.5+.5*sin(tilt),6.); float edge=smoothstep(.52,.42,d); vec3 c=mix(vec3(.20,.10,.03),vec3(.62,.38,.13),.35+.5*k)*.75+vec3(1.,.78,.42)*s*.6; c*=.55+.45*smoothstep(1.7,-.4,length(vP.xy*vec2(.6,.8))); gl_FragColor=vec4(c*(.25+.75*edge)*uPark,1.);\n#include <colorspace_fragment>\n}` }));
  wall.position.set(x, 1.95, z - 0.06); return wall;
}
