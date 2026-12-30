import * as THREE from 'three';
import type { EventTheme } from '../events/types';
import { Bulbs, TURN, show, showGLSL } from './lights';
import { glowTexture, reflected, rng } from './kit';

export function buildSky(theme: EventTheme) {
  const group = new THREE.Group();
  const c = (s: string) => ({ value: new THREE.Color(s) });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...show, uTop: c(theme.sky.top), uMid: c(theme.sky.mid), uLow: c(theme.sky.low), uGlow: c(theme.sky.glow) },
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `${showGLSL}
      uniform vec3 uTop,uMid,uLow,uGlow; varying vec3 vP;
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
      void main(){
        vec3 d=normalize(vP); float h=max(d.y,0.);
        float city=pow(max(.5-.5*d.z/max(length(d.xz),.001),0.),2.5);
        vec3 col=mix(uMid,uTop,smoothstep(.05,.62,h));
        col=mix(col,uLow,exp(-h*9.)*(.10+.80*city)*(.25+.75*uCity));
        col+=uGlow*exp(-h*19.)*city*.45*uCity;
        vec2 q=d.xz/(d.y+.22); float cl=n(q*2.+uTime*.006)*.55+n(q*4.7-uTime*.004)*.3+n(q*11.)*.15;
        cl=smoothstep(.5,.85,cl)*smoothstep(.02,.2,h)*(1.-smoothstep(.45,.8,h));
        col+=cl*uMid*.35;
        col+=uFlash*(.012+.05*city)*exp(-h*3.)*(.5+cl);
        gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/1400.,1.);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false;
  group.add(dome);

  const r = rng(11), stars = new Bulbs();
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2, h = 0.16 + r() * 0.84, k = Math.sqrt(1 - h * h) * 850;
    stars.add([Math.cos(a) * k, h * 850, Math.sin(a) * k], r() > 0.8 ? '#ffe2c2' : '#cfe8f2', 1.5 + r() * r() * 5);
  }
  const s = stars.build(glowTexture(), TURN.always); s.renderOrder = -9; s.frustumCulled = false;
  group.add(s);
  return reflected(group);
}
