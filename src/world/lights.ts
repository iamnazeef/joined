import * as THREE from 'three';
import type { LightMode } from '../core/session';

/** Uniforms shared by every lit surface in the city, so towers, bridge and wheel move together. */
export const show = {
  uTime: { value: 0 },
  uBeat: { value: 0 },
  uMode: { value: 0 },
  uCity: { value: 1 },
  uA: { value: new THREE.Color() },
  uB: { value: new THREE.Color() },
  uC: { value: new THREE.Color() },
  uFlash: { value: new THREE.Color(0, 0, 0) },
};
export const MODES: Record<LightMode, number> = { calm: 0, pulse: 1, wave: 2, party: 3, hold: 4 };

export const showGLSL = /* glsl */ `
uniform float uTime,uBeat,uMode,uCity; uniform vec3 uA,uB,uC,uFlash;
vec3 showColor(float t){ t=fract(t)*3.; return t<1.?mix(uA,uB,t):t<2.?mix(uB,uC,t-1.):mix(uC,uA,t-2.); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
/* rgb: colour at this point of the city. a: how strongly the show is lighting it. */
vec4 showAt(vec3 p,float id){
  float beat=exp(-3.5*fract(uBeat));
  if(uMode<.5) return vec4(showColor(p.x*.0025+p.y*.004+uTime*.015),.55+.1*sin(uTime*.6+id*20.));
  if(uMode<1.5) return vec4(showColor(id+floor(uBeat)*.21),.3+.9*beat);
  if(uMode<2.5) return vec4(showColor(p.x*.004-uTime*.05),.12+1.1*pow(.5+.5*sin(p.x*.035+p.y*.05-uBeat*1.5708),3.));
  if(uMode<3.5){ float up=.5+.5*sin(p.y*.16-uBeat*3.1416+id*6.); return vec4(showColor(p.y*.008+id+uBeat*.06),.35+.75*up*up+.4*beat); }
  return vec4(uB,.05+.5*exp(-4.*fract(uTime)));
}`;

const VERT = /* glsl */ `
attribute vec3 tint; attribute vec3 meta; // size, id, how much the show drives it
uniform float uScale,uMin; ${showGLSL}
varying vec3 vC; 
void main(){
  vec4 w=modelMatrix*vec4(position,1.); vec4 mv=viewMatrix*w;
  vec4 s=showAt(w.xyz,meta.y);
  float tw=.82+.18*sin(uTime*2.+meta.y*70.);
  vC=mix(tint*tw,s.rgb*(.25+s.a*1.2),meta.z)*mix(1.,uCity,step(.01,meta.z));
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
  build(map: THREE.Texture) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 3));
    g.setAttribute('meta', new THREE.Float32BufferAttribute(this.meta, 3));
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...show, uMap: { value: map }, uScale: { value: 400 }, uMin: { value: 1.5 } },
    });
    const pts = new THREE.Points(g, mat); pts.renderOrder = 3;
    trackTargetHeight(pts, mat);
    return pts;
  }
}
