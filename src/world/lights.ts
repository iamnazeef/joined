import * as THREE from 'three';
import type { LightMode } from '../core/session';

/** Uniforms shared by every lit surface in the city, so towers, boats and wheel move together. */
export const show = {
  uTime: { value: 0 },
  uBeat: { value: 0 },
  uMode: { value: 0 },
  /** How much of the city is lit, 0 to 1. */
  uCity: { value: 1 },
  /** Blocks whose turn is below this number have power. */
  uLit: { value: 20 },
  /** Brightness of the park's own lamps, which stay on low through a blackout. */
  uPark: { value: 1 },
  uA: { value: new THREE.Color() },
  uB: { value: new THREE.Color() },
  uC: { value: new THREE.Color() },
  uFlash: { value: new THREE.Color(0, 0, 0) },
};
export const MODES: Record<LightMode, number> = { calm: 0, pulse: 1, wave: 2, party: 3 };

/** The order in which the city comes back: outer blocks, then the middle, and last the wheel. */
export const TURN = { park: -1, always: -2, boats: 2, needle: 4, wheel: 5 };
export function turnOf(x: number) { const k = Math.sin(Math.round(x / 10) * 91.7) * 43758.5; return Math.min(4, Math.floor((1 - Math.min(1, Math.abs(x - 9) / 120)) * 3 + (k - Math.floor(k)) * 2.1)); }
/** Same curve as power() in the shader: a block swells a little as it catches, then settles. */
export function power(turn: number) { const s = show.uLit.value - turn; return s <= 0 ? 0 : Math.min(1, s / 0.15) * (1 + 0.6 * Math.exp(-3 * s)); }

export const showGLSL = /* glsl */ `
uniform float uTime,uBeat,uMode,uCity,uLit,uPark; uniform vec3 uA,uB,uC,uFlash;
vec3 showColor(float t){ t=fract(t)*3.; return t<1.?mix(uA,uB,t):t<2.?mix(uB,uC,t-1.):mix(uC,uA,t-2.); }
float power(float turn){ if(turn<-1.5) return 1.; if(turn<-.5) return uPark; float s=uLit-turn; return smoothstep(0.,.15,s)*(1.+.6*exp(-3.*max(s,0.))); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
/* rgb: colour at this point of the city. a: how strongly the show is lighting it. */
vec4 showAt(vec3 p,float id){
  float beat=exp(-3.5*fract(uBeat));
  if(uMode<.5) return vec4(mix(vec3(1.,.84,.64),uA,.10),.34); // an ordinary night: steady warm floodlight
  if(uMode<1.5) return vec4(showColor(id+floor(uBeat)*.21),.3+.9*beat);
  if(uMode<2.5) return vec4(showColor(p.x*.004-uTime*.05),.12+1.1*pow(.5+.5*sin(p.x*.035+p.y*.05-uBeat*1.5708),3.));
  float up=.5+.5*sin(p.y*.16-uBeat*3.1416+id*6.); return vec4(showColor(p.y*.008+id+uBeat*.06),.35+.75*up*up+.4*beat);
}`;

const VERT = /* glsl */ `
attribute vec3 tint; attribute vec3 meta; attribute float turn; // size, id, how much the show drives it
uniform float uScale,uMin,uGain; ${showGLSL}
varying vec3 vC; 
void main(){
  vec4 w=modelMatrix*vec4(position,1.); vec4 mv=viewMatrix*w;
  vec4 s=showAt(w.xyz,meta.y);
  float tw=.95+.05*sin(uTime*2.+meta.y*70.);
  vC=mix(tint*tw,s.rgb*(.25+s.a*1.2),meta.z)*power(turn)*uGain;
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(meta.x*uScale*projectionMatrix[1][1]/-mv.z,uMin,uScale*.7);
}`;
const FRAG = /* glsl */ `
uniform sampler2D uMap; varying vec3 vC;
void main(){ float a=texture2D(uMap,gl_PointCoord).r; gl_FragColor=vec4(vC*a,1.);
#include <colorspace_fragment>
}`;

/** Point sizes depend on the height of whatever is being drawn into: the screen, or the smaller reflection. */
const size = new THREE.Vector2();
export function trackTargetHeight(points: THREE.Object3D, mat: THREE.ShaderMaterial) {
  points.onBeforeRender = (renderer: THREE.WebGLRenderer) => {
    const t = renderer.getRenderTarget();
    mat.uniforms.uScale.value = (t ? t.height : renderer.getDrawingBufferSize(size).y) * 0.5;
    mat.uniformsNeedUpdate = true;
  };
}

/** A string of bulbs. Give it positions, get one draw call of soft glowing points. */
export class Bulbs {
  private pos: number[] = []; private tint: number[] = []; private meta: number[] = [];
  add(p: THREE.Vector3 | [number, number, number], color: string, size: number, driven = 0, id = Math.random()) {
    const v = Array.isArray(p) ? p : p.toArray();
    this.pos.push(...v); this.tint.push(...new THREE.Color(color).toArray()); this.meta.push(size, id, driven);
  }
  /** @param turn when these bulbs come back after a blackout: one number, or a rule by x position */
  build(map: THREE.Texture, turn: number | ((x: number) => number) = TURN.park) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 3));
    g.setAttribute('meta', new THREE.Float32BufferAttribute(this.meta, 3));
    g.setAttribute('turn', new THREE.Float32BufferAttribute(this.meta.filter((_, i) => i % 3 === 0).map((_, i) => typeof turn === 'number' ? turn : turn(this.pos[i * 3])), 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...show, uMap: { value: map }, uScale: { value: 400 }, uMin: { value: 1.5 }, uGain: { value: 1 } },
    });
    const pts = new THREE.Points(g, mat); pts.renderOrder = 3;
    trackTargetHeight(pts, mat);
    return pts;
  }
}
