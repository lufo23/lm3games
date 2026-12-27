// Cielo, sol, luna, nubes y mar. Todo cambia con la hora del día.
import * as THREE from 'three';
import { COSTA } from './costa';
import { noiseTex, seaNormal, setNight } from './materials';

interface Key { h: number; sun: number; elev: number; az: number; col: string; top: string; hor: string; amb: number; night: number }
// az: 0 = +z (sur). El sol sale por el este (+x) y se pone en el mar (-x).
const KEYS: Key[] = [
  { h: 0, sun: 0.75, elev: 0.9, az: -0.6, col: '#8fb0ff', top: '#0a1230', hor: '#27375f', amb: 0.42, night: 1 },
  { h: 5.4, sun: 0.7, elev: 0.6, az: -0.9, col: '#8fb0ff', top: '#0f1a3d', hor: '#4a4f78', amb: 0.42, night: 1 },
  { h: 6.6, sun: 2.0, elev: 0.25, az: 1.3, col: '#ffb37a', top: '#4d83c6', hor: '#ffd0a0', amb: 0.6, night: 0.2 },
  { h: 8, sun: 3.3, elev: 0.62, az: 0.75, col: '#fff0d2', top: '#2f86dd', hor: '#cfeaf7', amb: 0.8, night: 0 },
  { h: 12, sun: 3.7, elev: 1.05, az: 0.25, col: '#fff8ea', top: '#2580dc', hor: '#c9e8f8', amb: 0.88, night: 0 },
  { h: 16.2, sun: 3.3, elev: 0.62, az: -0.8, col: '#ffe9c0', top: '#2f82d3', hor: '#ffe6c4', amb: 0.8, night: 0 },
  { h: 17.6, sun: 2.9, elev: 0.3, az: -1.12, col: '#ffb566', top: '#4a76bb', hor: '#ffc487', amb: 0.7, night: 0.25 },
  { h: 18.7, sun: 1.5, elev: 0.13, az: -1.3, col: '#ff8a55', top: '#38417e', hor: '#ff9a6a', amb: 0.52, night: 0.8 },
  { h: 19.6, sun: 0.7, elev: 0.75, az: -0.5, col: '#8fb0ff', top: '#101a42', hor: '#4b4a78', amb: 0.44, night: 1 },
  { h: 24, sun: 0.75, elev: 0.9, az: -0.6, col: '#8fb0ff', top: '#0a1230', hor: '#27375f', amb: 0.42, night: 1 },
];

export class Sky {
  sun = new THREE.DirectionalLight('#fff', 3);
  hemi = new THREE.HemisphereLight('#fff', '#8a8068', 1);
  dir = new THREE.Vector3();
  night = 0;
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** El mar se muda con el jugador a la Costa Verde. */ sea!: THREE.Mesh;
  private seaMat: THREE.MeshStandardMaterial;
  private pmrem: THREE.PMREMGenerator;
  private envScene = new THREE.Scene();
  private envDome: THREE.Mesh; private city: THREE.MeshBasicMaterial[] = [];
  private lastEnv = -9;
  private env?: THREE.WebGLRenderTarget;
  private col = { a: new THREE.Color(), b: new THREE.Color() };

  constructor(private scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, dir: { value: this.dir }, night: { value: 0 }, noise: { value: noiseTex }, t: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top,hor,sunC,dir; uniform float night,t; uniform sampler2D noise;
        float h3(vec3 p){ return fract(sin(dot(p, vec3(12.98,78.23,37.71)))*43758.54); }
        void main(){ vec3 n = normalize(d); float y = max(n.y,0.);
          vec3 c = mix(hor, top, pow(smoothstep(0.,.62,y),.62));
          float s = max(dot(n, normalize(dir)),0.);
          c += sunC * (pow(s, 7.)*.16 + pow(s, 60.)*.28) * (1.-night*.75);
          float disc = mix(smoothstep(.9986,.9991,s), smoothstep(.9992,.9995,s), night);
          c = mix(c, mix(vec3(1.8,1.6,1.25), vec3(1.25,1.3,1.4), night), disc);
          vec3 g = floor(n*190.); float st = step(.9975, h3(g)) * smoothstep(.06,.35,y) * smoothstep(.6,1.,night);
          c += st * .75;
          // Nubes: dos capas de manchas, blancas hacia el sol y del color del horizonte por debajo
          if (n.y > .015) { vec2 q = n.xz / (n.y + .16) * .085 + vec2(t, t * .35); float a = texture2D(noise, q).r * .62 + texture2D(noise, q * 2.7 + .31).r * .28 + texture2D(noise, q * 7.3).r * .1;
            float b = texture2D(noise, q + dir.xz * .012).r, m = smoothstep(.56, .8, a) * smoothstep(.015, .16, n.y), lum = clamp(.86 + (a - b) * 1.6 - smoothstep(.62, .95, a) * .28, .4, 1.25);
            vec3 cl = mix(mix(hor, vec3(1.), .62) * lum + sunC * pow(s, 5.) * .3, hor * .42 * lum, night); c = mix(c, cl, m * mix(.8, .45, night)); }
          gl_FragColor = vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), mat);
    this.dome.renderOrder = -1; this.dome.frustumCulled = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera; c.left = c.bottom = -46; c.right = c.top = 46; c.near = 1; c.far = 230;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.045;
    scene.add(this.dome, this.sun, this.sun.target, this.hemi);

    this.seaMat = new THREE.MeshStandardMaterial({ color: '#0f6f93', roughness: 0.12, metalness: 0.05, normalMap: seaNormal, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 2 });
    this.seaMat.onBeforeCompile = (q) => {
      q.uniforms.uNoise = { value: noiseTex };
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;').replace('#include <normal_fragment_maps>', `
        float far = smoothstep(230., 12., length(vViewPosition)); vec3 w1 = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1., w2 = texture2D(normalMap, vNormalMapUv.yx * .31 - vNormalMapUv * .12).xyz * 2. - 1., w3 = texture2D(normalMap, vNormalMapUv * 3.7).xyz * 2. - 1.;
        vec2 wv = (w1.xy * .5 + w2.xy * .8 + w3.xy * .3 * far) * normalScale * mix(.12, .8, far); normal = normalize(tbn * vec3(wv, 1.)); float crest = smoothstep(.35, .95, length(w1.xy + w2.xy) * texture2D(uNoise, vNormalMapUv * .9).r);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .16 + vec3(.5,.6,.62) * crest * far * .22 * diffuseColor.g;');
    };
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(520, 900), this.seaMat);
    sea.rotation.x = -Math.PI / 2; scene.add(sea); this.sea = sea; this.costa(false);

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envDome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), mat);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(49, 24), new THREE.MeshBasicMaterial({ color: '#77756a' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.5;
    this.envScene.add(this.envDome, floor);
    // Silueta de ciudad: les da a las lunas y a la pintura algo que reflejar
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, h = 4 + ((i * 37) % 13), m = new THREE.Mesh(new THREE.BoxGeometry(6, h, 6), new THREE.MeshBasicMaterial({ color: ['#6f6a66', '#8d8278', '#5a6470', '#a3937f'][i % 4] })); m.position.set(Math.cos(a) * 38, h / 2 - 1.5, Math.sin(a) * 38); m.rotation.y = -a; this.city.push(m.material); this.envScene.add(m); }
  }

  costa(on: boolean) { this.sea.position.set(on ? COSTA.x - 195 : -394, -2.2, on ? COSTA.z - 450 : 0); this.sea.scale.y = on ? 1.7 : 1; }

  set(hour: number) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= hour) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = THREE.MathUtils.clamp((hour - a.h) / (b.h - a.h), 0, 1), L = THREE.MathUtils.lerp;
    // Al cambiar entre sol y luna, la luz baja un momento para que no se note el salto
    const swap = (a.sun > 1) !== (b.sun > 1), half = swap && t > 0.5;
    const az = swap ? (half ? b.az : a.az) : L(a.az, b.az, t), el = swap ? (half ? b.elev : a.elev) : L(a.elev, b.elev, t);
    this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const { a: c1, b: c2 } = this.col, u = this.dome.material.uniforms;
    this.sun.color.lerpColors(c1.set(a.col), c2.set(b.col), t);
    this.sun.intensity = L(a.sun, b.sun, t) * (swap ? Math.abs(t - 0.5) * 2 : 1);
    u.top.value.lerpColors(c1.set(a.top), c2.set(b.top), t); u.hor.value.lerpColors(c1.set(a.hor), c2.set(b.hor), t); u.sunC.value.copy(this.sun.color);
    this.night = u.night.value = L(a.night, b.night, t);
    this.hemi.intensity = L(a.amb, b.amb, t) * (1.05 + this.night * 2.1); this.hemi.color.copy(u.top.value).lerp(c1.set('#fff6ea'), 0.8 - this.night * 0.25); this.hemi.groundColor.copy(u.hor.value).multiplyScalar(0.55);
    (this.scene.fog as THREE.Fog).color.copy(u.hor.value);
    setNight(this.night);
    if (Math.abs(hour - this.lastEnv) > 0.4) {
      this.lastEnv = hour; this.city.forEach((m, i) => m.color.set(['#6f6a66', '#8d8278', '#5a6470', '#a3937f'][i % 4]).multiplyScalar(1 - this.night * 0.85));
      const old = this.env; this.env = this.pmrem.fromScene(this.envScene, 0.03, 0.1, 100); this.scene.environment = this.env.texture; old?.dispose();
    }
    this.scene.environmentIntensity = 0.5 + this.night * 0.35;
  }

  /** La sombra sigue al jugador en pasos fijos para que no tiemble. */
  update(dt: number, focus: THREE.Vector3, cam: THREE.Vector3) {
    const s = 92 / this.sun.shadow.mapSize.x * 8;
    const fx = Math.round(focus.x / s) * s, fz = Math.round(focus.z / s) * s;
    this.sun.target.position.set(fx, 0, fz); this.sun.position.set(fx, 0, fz).addScaledVector(this.dir, 110);
    this.dome.position.set(cam.x, 0, cam.z);
    this.dome.material.uniforms.t.value += dt * 0.0011;
    seaNormal.offset.x += dt * 0.012; seaNormal.offset.y += dt * 0.007;
  }
}
