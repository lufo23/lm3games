// Acabado de la imagen: color, resplandor de luces y sombras suaves en las esquinas.
// En celular solo se usa el color, que va dentro de cada material y no cuesta nada.
import * as THREE from 'three';
import { BlendFunction, BloomEffect, Effect, EffectComposer, EffectPass, RenderPass, SMAAEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

/** Curva de color del juego: contraste de cine, colores vivos, sombras frías y luces cálidas. */
const GRADE = `
vec3 lm3Grade(vec3 c){
  c *= 1.22;
  const mat3 A = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  vec3 v = A * (c / .6); v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081); c = clamp(B * v, 0., 1.);
  float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, 1.2);
  c = mix(c * vec3(.93,.98,1.1), c * vec3(1.045,1.01,.94), smoothstep(.03,.62,l));
  return clamp(c, 0., 1.);
}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE + '\nvec3 CustomToneMapping( vec3 color ) { return lm3Grade( color ); }');

class Finish extends Effect {
  constructor() {
    super('Finish', `${GRADE}
      void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ vec3 c = lm3Grade(i.rgb); vec2 d = uv - .5; c *= 1. - dot(d, d) * .42; o = vec4(c, i.a); }`, { blendFunction: BlendFunction.SRC });
  }
}

/** 0 = directo a pantalla, 1 = resplandor, 2 = resplandor y sombras de contacto. */
export type Tier = 0 | 1 | 2;
export class Post {
  tier: Tier = 0; private made?: EffectComposer; private madeTier: Tier = 0;
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.PerspectiveCamera) { r.toneMapping = THREE.CustomToneMapping; }
  private make() {
    this.made?.dispose(); const c = new EffectComposer(this.r, { frameBufferType: THREE.HalfFloatType, multisampling: 0 }), s = this.r.getSize(new THREE.Vector2()); c.addPass(new RenderPass(this.scene, this.cam));
    if (this.tier === 2) { const ao = new N8AOPostPass(this.scene, this.cam, s.x, s.y); Object.assign(ao.configuration, { aoRadius: 1.6, distanceFalloff: 0.8, intensity: 2.6, halfRes: true, depthAwareUpsampling: true, aoSamples: 10, denoiseSamples: 4, denoiseRadius: 8, gammaCorrection: false }); c.addPass(ao); }
    c.addPass(new EffectPass(this.cam, new SMAAEffect(), new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.95, luminanceSmoothing: 0.25, intensity: 0.75, radius: 0.72, levels: 6 }), new Finish()));
    c.setSize(s.x, s.y); this.made = c; this.madeTier = this.tier;
  }
  size() { if (this.made) { const s = this.r.getSize(new THREE.Vector2()); this.made.setSize(s.x, s.y); } }
  render() {
    if (!this.tier) { this.r.render(this.scene, this.cam); return; }
    if (!this.made || this.madeTier !== this.tier) this.make(); this.made!.render();
  }
}
