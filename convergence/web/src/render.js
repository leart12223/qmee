// Renderer: toon (cel) shading, inverted-hull ink outlines, and a post pass for
// impact frames, speed lines, chromatic punch, release colour grading and paper grain.
import * as THREE from 'three';

export const R = {};

const gradCache = {};
export function toonGradient(steps = 3) {
  if (gradCache[steps]) return gradCache[steps];
  // 2 or 3 tone hard ramp (deep shadow, shadow, lit)
  const data = steps === 2 ? new Uint8Array([150, 255]) : new Uint8Array([120, 185, 255]);
  const t = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return (gradCache[steps] = t);
}

const matCache = new Map();
export function toonMat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.unique && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(opts.steps || 2), ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.emissiveIntensity ?? 1 } : {}), transparent: !!opts.transparent, opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide });
  // Reiatsu rim light, injected into the toon shader
  m.userData.rim = { value: new THREE.Color(opts.rim || '#000000') };
  m.userData.rimStrength = { value: opts.rimStrength || 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = m.userData.rim;
    sh.uniforms.rimStrength = m.userData.rimStrength;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor; uniform float rimStrength;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float rimF = 1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0);
        float rimEdge = smoothstep(0.66, 0.72, rimF);
        float up = clamp(normalize(vNormal).y * 0.5 + 0.6, 0.0, 1.0);
        gl_FragColor.rgb += vec3(1.0, 0.93, 0.85) * rimEdge * 0.22 * up;
        gl_FragColor.rgb += rimColor * rimEdge * rimStrength;`);
  };
  if (!opts.unique) matCache.set(key, m);
  return m;
}

const outlineMat = new THREE.ShaderMaterial({
  uniforms: { width: { value: 0.03 }, color: { value: new THREE.Color('#140c14') } },
  vertexShader: `uniform float width;
    #include <common>
    #include <skinning_pars_vertex>
    void main(){
      #include <skinbase_vertex>
      #include <begin_vertex>
      #include <beginnormal_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
      vec3 n = normalize(normalMatrix * objectNormal);
      float d = clamp(-mv.z / 5.0, 0.7, 3.2);
      mv.xyz += n * width * d;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform vec3 color; void main(){ gl_FragColor = vec4(color, 1.0); }`,
  side: THREE.BackSide,
});
export function outlineMaterial(width = 0.03) {
  const m = outlineMat.clone();
  m.uniforms.width.value = width;
  return m;
}

// Add an inverted-hull outline to every mesh under obj (skips flagged meshes).
export function addOutlines(obj, width = 0.03) {
  const list = [];
  obj.traverse((o) => { if ((o.isMesh || o.isSkinnedMesh) && !o.userData.noOutline && !o.userData.isOutline) list.push(o); });
  for (const o of list) {
    let line;
    if (o.isSkinnedMesh) {
      line = new THREE.SkinnedMesh(o.geometry, outlineMaterial(width));
      line.bind(o.skeleton, o.bindMatrix);
    } else line = new THREE.Mesh(o.geometry, outlineMaterial(width));
    line.userData.isOutline = true;
    line.castShadow = false;
    line.raycast = () => {};
    o.add(line);
  }
}

const postFrag = `
uniform sampler2D tDiffuse; uniform float time; uniform float impact; uniform float invert;
uniform float speed; uniform vec2 focus; uniform float chroma; uniform vec3 grade; uniform float gradeAmt;
uniform float aspect; uniform float grain; uniform float mono; uniform float vignette; uniform float bloom; uniform float saturation;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec2 uv = vUv;
  vec3 c;
  if (chroma > 0.0) {
    vec2 dir = (uv - 0.5) * chroma * 0.012;
    c = vec3(texture2D(tDiffuse, uv + dir).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir).b);
  } else c = texture2D(tDiffuse, uv).rgb;
  // cheap bloom: bright-pass over two rings of taps (glows, reiatsu, lamps, cero)
  vec3 bl = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7854 + 0.39;
    vec2 o = vec2(cos(a), sin(a) * aspect) * 0.006;
    vec3 s1 = texture2D(tDiffuse, uv + o).rgb; vec3 s2 = texture2D(tDiffuse, uv + o * 2.6).rgb;
    float c1 = max(s1.r, max(s1.g, s1.b)) - min(s1.r, min(s1.g, s1.b));
    float c2 = max(s2.r, max(s2.g, s2.b)) - min(s2.r, min(s2.g, s2.b));
    bl += max(s1 - 0.45, 0.0) * smoothstep(0.25, 0.55, c1) + max(s2 - 0.45, 0.0) * smoothstep(0.25, 0.55, c2) * 0.6;
  }
  c += bl * bloom / 8.0;
  // anime grade: saturation + gentle S-curve
  c = min(c, vec3(1.0));
  float l0 = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l0), c, saturation);
  c = clamp(mix(vec3(l0), c, 1.0), 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);
  // colour grade (release domains, hueco mundo, hell)
  c = mix(c, c * grade * 1.4, gradeAmt);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  if (mono > 0.0) c = mix(c, vec3(lum), mono);
  // speed lines (polar)
  if (speed > 0.0) {
    vec2 p = uv - focus; p.x *= aspect;
    float ang = atan(p.y, p.x); float r = length(p);
    float n = hash(vec2(floor(ang * 90.0), floor(time * 18.0)));
    float line = step(0.86, n) * smoothstep(0.18, 0.75, r);
    c = mix(c, vec3(1.0), line * speed * 0.85);
  }
  // manga impact frame: hard threshold to black/white
  if (impact > 0.0) {
    float bw = step(0.33, lum);
    vec3 ink = vec3(bw);
    if (invert > 0.5) ink = 1.0 - ink;
    c = mix(c, ink, impact);
  }
  // paper grain + vignette
  c += (hash(uv * 900.0 + time) - 0.5) * grain;
  vec2 vv = uv - 0.5; c *= 1.0 - dot(vv, vv) * vignette;
  // linear -> sRGB (the scene is rendered linear into the render target)
  c = clamp(c, 0.0, 1.0);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  gl_FragColor = vec4(c, 1.0);
}`;

export function initRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap; // hard anime shadows
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
  const post = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rt.texture }, time: { value: 0 }, impact: { value: 0 }, invert: { value: 0 }, speed: { value: 0 },
      focus: { value: new THREE.Vector2(0.5, 0.5) }, chroma: { value: 0 }, grade: { value: new THREE.Color(1, 1, 1) }, gradeAmt: { value: 0 },
      aspect: { value: 1 }, grain: { value: 0.012 }, mono: { value: 0 }, vignette: { value: 0.55 }, bloom: { value: 1.3 }, saturation: { value: 1.32 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: postFrag, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post);
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  Object.assign(R, { renderer, scene, camera, rt, post, postScene, postCam, canvas });
  const resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    const pr = renderer.getPixelRatio();
    rt.setSize(Math.floor(w * pr), Math.floor(h * pr));
    camera.aspect = w / h; camera.updateProjectionMatrix();
    post.uniforms.aspect.value = w / h;
  };
  addEventListener('resize', resize); resize();
  return R;
}

export function renderFrame(t) {
  const { renderer, scene, camera, rt, post, postScene, postCam } = R;
  post.uniforms.time.value = t;
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

// ---- screen effect state, decayed each frame by fxUpdate ----
export const FX = { impactT: 0, speed: 0, speedTarget: 0, chroma: 0, shake: 0, mono: 0, monoTarget: 0, gradeAmt: 0, gradeTarget: 0, grade: new THREE.Color(1, 1, 1) };
export function impactFrame(frames = 4) { FX.impactT = Math.max(FX.impactT, frames); FX.chroma = 3; }
export function shake(a) { FX.shake = Math.max(FX.shake, a); }
export function fxUpdate(dt) {
  const u = R.post.uniforms;
  if (FX.impactT > 0) {
    const f = FX.impactT;
    u.impact.value = f > 1 ? 1 : 0;
    u.invert.value = Math.floor(f) % 2 === 1 && f < 3 ? 1 : 0;
    FX.impactT -= dt * 60;
  } else { u.impact.value = 0; u.invert.value = 0; }
  FX.speed += (FX.speedTarget - FX.speed) * Math.min(1, dt * 8);
  u.speed.value = FX.speed;
  FX.chroma = Math.max(0, FX.chroma - dt * 12); u.chroma.value = FX.chroma;
  FX.mono += (FX.monoTarget - FX.mono) * Math.min(1, dt * 6); u.mono.value = FX.mono;
  FX.gradeAmt += (FX.gradeTarget - FX.gradeAmt) * Math.min(1, dt * 3); u.gradeAmt.value = FX.gradeAmt;
  u.grade.value.copy(FX.grade);
  FX.shake = Math.max(0, FX.shake - dt * 3);
}
