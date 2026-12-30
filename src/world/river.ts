import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { REFLECTED } from './kit';

/** The river mirrors only the city, sky and fireworks, then smears them downward the way moving water does. */
export function buildRiver(low: string, resolution: number) {
  const mesh = new Reflector(new THREE.PlaneGeometry(1800, 900), {
    textureWidth: resolution, textureHeight: resolution, multisample: 0, clipBias: 0.001,
    shader: {
      name: 'River',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uLow: { value: new THREE.Color(low) }, uFlashR: { value: new THREE.Color(0, 0, 0) } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 uLow,uFlashR; varying vec4 vUv; varying vec3 vW;
        float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
        float wave(vec2 p){ // the current runs left to right
          p.x-=uTime*1.6; return n(p*vec2(.10,.34))*.55+n(p*vec2(.27,.9)+uTime*.12)*.3+n(p*vec2(.8,2.3)-uTime*.3)*.15; }
        void main(){
          vec2 uv=vUv.xy/vUv.w; float dist=length(vW-cameraPosition);
          float e=.35, w0=wave(vW.xz), dx=wave(vW.xz+vec2(e,0.))-w0, dz=wave(vW.xz+vec2(0.,e))-w0;
          float k=1./(1.+dist*.012);
          vec2 off=vec2(dx*.10,dz*.34)*k;
          float s=.028*k+.006; vec3 c=vec3(0.);
          for(int i=0;i<6;i++){ float t=(float(i)-1.5)/3.; c+=texture2D(tDiffuse,clamp(uv+off+vec2(dx*.05*t,t*s),.001,.999)).rgb*(i==0||i==5?.10:.20); }
          vec3 v=normalize(cameraPosition-vW); float fr=.34+.62*pow(1.-max(v.y,0.),4.);
          vec3 deep=vec3(.002,.008,.014);
          vec3 col=mix(deep,c,fr);
          col+=c*smoothstep(.02,.10,dz)*.35*k;
          col+=uFlashR*(.006+.03*smoothstep(.55,.8,w0));
          col=mix(col,uLow*.42,smoothstep(330.,800.,dist)*.8);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    },
  });
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -1.6, -449);
  const hook = mesh as unknown as { getReflectionCamera(c: THREE.Camera): THREE.Camera }, make = hook.getReflectionCamera.bind(mesh);
  hook.getReflectionCamera = c => { const r = make(c); r.layers.set(REFLECTED); return r; };
  const u = (mesh.material as THREE.ShaderMaterial).uniforms;
  return { mesh, update(t: number, flash: THREE.Color) { u.uTime.value = t; u.uFlashR.value.copy(flash); } };
}
