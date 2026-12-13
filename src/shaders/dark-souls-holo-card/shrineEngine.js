// Verified ThreeUI Candlelit Sword Shrine renderer adapted for transparent Edunova backdrop
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { buildGreatsword } from "./greatsword";
import { SHRINE_ASSET_MAP } from "./shrineAssets";

let REF, CAM, VFOV, TEX, loader, DET2, P, fade, lerp;

function R(px, py, z = 0) {
  const d = CAM.z - z;
  return new THREE.Vector3(CAM.x + (px - REF.cx) / REF.f * d, CAM.y - (py - REF.cy) / REF.f * d, z);
}
function assetURL(p) {
  if (SHRINE_ASSET_MAP[p]) return SHRINE_ASSET_MAP[p];
  const A = globalThis.__SHRINE_ASSETS;
  if (A && A[p]) return A[p];
  return p;
}
function tex(url, { srgb = true, repeat = 1, aniso = 8 } = {}) {
  return new Promise((res) => {
    loader.load(assetURL(url), (bmp) => {
      const t = new THREE.Texture(bmp);
      t.flipY = false;
      t.needsUpdate = true;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.anisotropy = aniso;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      res(t);
    }, void 0, () => {
      console.warn("texture failed", url);
      res(null);
    });
  });
}
function worldUV(geo, scale = 1, offset = [0, 0, 0]) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + offset[0], y = p.getY(i) + offset[1], z = p.getZ(i) + offset[2];
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) {
      u = x;
      v = z;
    } else if (ax >= az) {
      u = z;
      v = y;
    } else {
      u = x;
      v = y;
    }
    uv[i * 2] = u / scale;
    uv[i * 2 + 1] = v / scale;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}
async function loadGLB(url) {
  const LM = THREE.DefaultLoadingManager;
  LM.itemStart(url);
  let buf2;
  try {
    const res = await fetch(assetURL(url));
    if (!res.ok) throw new Error("asset " + url + " " + res.status);
    buf2 = await res.arrayBuffer();
  } finally {
    LM.itemEnd(url);
  }
  const dv = new DataView(buf2);
  let off = 12, json = null, bin = null;
  while (off < buf2.byteLength) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    const chunk = buf2.slice(off + 8, off + 8 + len);
    if (type === 1313821514) json = JSON.parse(new TextDecoder().decode(chunk));
    else if (type === 5130562) bin = chunk;
    off += 8 + len;
  }
  const images = await Promise.all((json.images || []).map(async (im) => {
    const bv = json.bufferViews[im.bufferView];
    const bytes = new Uint8Array(bin, bv.byteOffset || 0, bv.byteLength);
    return createImageBitmap(new Blob([bytes], { type: im.mimeType }), { imageOrientation: "none" });
  }));
  const texSource = (ti) => {
    const t = json.textures[ti];
    return t.source ?? t.extensions?.EXT_texture_webp?.source ?? t.extensions?.EXT_texture_avif?.source;
  };
  const maps = (json.materials || []).map((m) => {
    const pbr = m.pbrMetallicRoughness || {};
    const o = {
      base: pbr.baseColorTexture ? images[texSource(pbr.baseColorTexture.index)] : null,
      orm: pbr.metallicRoughnessTexture ? images[texSource(pbr.metallicRoughnessTexture.index)] : null,
      normal: m.normalTexture ? images[texSource(m.normalTexture.index)] : null
    };
    delete pbr.baseColorTexture;
    delete pbr.metallicRoughnessTexture;
    delete m.normalTexture;
    delete m.occlusionTexture;
    delete m.emissiveTexture;
    return o;
  });
  delete json.images;
  delete json.textures;
  delete json.samplers;
  if (json.extensionsUsed) json.extensionsUsed = json.extensionsUsed.filter((e) => !e.startsWith("EXT_texture"));
  if (json.extensionsRequired) json.extensionsRequired = json.extensionsRequired.filter((e) => !e.startsWith("EXT_texture"));
  let js = new TextEncoder().encode(JSON.stringify(json));
  const jpad = (4 - js.length % 4) % 4;
  const jsonChunk = new Uint8Array(js.length + jpad);
  jsonChunk.set(js);
  jsonChunk.fill(32, js.length);
  const binLen = bin ? bin.byteLength : 0;
  const total = 12 + 8 + jsonChunk.length + (bin ? 8 + binLen : 0);
  const out = new ArrayBuffer(total), odv = new DataView(out), u8 = new Uint8Array(out);
  odv.setUint32(0, 1179937895, true);
  odv.setUint32(4, 2, true);
  odv.setUint32(8, total, true);
  odv.setUint32(12, jsonChunk.length, true);
  odv.setUint32(16, 1313821514, true);
  u8.set(jsonChunk, 20);
  if (bin) {
    const o2 = 20 + jsonChunk.length;
    odv.setUint32(o2, binLen, true);
    odv.setUint32(o2 + 4, 5130562, true);
    u8.set(new Uint8Array(bin), o2 + 8);
  }
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out, "");
  const mk = (bmp, srgb) => {
    if (!bmp) return null;
    const t = new THREE.Texture(bmp);
    t.flipY = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    for (const name of Object.keys(g.attributes)) {
      const a = g.attributes[name];
      if (!a.normalized && a.array instanceof Float32Array) continue;
      const out2 = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out2[i * a.itemSize + c] = a.getComponent(i, c);
      g.setAttribute(name, new THREE.BufferAttribute(out2, a.itemSize));
    }
  });
  let mi = 0;
  const done = /* @__PURE__ */ new Map();
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (done.has(m)) return;
    const idx = (gltf.parser.json.materials || []).findIndex((_, i) => gltf.parser.associations.get(m)?.materials === i);
    const set = maps[idx >= 0 ? idx : mi++] || {};
    done.set(m, true);
    m.map = mk(set.base, true);
    const orm = mk(set.orm, false);
    m.roughnessMap = orm;
    m.metalnessMap = orm;
    m.normalMap = mk(set.normal, false);
    m.needsUpdate = true;
  });
  return gltf.scene;
}
function withDetail(m, { k = 1, scale = 5.5, albedo = 0.55, far = 0.35, bump = 1.4 } = {}) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    Object.assign(sh.uniforms, { tDetN: { value: TEX.bark_n }, tDetC: { value: TEX.bark_c }, uDetK: { value: k }, uDetS: { value: scale }, uDetA: { value: albedo }, uDetFar: { value: far }, uDetB: { value: bump }, uDet2: DET2 });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vDW; varying vec3 vDN;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvDW = (modelMatrix * vec4(transformed, 1.0)).xyz; vDN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vDW; varying vec3 vDN; uniform sampler2D tDetN, tDetC; uniform float uDetK, uDetS, uDetA, uDetFar, uDetB, uDet2;
      vec3 detW(){ vec3 an = pow(abs(normalize(vDN)), vec3(4.0)); return an / (an.x + an.y + an.z); }
      // (the camera sits ~9.5 m out: the detail holds there, it only thins far beyond)
      float detFade(){ return uDetK * mix(1.0, max(uDetFar, 0.85), smoothstep(12.0, 30.0, length(vDW - cameraPosition))); }`).replace("#include <map_fragment>", `#include <map_fragment>
      { vec3 w = detW(); vec2 sx = vDW.zy * vec2(uDetS, uDetS * 0.45), sy = vDW.xz * uDetS, sz = vDW.xy * vec2(uDetS, uDetS * 0.45);
        float g = dot(vec3(dot(texture2D(tDetC, sx).rgb, vec3(0.333)), dot(texture2D(tDetC, sy).rgb, vec3(0.333)), dot(texture2D(tDetC, sz).rgb, vec3(0.333))), w);
        // and a finer octave (2.9x), rotated, so the surface has grain down to the pixel
        float g2 = 0.5;
        // (the fine octave reads one projection, the dominant one: a third of the taps)
        if (uDet2 > 0.5) { mat2 rr = mat2(0.8, -0.6, 0.6, 0.8);
          vec2 sd = w.x > w.y && w.x > w.z ? sx + 0.37 : w.y > w.z ? sy + 0.61 : sz + 0.13;
          g2 = dot(texture2D(tDetC, rr * sd * 2.9).rgb, vec3(0.333)); }
        diffuseColor.rgb *= mix(1.0, (0.45 + 0.85 * g) * (0.72 + 0.56 * g2), uDetA * detFade()); }`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec3 w = detW(); vec2 sx = vDW.zy * vec2(uDetS, uDetS * 0.45), sy = vDW.xz * uDetS, sz = vDW.xy * vec2(uDetS, uDetS * 0.45);
        vec2 nx = texture2D(tDetN, sx).xy * 2.0 - 1.0, ny = texture2D(tDetN, sy).xy * 2.0 - 1.0, nz = texture2D(tDetN, sz).xy * 2.0 - 1.0;
        vec3 dW = w.x * vec3(0.0, nx.y, nx.x) + w.y * vec3(ny.x, 0.0, ny.y) + w.z * vec3(nz.x, nz.y, 0.0);
        if (uDet2 > 0.5) { mat2 rr = mat2(0.8, -0.6, 0.6, 0.8);
          bool ax = w.x > w.y && w.x > w.z, ay = !ax && w.y > w.z;
          vec2 m2 = texture2D(tDetN, rr * (ax ? sx + 0.37 : ay ? sy + 0.61 : sz + 0.13) * 2.9).xy * 2.0 - 1.0;
          dW += (ax ? vec3(0.0, m2.y, m2.x) : ay ? vec3(m2.x, 0.0, m2.y) : vec3(m2.x, m2.y, 0.0)) * 0.6; }
        normal = normalize(normal + (viewMatrix * vec4(dW, 0.0)).xyz * uDetB * detFade()); }`);
  };
  m.customProgramCacheKey = () => pk + "|det2" + k + scale + albedo + far + bump;
  m.needsUpdate = true;
  return m;
}
function rng2(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = s + 1831565813 >>> 0;
    let t = s;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function grad(h, x, y, z) {
  const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}
function noise3(x, y, z) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z2 = Math.floor(z) & 255;
  x -= Math.floor(x);
  y -= Math.floor(y);
  z -= Math.floor(z);
  const u = fade(x), v = fade(y), w = fade(z);
  const A = P[X] + Y, AA = P[A] + Z2, AB = P[A + 1] + Z2, B = P[X + 1] + Y, BA = P[B] + Z2, BB = P[B + 1] + Z2;
  return lerp(
    lerp(lerp(grad(P[AA] & 15, x, y, z), grad(P[BA] & 15, x - 1, y, z), u), lerp(grad(P[AB] & 15, x, y - 1, z), grad(P[BB] & 15, x - 1, y - 1, z), u), v),
    lerp(lerp(grad(P[AA + 1] & 15, x, y, z - 1), grad(P[BA + 1] & 15, x - 1, y, z - 1), u), lerp(grad(P[AB + 1] & 15, x, y - 1, z - 1), grad(P[BB + 1] & 15, x - 1, y - 1, z - 1), u), v),
    w
  );
}
function fbm3(x, y, z, oct = 4) {
  let a = 0, f = 1, s = 0.5;
  for (let i = 0; i < oct; i++) {
    a += s * noise3(x * f, y * f, z * f);
    f *= 2.03;
    s *= 0.5;
  }
  return a;
}
function createPost(renderer2) {
  const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const qScene = new THREE.Scene();
  qScene.add(quad);
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat2 = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const hf = (w, h) => new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), { type: THREE.HalfFloatType, depthBuffer: false, samples: 0 });
  const M = {
    bright: mat2(`varying vec2 vUv; uniform sampler2D tC; uniform float uTh, uKnee;
      void main(){ vec3 c = texture2D(tC, vUv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0); c = min(c, vec3(80.0)); float l = max(c.r, max(c.g, c.b));
        float s = clamp(l - uTh + uKnee, 0.0, 2.0*uKnee); s = s*s/(4.0*uKnee + 1e-4);
        float w = max(s, l - uTh) / max(l, 1e-4); gl_FragColor = vec4(min(c*w, vec3(64.0)), 1.0); }`, { tC: { value: null }, uTh: { value: 1 }, uKnee: { value: 0.5 } }),
    down: mat2(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uTx;
      vec3 f(vec2 uv){ vec3 c = texture2D(tC, uv).rgb; return (any(isnan(c)) || any(isinf(c))) ? vec3(0.0) : min(c, vec3(200.0)); }
      void main(){ vec3 s = f(vUv)*4.0;
        s += f(vUv + uTx*vec2(-1,-1)) + f(vUv + uTx*vec2(1,-1)) + f(vUv + uTx*vec2(-1,1)) + f(vUv + uTx*vec2(1,1));
        gl_FragColor = vec4(s/8.0, 1.0); }`, { tC: { value: null }, uTx: { value: new THREE.Vector2() } }),
    up: mat2(`varying vec2 vUv; uniform sampler2D tC, tAdd; uniform vec2 uTx; uniform float uAddK;
      void main(){ vec3 s = vec3(0.0);
        s += texture2D(tC, vUv + uTx*vec2(-2,0)).rgb + texture2D(tC, vUv + uTx*vec2(2,0)).rgb + texture2D(tC, vUv + uTx*vec2(0,-2)).rgb + texture2D(tC, vUv + uTx*vec2(0,2)).rgb;
        s += (texture2D(tC, vUv + uTx*vec2(-1,-1)).rgb + texture2D(tC, vUv + uTx*vec2(1,-1)).rgb + texture2D(tC, vUv + uTx*vec2(-1,1)).rgb + texture2D(tC, vUv + uTx*vec2(1,1)).rgb)*2.0;
        gl_FragColor = vec4(s/12.0 + texture2D(tAdd, vUv).rgb*uAddK, 1.0); }`, { tC: { value: null }, tAdd: { value: null }, uTx: { value: new THREE.Vector2() }, uAddK: { value: 1 } }),
    ao: mat2(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 uInvProj, uProj; uniform float uRadius, uIntensity, uBias; uniform vec2 uRes;
      vec3 vpos(vec2 uv){ float d = texture2D(tD, uv).x; vec4 p = uInvProj * vec4(uv*2.0-1.0, d*2.0-1.0, 1.0); return p.xyz/p.w; }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        float d0 = texture2D(tD, vUv).x; if (d0 > 0.99995 || d0 <= 0.0) { gl_FragColor = vec4(1.0); return; }   // (sky, or under the card)
        vec3 P = vpos(vUv);
        vec3 N = normalize(cross(dFdx(P), dFdy(P)));
        float sr = uRadius * uProj[1][1] / max(-P.z, 0.1) * 0.5;
        sr = min(sr, 0.1);
        float occ = 0.0, ang = h(vUv * uRes) * 6.2832;
        for (int i = 0; i < 16; i++) {
          float t = (float(i) + 0.5) / 16.0;
          float a = ang + t * 37.7;
          vec2 o = vec2(cos(a), sin(a)) * sr * t;
          vec3 Q = vpos(vUv + o) - P;
          float vv = dot(Q, Q), vn = dot(Q, N);
          occ += max(0.0, vn - uBias * (-P.z) * 0.01) / (vv + 0.02) * smoothstep(uRadius * 3.0, uRadius, sqrt(vv));
        }
        float ao = clamp(1.0 - uIntensity * occ / 16.0, 0.0, 1.0);
        gl_FragColor = vec4(vec3(ao), 1.0);
      }`, { tD: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uRadius: { value: 0.5 }, uIntensity: { value: 1.2 }, uBias: { value: 0.6 }, uRes: { value: new THREE.Vector2() } }),
    aoBlur: mat2(`varying vec2 vUv; uniform sampler2D tA, tD; uniform vec2 uTx, uDir; uniform float uNear, uFar;
      float lz(float d){ float z = d*2.0-1.0; return 2.0*uNear*uFar/(uFar+uNear - z*(uFar-uNear)); }
      void main(){ float z0 = lz(texture2D(tD, vUv).x); float s = 0.0, w = 0.0;
        for (int i = -3; i <= 3; i++) { vec2 uv = vUv + uDir * uTx * float(i) * 1.5; float z = lz(texture2D(tD, uv).x);
          float k = exp(-float(i*i) / 8.0) * exp(-abs(z - z0) / (0.05 * z0 + 0.02)); s += texture2D(tA, uv).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / max(w, 1e-4)), 1.0); }`, { tA: { value: null }, tD: { value: null }, uTx: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) }, uNear: { value: 0.1 }, uFar: { value: 100 } }),
    vol: mat2(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos; uniform float uTime;
      uniform vec4 uVol; uniform vec3 uVolY; uniform vec2 uFog; uniform vec4 uFogC; uniform vec3 uFogCol;
      float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float d = texture2D(tD, vUv).x;
        vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); float tmax = d > 0.99995 ? 1e4 : length(vp.xyz / vp.w);
        vec4 fp = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        vec3 rd = normalize((uCamWorld * vec4(normalize(fp.xyz / fp.w), 0.0)).xyz), ro = uCamPos;
        // low blue-grey ground fog pooled round the shrine: 8 jittered samples through the slab below 0.55 m
        vec3 fogL = vec3(0.0); float Tf = 1.0;
        if (uFog.x > 0.0 && rd.y < -1e-3) {
          float fa = max((0.55 - ro.y) / rd.y, 0.0), fb = min(tmax, 40.0);
          if (fb > fa) { float fdt = (fb - fa) / 8.0, fj = h13(vec3(gl_FragCoord.yx, uTime * 37.0));
            for (int i = 0; i < 8; i++) { vec3 p = ro + rd * (fa + (float(i) + fj) * fdt);
              vec2 q = (p.xz - uFogC.xy) / uFogC.zw; float d = uFog.x * exp(-max(p.y, 0.0) / uFog.y) * exp(-dot(q, q)) * (0.6 + 0.8 * vn(p * vec3(2.2, 5.0, 2.2) + vec3(uTime * 0.05, 0.0, 0.0)));
              fogL += Tf * d * fdt * uFogCol; Tf *= exp(-d * fdt); } } }
        vec2 o = ro.xz - uVol.xy, dd = rd.xz; float a = dot(dd, dd), b = 2.0 * dot(o, dd), c = dot(o, o) - uVol.z * uVol.z, disc = b * b - 4.0 * a * c;
        if (disc <= 0.0 || a < 1e-6) { gl_FragColor = vec4(fogL, Tf); return; }
        float sq = sqrt(disc), t0 = max((-b - sq) / (2.0 * a), 0.0), t1 = min((-b + sq) / (2.0 * a), tmax);
        if (abs(rd.y) > 1e-4) { float ta = (uVolY.x - ro.y) / rd.y, tb = (uVolY.y - ro.y) / rd.y; t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb)); }
        if (t1 <= t0) { gl_FragColor = vec4(fogL, Tf); return; }
        const int N = 22; float dt = (t1 - t0) / float(N), jit = h13(vec3(gl_FragCoord.xy, uTime * 60.0)), T = 1.0, L = 0.0;
        for (int i = 0; i < N; i++) {
          vec3 p = ro + rd * (t0 + (float(i) + jit) * dt);
          float h = p.y - uVolY.x; vec2 q = p.xz - uVol.xy + vec2(0.07 * sin(h * 5.0 + uTime * 0.4) + 0.06 * (vn(p * 3.0 + uTime * 0.1) - 0.5), -0.34 * smoothstep(0.9, 1.5, h)); float r2 = dot(q, q);
          float sig = mix(0.3, 0.2, smoothstep(0.3, 1.3, h));                               // a tall column
          // thin over the basin, thickest halfway up the column (reference: brightest y 380-480 px)
          float prof = (0.18 + 0.82 * smoothstep(0.25, 0.7, h)) * smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(1.45, 1.85, h));
          float n = vn(p * vec3(15.0, 1.1, 15.0) + vec3(0.0, uTime * 0.35, 0.0)) * 0.65 + vn(p * vec3(34.0, 3.0, 34.0) + vec3(0.0, uTime * 0.8, 0.0)) * 0.35;
          float bill = vn(p * 2.4 - vec3(0.0, uTime * 0.07, 0.0));
          float dens = exp(-r2 / (sig * sig)) * prof * (0.06 + 1.9 * n * n * n) * (0.5 + 0.9 * bill);
          dens += exp(-pow(h / 0.05, 2.0)) * exp(-r2 / 0.1) * 0.15;                        // a little glow pooling where the blade enters
          L += T * dens * dt; T *= exp(-dens * dt * uVolY.z);
        }
        gl_FragColor = vec4(L * uVol.w * vec3(1.0, 0.8, 0.56) * Tf + fogL, T * Tf);
      }`, {
      tD: { value: null },
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uTime: { value: 0 },
      uVol: { value: new THREE.Vector4() },
      uVolY: { value: new THREE.Vector3() },
      uFog: { value: new THREE.Vector2(0, 0.2) },
      uFogC: { value: new THREE.Vector4(0, 0, 1, 1) },
      uFogCol: { value: new THREE.Vector3(0.05, 0.055, 0.068) }
    }),
    // Background depth of field. The blur chain carries (colour*coc, coc) and the
    // composite divides it back out, so the in-focus sculpture never smears a halo
    // into the blurred plaza behind it.
    dofPre: mat2(`varying vec2 vUv; uniform sampler2D tC, tD; uniform float uNear, uFar, uFD, uFB, uFF;
      float lz(float d){ float z = d*2.0-1.0; return 2.0*uNear*uFar/(uFar+uNear - z*(uFar-uNear)); }
      void main(){ float d = texture2D(tD, vUv).x; float z = lz(d);
        float k = d > 0.99995 ? 1.0 : max(smoothstep(uFD + 0.35, uFD + uFB, z), 0.75 * smoothstep(uFD - 0.9, uFD - 0.9 - uFF, z));
        vec3 c = texture2D(tC, vUv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0); c = min(c, vec3(24.0));
        gl_FragColor = vec4(c * k, k); }`, { tC: { value: null }, tD: { value: null }, uNear: { value: 0.1 }, uFar: { value: 100 }, uFD: { value: 8 }, uFB: { value: 3 }, uFF: { value: 3 } }),
    // The bokeh gathers 40 samples a pixel over a disc up to ~36 px across. It used to
    // read them from the full-resolution colour and depth (80 scattered fetches from
    // 5 MP targets); now a prepass boils each 4x4 block down to one texel first:
    // the mean colour and circle of confusion of its out-of-focus quarters only (so
    // the sharp sculpture never leaks into the blur round it), read unfiltered.
    bokPre: mat2(`varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 uTx; uniform float uNear, uFar, uFD, uFR, uK, uMaxR;
      float lz(float d){ float z = d*2.0-1.0; return 2.0*uNear*uFar/(uFar+uNear - z*(uFar-uNear)); }
      float coc(vec2 uv){ float d = texture2D(tD, uv).x; if (d > 0.99995) return 1.0; float z = lz(d);
        return clamp(max(abs(z - uFD) - uFR, 0.0) / z * uK, 0.0, 1.0); }
      // (clamped low: a lone HDR spike, like a highlight on the guard's edge, would
      // otherwise be scattered by the spiral into a spray of dots)
      vec3 col(vec2 uv){ vec3 c = texture2D(tC, uv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0); float l = max(c.r, max(c.g, c.b)); return c * min(1.0, 1.3 / max(l, 1e-4)); }
      void main(){
        vec3 acc = vec3(0.0); float cs = 0.0, w = 0.0;
        // four texel centres of the 4x4 block on a rotated grid, colour and depth from the
        // same texel (a tap between texels blended the sculpture's colour into the blur)
        const vec2 G0 = vec2(-1.5, -0.5), G1 = vec2(0.5, -1.5), G2 = vec2(1.5, 0.5), G3 = vec2(-0.5, 1.5);
        for (int i = 0; i < 4; i++) {
          vec2 uv = vUv + (i == 0 ? G0 : i == 1 ? G1 : i == 2 ? G2 : G3) * uTx;
          float c = coc(uv) * uMaxR, k = smoothstep(0.6, 1.6, c) * step(1e-7, texture2D(tD, uv).x);   // (not where the card hides it)
          acc += col(uv) * k; cs += c * k; w += k;
        }
        gl_FragColor = w > 1e-3 ? vec4(acc / w, cs / w) : vec4(0.0); }`, {
      tC: { value: null },
      tD: { value: null },
      uTx: { value: new THREE.Vector2() },
      uNear: { value: 0.1 },
      uFar: { value: 100 },
      uFD: { value: 9 },
      uFR: { value: 1.2 },
      uK: { value: 1.6 },
      uMaxR: { value: 30 }
    }),
    bokeh: mat2(`varying vec2 vUv; uniform sampler2D tP, tC; uniform vec2 uTx; uniform float uMaxR;
      vec3 col(vec2 uv){ vec3 c = texture2D(tC, uv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0); float l = max(c.r, max(c.g, c.b)); return c * min(1.0, 1.3 / max(l, 1e-4)); }
      void main(){
        // a gather of the out-of-focus background only: anything in focus (the sculpture)
        // is left out, so it never smears a halo into the blur round its silhouette
        vec3 acc = vec3(0.0); float tot = 0.0;
        const int N = 40; const float GA = 2.39996323;
        for (int i = 0; i < N; i++) {
          float t = (float(i) + 0.5) / float(N);
          float r = sqrt(t) * uMaxR;                    // uniform over the disc, in full-res px
          vec4 s = texture2D(tP, vUv + vec2(cos(float(i) * GA), sin(float(i) * GA)) * uTx * r);
          float m = smoothstep(r - 1.5, r + 1.5, s.a) * smoothstep(0.6, 1.6, s.a);   // (sharp samples excluded)
          acc += s.rgb * m; tot += m;
        }
        gl_FragColor = vec4(tot > 1e-3 ? acc / tot : col(vUv), 1.0); }`, { tP: { value: null }, tC: { value: null }, uTx: { value: new THREE.Vector2() }, uMaxR: { value: 30 } }),
    dofDown: mat2(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uTx;
      void main(){ vec4 s = texture2D(tC, vUv)*4.0;
        s += texture2D(tC, vUv + uTx*vec2(-1,-1)) + texture2D(tC, vUv + uTx*vec2(1,-1)) + texture2D(tC, vUv + uTx*vec2(-1,1)) + texture2D(tC, vUv + uTx*vec2(1,1));
        gl_FragColor = s/8.0; }`, { tC: { value: null }, uTx: { value: new THREE.Vector2() } }),
    dofUp: mat2(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uTx;
      void main(){ vec4 s = texture2D(tC, vUv + uTx*vec2(-2,0)) + texture2D(tC, vUv + uTx*vec2(2,0)) + texture2D(tC, vUv + uTx*vec2(0,-2)) + texture2D(tC, vUv + uTx*vec2(0,2));
        s += (texture2D(tC, vUv + uTx*vec2(-1,-1)) + texture2D(tC, vUv + uTx*vec2(1,-1)) + texture2D(tC, vUv + uTx*vec2(-1,1)) + texture2D(tC, vUv + uTx*vec2(1,1)))*2.0;
        gl_FragColor = s/12.0; }`, { tC: { value: null }, uTx: { value: new THREE.Vector2() } }),
    comp: mat2(`varying vec2 vUv;
      uniform sampler2D tC, tD, tBloom, tBlur, tAO, tVol, tDof; uniform float uAOK, uVolOn, uDofBg, uFD, uFB, uFF, uFR, uCK;
      uniform vec2 uTx; uniform float uNear, uFar;
      uniform vec3 uHaze;
      uniform float uHazeK, uHazeStart, uBloomK, uExposure, uFocus, uFocusRange, uDof, uVig, uGrain, uTime, uSat, uContrast, uWarm, uLift, uFxaa;
      uniform vec3 uShadowTint, uHighTint; uniform float uTM, uShoulder;
      vec3 soft(vec3 c){ // linear toe, soft shoulder from uShoulder up
        float p = max(c.r, max(c.g, c.b)); if (p <= uShoulder) return c;
        float d = 1.0 - uShoulder; float np = 1.0 - d * d / (p + d - uShoulder);
        vec3 o = c * (np / p); float g = 1.0 - 1.0 / (0.15 * (p - np) + 1.0); return mix(o, vec3(np), g); }
      vec3 RRT(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
      vec3 aces(vec3 c){ const mat3 i = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
        const mat3 o = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
        c *= 1.0/0.6; c = i*c; c = RRT(c); c = o*c; return clamp(c,0.0,1.0); }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(0.0)), vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
      float lz(float d){ float z = d*2.0-1.0; return 2.0*uNear*uFar/(uFar+uNear - z*(uFar-uNear)); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float luma(vec3 c){ return dot(c/(1.0+c), vec3(.299,.587,.114)); }
      vec3 fetch(vec2 uv){ vec3 c = texture2D(tC, uv).rgb; return (any(isnan(c)) || any(isinf(c))) ? vec3(0.0) : min(c, vec3(200.0)); }
      // ---- the scan: a Death Stranding pulse in fire. A sphere grows from the
      // grace in the font (R = K t^e); the world is dark ahead of it and fades
      // up behind it; on the sculpture, a wire of world-space contours and
      // meridians round the blade plus the silhouettes, one device pixel wide,
      // glows white-gold at the front and cools to embers as the pulse moves on.
      uniform mat4 uInvProjS, uCamWorldS; uniform vec4 uScanO, uScanP, uScanK, uSculpt, uLensP; uniform vec2 uLensUV;
      uniform sampler2D tWire; uniform float uWireOn;
      vec3 wpos(vec2 uv, float d){ vec4 v = uInvProjS * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w; return (uCamWorldS * vec4(v.xyz, 1.0)).xyz; }
      float h13s(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float vn3s(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h13s(i), h13s(i + vec3(1,0,0)), f.x), mix(h13s(i + vec3(0,1,0)), h13s(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h13s(i + vec3(0,0,1)), h13s(i + vec3(1,0,1)), f.x), mix(h13s(i + vec3(0,1,1)), h13s(i + vec3(1,1,1)), f.x), f.y), f.z); }
      // lines at the integers of x, antialiased across one device pixel; faded
      // out where they would crowd closer than ~4 px (grazing angles, far away)
      // (a triangle filter one pixel either side: a 1 px line, antialiased; a flat
      // plateau, where the level never changes, is never a line)
      float hair(float x){ float w = fwidth(x); float f = abs(fract(x + 0.5) - 0.5);
        return (1.0 - clamp(f / max(w, 1e-6), 0.0, 1.0)) * (1.0 - smoothstep(0.09, 0.2, w)) * step(1e-5, w); }
      vec3 fireC(float k){ return mix(mix(vec3(0.30, 0.025, 0.004), vec3(1.0, 0.30, 0.035), smoothstep(0.0, 0.45, k)), vec3(1.0, 0.86, 0.56), smoothstep(0.55, 1.0, k)); }
      // the front: a line ~1.5 px wide wherever the sphere cuts a surface, white-hot
      // at its core with an orange edge; behind it a low red glow
      vec3 frontLine(float dd, float k, float px){ float q = dd / px;   // (px: fwidth(dd), taken outside any branch)
        k *= step(abs(dd), 0.06);            // (at a depth step fwidth spikes: only near the real front)
        float hot = uScanP.x > 0.5 ? 1.0 : 0.72;          // (a hover pulse runs cinder orange, not white)
        return (fireC(hot) * exp(-q * q * 1.6) + fireC(0.62) * exp(-q * q * 0.35) * 0.55) * k
             + fireC(0.32) * exp(-max(-dd, 0.0) * 9.0) * step(dd, 0.0) * 0.16 * k; }
      // the front's radius: a steady walk out of the font (v m/s until t1), then
      // an accelerating run out into the plaza (+ K2 (t - t1)^e2); and its inverse
      float scanR(float t){ return t < uScanK.y ? uScanK.x * t : uScanK.x * uScanK.y + uScanK.z * pow(t - uScanK.y, uScanK.w); }
      float scanT(float D){ float D1 = uScanK.x * uScanK.y; return D < D1 ? D / uScanK.x : uScanK.y + pow((D - D1) / uScanK.z, 1.0 / uScanK.w); }
      vec4 scan(vec3 c, float d, bool sky){
        vec3 P = wpos(vUv, d);
        // the sky has no depth: put it on a dome 26 m out, so the front sweeps across it too
        if (sky) { vec3 cp = uCamWorldS[3].xyz; P = cp + normalize(P - cp) * 26.0; }
        float t = uScanP.w;
        vec2 ax = P.xz - uSculpt.xy; float rr = length(ax);
        float m = sky ? 0.0 : (1.0 - smoothstep(uSculpt.z * 0.9, uSculpt.z, rr)) * smoothstep(0.1, 0.16, P.y) * (1.0 - smoothstep(uSculpt.w, uSculpt.w + 0.15, P.y));
        // (the wire itself is the sculpture's own mesh, drawn by wire.js into tWire)
        vec3 o = c; float boost = 0.0;
        if (uScanP.y > 0.5) {
          float D = length(P - uScanO.xyz);
          // a living front, not a torn one (only the sculpture reads it: everything that
          // uses the displaced distance is weighted by m, so the rest skips the noise)
          if (m > 0.0) D += (vn3s(P * 2.6 + vec3(0.0, -t * 0.7, 0.0)) - 0.5) * 0.1 + (vn3s(P * 9.0 + t * 1.3) - 0.5) * 0.025;
          float R = scanR(max(t, 0.0)), dd = D - R;                    // > 0 ahead of the front
          float age = t - scanT(D);                                   // seconds since the front passed here
          // the sculpture is revealed crisply behind its burning front; the plaza fades up
          // softly (feathered and dithered, with a faint trace ahead), so no stair or ledge
          // pops out of the black as a hard silhouette
          float dz = h13s(vec3(gl_FragCoord.xy, 3.0)) - 0.5;
          float litS = smoothstep(0.1, 0.95, age);
          // the plaza's reveal is timed by where the pixel's ray meets the ground (a dome
          // above the horizon), not by its own depth: smooth on screen, so a near step
          // can never stand out black against the wall behind it
          vec3 cp = uCamWorldS[3].xyz, rd = normalize(P - cp), o_bg = vec3(0.0);
          float tg = rd.y < -1e-3 ? (0.0 - cp.y) / rd.y : 1e4;
          float Dg = min(length(cp + rd * min(tg, 200.0) - uScanO.xyz), 40.0), Dd = length(cp + rd * 26.0 - uScanO.xyz);
          float Db = mix(Dg, Dd, smoothstep(-0.06, 0.03, rd.y));
          float ageB = t - scanT(Db);
          float litB = mix(0.06, 1.0, smoothstep(-0.2, 1.0, ageB + dz * 0.1));
          // the plaza gets no wire, only a faint ember ellipse where the front crosses the
          // ground (drawn on the smooth ground distance, so it never breaks into fragments)
          // (no line on the floor: wire and fire lines stay on the card and the sculpture)
          float lit = mix(1.0, max(mix(litB, litS, m), smoothstep(0.5, 0.12, length(P - uScanO.xyz)) * 0.9), uScanP.x);   // (the grace glows from the first frame)
          o = c * lit + o_bg;
          // the front: a thin burning line where the sphere cuts every surface
          // (a ring across the ground near the altar, a band up the steel)
          float near = (sky ? 0.0 : 1.0) * (1.0 - smoothstep(2.0, 3.2, length(P - uScanO.xyz)));
          float px = max(fwidth(dd), 1e-5);
          // (everything below is weighted by m: the plaza, most of the frame, skips it)
          if (m > 0.0) {
            o += frontLine(dd, near * m * (uScanP.x > 0.5 ? 1.0 : 1.0 - smoothstep(0.6, 1.05, D)), px);   // the sculpture burns at the front
            // the front glows: a soft band on the sculpture, white-hot at the line and
            // cooling through orange to red over ~0.15 s behind it (min(), not max():
            // exp(dd*14) overflows ahead of the front and 0*inf is NaN, which rendered black)
            float ab = max(age, 0.0);
            o += fireC(1.0 - ab * 5.0) * exp(min(dd, 0.0) * 7.0) * step(dd, 0.0) * exp(-ab * 7.0) * m * 0.28;
          }
          float band = 0.0;
          // the wire on the sculpture, lit by the front and cooling behind it
          // cinders crawling up the surfaces just behind the front
          float sp = 0.0;
          if (m > 0.0 && age > 0.0 && age < 3.5) {
            vec3 q = P * 30.0 + vec3(0.0, -t * 3.0, 0.0); vec3 id = floor(q); float h1 = h13s(id);
            sp = step(0.955, h1) * smoothstep(0.34, 0.06, length(fract(q) - 0.5 - (vec3(h13s(id + 1.7), h13s(id + 2.3), h13s(id + 3.1)) - 0.5) * 0.4));
            o += fireC(0.7 + 0.3 * h1) * sp * m * exp(-age * 2.2) * (0.55 + 0.45 * sin(t * 23.0 + h1 * 60.0)) * 1.4;
          }
          boost = band * 0.45 + sp * m * step(0.0, age) * exp(-age * 2.2) * 0.6;   // the wire stays a clean hairline: no bloom
        }
        if (uLensP.y > 0.001 && m > 0.001) {
          // the pointer over the sculpture: a sphere of wire round the point under it
          float dl = texture2D(tD, uLensUV).x;
          vec3 L = wpos(uLensUV, dl);
          float lr = length(P - L);
          float lens = (1.0 - smoothstep(uLensP.x * 0.3, uLensP.x, lr)) * uLensP.y * m * step(dl, 0.99995);   // (a soft falloff, no hard edge)
          o = mix(o, o * 0.35, lens * 0.7);                                     // the steel and wood dim under it (the wire burns in, from tWire)
          vec3 q = P * 34.0 + vec3(0.0, -t * 2.2, 0.0); vec3 id = floor(q); float h1 = h13s(id);
          float sp = step(0.965, h1) * smoothstep(0.3, 0.06, length(fract(q) - 0.5));
          o += fireC(0.85) * sp * lens * (0.5 + 0.5 * sin(t * 19.0 + h1 * 40.0));
          boost += sp * lens * 0.6;
        }
        // the sculpture's mesh as wire (wire.js): one device pixel, lit, over the reveal
        if (uWireOn > 0.5) { vec3 wc = texture2D(tWire, vUv).rgb; o += wc * 1.35; boost += max(wc.r, max(wc.g, wc.b)) * 0.12; }
        return vec4(o, boost);
      }
      void main(){
        float d = texture2D(tD, vUv).x;
        if (d <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0); return; }   // under the card (stamped at the near plane): transparent
        vec3 c = fetch(vUv);
        if (uFxaa > 0.5) {
          float lC = luma(c), lN = luma(fetch(vUv + vec2(0.0, uTx.y))), lS = luma(fetch(vUv - vec2(0.0, uTx.y)));
          float lE = luma(fetch(vUv + vec2(uTx.x, 0.0))), lW = luma(fetch(vUv - vec2(uTx.x, 0.0)));
          float rng = max(max(lN,lS),max(max(lE,lW),lC)) - min(min(lN,lS),min(min(lE,lW),lC));
          if (rng > 0.05) { vec2 dir = normalize(vec2(-(lN-lS), (lE-lW)) + 1e-5);
            vec3 a = fetch(vUv + dir*uTx*0.75) + fetch(vUv - dir*uTx*0.75);
            c = mix(c, a*0.5, clamp(rng*3.0, 0.0, 0.6)); }
        }
        float z = lz(d); bool sky = d > 0.99995;
        if (!sky && uAOK > 0.0) { float ao = texture2D(tAO, vUv).r; c *= mix(1.0, ao, uAOK); }
        if (uDofBg > 0.5) {
          // portrait lens: the blur grows with distance from the focal plane
          float k = sky ? 1.0 : clamp(max(abs(z - uFD) - uFR, 0.0) / z * uCK, 0.0, 1.0);
          vec2 bt = uTx * 2.0;                       // a tent over the quarter-res bokeh
          vec3 bk = (texture2D(tDof, vUv + vec2(-bt.x, -bt.y)).rgb + texture2D(tDof, vUv + vec2(bt.x, -bt.y)).rgb
                   + texture2D(tDof, vUv + vec2(-bt.x, bt.y)).rgb + texture2D(tDof, vUv + vec2(bt.x, bt.y)).rgb) * 0.25;
          c = mix(c, bk, smoothstep(0.03, 0.22, k));
        } else {
        float coc = sky ? 1.0 : smoothstep(0.0, 1.0, max(z - uFocus, 0.0)/uFocusRange);
        c = mix(c, texture2D(tBlur, vUv).rgb, clamp(coc*uDof, 0.0, 1.0));
        }
        if (uVolOn > 0.5) { vec4 V = texture2D(tVol, vUv); c = c * V.a + V.rgb; }
        if (!sky) { float f = 1.0 - exp(-uHazeK * max(z - uHazeStart, 0.0)); c = mix(c, uHaze, f * 0.45); }
        c += texture2D(tBloom, vUv).rgb * uBloomK;
        c *= uExposure;
        c = uTM > 0.5 ? soft(c) : aces(c);
        float L = dot(c, vec3(.2126,.7152,.0722));
        c *= mix(uShadowTint, vec3(1.0), smoothstep(0.0, 0.35, L));
        c *= mix(vec3(1.0), uHighTint, smoothstep(0.3, 0.9, L));
        c += uLift * vec3(0.30, 0.34, 0.42) * (1.0 - smoothstep(0.0, 0.25, L)) * 0.05;
        c = mix(vec3(L), c, uSat);
        c = clamp((c - 0.5) * uContrast + 0.5, 0.0, 1.0);
        vec2 q = vUv - 0.5; c *= 1.0 - uVig * smoothstep(0.2, 0.9, dot(q, q) * 2.0);
        float boost = 0.0;
        #ifdef SCAN
        if (uScanP.y > 0.5 || uLensP.y > 0.001) { vec4 s = scan(c, d, sky); c = clamp(s.rgb, 0.0, 1.0); boost = clamp(s.a, 0.0, 1.0); }
        #endif
        c = toSRGB(c);
        float skyPeak = max(c.r, max(c.g, c.b));
        if (sky && skyPeak < 0.004) { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0); return; }
        if (uGrain > 0.0) c += (h(vUv*1731.0 + fract(uTime)*17.0) - 0.5) * uGrain;
        c += (h(vUv.yx*997.0 + 3.1) - 0.5) / 255.0;
        float glowA = smoothstep(0.004, 0.24, skyPeak) * 0.94;
        float outA = sky ? glowA : 1.0;
        gl_FragColor = vec4(c * (1.0 + boost * 3.0), outA);
      }`, {
      tC: { value: null },
      tD: { value: null },
      tBloom: { value: null },
      tBlur: { value: null },
      tAO: { value: null },
      uAOK: { value: 0 },
      tVol: { value: null },
      uVolOn: { value: 0 },
      tDof: { value: null },
      uDofBg: { value: 0 },
      uFD: { value: 8 },
      uFB: { value: 3 },
      uFF: { value: 3 },
      uFR: { value: 1.2 },
      uCK: { value: 1.6 },
      uTx: { value: new THREE.Vector2() },
      uNear: { value: 0.1 },
      uFar: { value: 100 },
      uHaze: { value: new THREE.Color(0.05, 0.06, 0.08) },
      uHazeK: { value: 0 },
      uHazeStart: { value: 0 },
      uBloomK: { value: 0.06 },
      uExposure: { value: 1 },
      uFocus: { value: 10 },
      uFocusRange: { value: 10 },
      uDof: { value: 0 },
      uVig: { value: 0.3 },
      uGrain: { value: 0.03 },
      uTime: { value: 0 },
      uSat: { value: 1 },
      uContrast: { value: 1 },
      uWarm: { value: 0 },
      uLift: { value: 0.5 },
      uFxaa: { value: 1 },
      uShadowTint: { value: new THREE.Vector3(0.94, 0.98, 1.08) },
      uTM: { value: 1 },
      uShoulder: { value: 0.6 },
      uHighTint: { value: new THREE.Vector3(1.04, 1, 0.95) },
      uInvProjS: { value: new THREE.Matrix4() },
      uCamWorldS: { value: new THREE.Matrix4() },
      uScanO: { value: new THREE.Vector4() },
      uScanP: { value: new THREE.Vector4() },
      uScanK: { value: new THREE.Vector4(1, 1e3, 1, 1) },
      uSculpt: { value: new THREE.Vector4(0, 0, 1.9, 4.45) },
      uLensP: { value: new THREE.Vector4(0.36, 0, 0, 0) },
      uLensUV: { value: new THREE.Vector2(0.5, 0.5) },
      tWire: { value: null },
      uWireOn: { value: 0 }
    })
  };
  M.compScan = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: M.comp.fragmentShader, uniforms: M.comp.uniforms, defines: { SCAN: 1 }, depthTest: false, depthWrite: false, toneMapped: false });
  let T = null, Q = 1;
  function targets(w, h) {
    Q = w * h > 25e5 ? 2 : 1;
    if (T && T.w === w && T.h === h) return T;
    if (T) dispose(T);
    const scene2 = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: globalThis.__SHRINE_MSAA ?? 4 });
    scene2.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    T = {
      w,
      h,
      scene: scene2,
      bloomD: [1, 2, 3, 4, 5, 6].map((k) => hf(w >> k, h >> k)),
      bloomU: [1, 2, 3, 4, 5].map((k) => hf(w >> k, h >> k)),
      // AO and the grace volume are soft; at card resolution they run at quarter res
      blurA: hf(w >> 2, h >> 2),
      blurB: hf(w >> 2, h >> 2),
      aoA: hf(w >> Q, h >> Q),
      aoB: hf(w >> Q, h >> Q),
      vol: hf(w >> Q, h >> Q),
      dofD: [1, 2, 3, 4, 5, 6].map((k) => hf(w >> k, h >> k)),
      dofU: [1, 2, 3, 4, 5].map((k) => hf(w >> k, h >> k)),
      // the bokeh only ever shows out-of-focus background: quarter resolution is plenty
      // (quarter resolution: the stair-steps once blamed on it were a NaN in the scan;
      // the composite reads it through a 4-tap tent so it stays smooth)
      bok: hf(w >> 2, h >> 2),
      bokP: new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
      // the wire: plain 8-bit (a multisampled half-float target resolves to garbage), 4x MSAA
      wire: new THREE.WebGLRenderTarget(w, h, { samples: 4, depthBuffer: false })
    };
    return T;
  }
  function dispose(s) {
    s.scene.depthTexture.dispose();
    s.scene.dispose();
    [...s.bloomD, ...s.bloomU, ...s.dofD, ...s.dofU, s.bok, s.bokP, s.blurA, s.blurB, s.aoA, s.aoB, s.vol, s.wire].forEach((t) => t.dispose());
  }
  function pass(m, out) {
    quad.material = m;
    renderer2.setRenderTarget(out);
    renderer2.render(qScene, orthoCam);
  }
  function render(scene2, cam, P3 = {}, t = 0, out = null, sizeOverride = null) {
    const size = sizeOverride || renderer2.getDrawingBufferSize(new THREE.Vector2());
    const s = targets(size.x, size.y);
    renderer2.setRenderTarget(s.scene);
    renderer2.setClearColor(0x000000, 0);
    renderer2.clear();
    const ac = renderer2.autoClear;
    renderer2.autoClear = false;
    if (P3.occlude) P3.occlude();
    renderer2.render(scene2, cam);
    renderer2.autoClear = ac;
    M.bright.uniforms.tC.value = s.scene.texture;
    M.bright.uniforms.uTh.value = P3.bloomTh ?? 1;
    M.bright.uniforms.uKnee.value = P3.bloomKnee ?? 0.6;
    pass(M.bright, s.bloomD[0]);
    const n = s.bloomD.length;
    for (let i = 1; i < n; i++) {
      M.down.uniforms.tC.value = s.bloomD[i - 1].texture;
      M.down.uniforms.uTx.value.set(1 / s.bloomD[i - 1].width, 1 / s.bloomD[i - 1].height);
      pass(M.down, s.bloomD[i]);
    }
    let src = s.bloomD[n - 1];
    for (let i = n - 2; i >= 0; i--) {
      M.up.uniforms.tC.value = src.texture;
      M.up.uniforms.tAdd.value = s.bloomD[i].texture;
      M.up.uniforms.uAddK.value = 1;
      M.up.uniforms.uTx.value.set(0.5 / src.width, 0.5 / src.height);
      pass(M.up, s.bloomU[i]);
      src = s.bloomU[i];
    }
    let wireOn = false;
    if (P3.wire && P3.scan && (P3.scan.on || P3.scan.lens > 1e-3)) {
      const W = P3.wire.uniforms, S2 = P3.scan;
      W.tD.value = s.scene.depthTexture;
      W.uRes.value.set(s.w, s.h);
      W.uNear.value = cam.near;
      W.uFar.value = cam.far;
      W.uInvProj.value.copy(cam.projectionMatrixInverse);
      W.uCamWorld.value.copy(cam.matrixWorld);
      W.uTime.value = t;
      W.uOn.value = S2.on ? 1 : 0;
      W.uT.value = S2.t;
      W.uHide.value = S2.hide;
      W.uCool.value = S2.cool ?? 1.5;
      W.uK.value.set(S2.v, S2.t1, S2.K2, S2.e2);
      W.uO.value.copy(S2.o);
      W.uLens.value.set(S2.lensUV.x, S2.lensUV.y, S2.lens > 1e-3 ? S2.lens : 0, S2.lensR ?? 0.58);
      renderer2.setRenderTarget(s.wire);
      renderer2.setClearColor(0, 0);
      renderer2.clear(true, false, false);
      renderer2.render(P3.wire.scene, cam);
      renderer2.setClearColor(0x000000, 0);
      wireOn = true;
    }
    const dofBg = !!P3.dofBg;
    if (dofBg) {
      const A = M.bokPre.uniforms;
      A.tC.value = s.scene.texture;
      A.tD.value = s.scene.depthTexture;
      A.uNear.value = cam.near;
      A.uFar.value = cam.far;
      A.uFD.value = P3.focus;
      A.uFR.value = P3.focusRange ?? 1.2;
      A.uK.value = P3.cocK ?? 1.6;
      A.uMaxR.value = (P3.bokehR ?? 0.018) * s.h;
      A.uTx.value.set(1 / s.w, 1 / s.h);
      pass(M.bokPre, s.bokP);
      const B = M.bokeh.uniforms;
      B.tP.value = s.bokP.texture;
      B.tC.value = s.scene.texture;
      B.uMaxR.value = A.uMaxR.value;
      B.uTx.value.copy(A.uTx.value);
      pass(M.bokeh, s.bok);
      s.dofOut = s.bok;
    }
    const dof = dofBg ? 0 : P3.dof ?? 0;
    if (dof > 0) {
      M.down.uniforms.tC.value = s.scene.texture;
      M.down.uniforms.uTx.value.set(2 / s.w, 2 / s.h);
      pass(M.down, s.blurA);
      M.down.uniforms.tC.value = s.blurA.texture;
      M.down.uniforms.uTx.value.set(1 / s.blurA.width, 1 / s.blurA.height);
      pass(M.down, s.blurB);
      M.down.uniforms.tC.value = s.blurB.texture;
      pass(M.down, s.blurA);
      M.down.uniforms.tC.value = s.blurA.texture;
      pass(M.down, s.blurB);
      M.down.uniforms.tC.value = s.blurB.texture;
      pass(M.down, s.blurA);
    }
    const aoK = P3.ao ?? 0;
    if (aoK > 0) {
      const A = M.ao.uniforms;
      A.tD.value = s.scene.depthTexture;
      A.uInvProj.value.copy(cam.projectionMatrixInverse);
      A.uProj.value.copy(cam.projectionMatrix);
      A.uRadius.value = P3.aoRadius ?? 0.5;
      A.uIntensity.value = P3.aoIntensity ?? 1.2;
      A.uRes.value.set(s.aoA.width, s.aoA.height);
      pass(M.ao, s.aoA);
      const B = M.aoBlur.uniforms;
      B.tD.value = s.scene.depthTexture;
      B.uNear.value = cam.near;
      B.uFar.value = cam.far;
      B.uTx.value.set(1 / s.aoA.width, 1 / s.aoA.height);
      B.tA.value = s.aoA.texture;
      B.uDir.value.set(1, 0);
      pass(M.aoBlur, s.aoB);
      B.tA.value = s.aoB.texture;
      B.uDir.value.set(0, 1);
      pass(M.aoBlur, s.aoA);
    }
    const V = P3.vol;
    if (V) {
      const VU = M.vol.uniforms;
      VU.tD.value = s.scene.depthTexture;
      VU.uInvProj.value.copy(cam.projectionMatrixInverse);
      VU.uCamWorld.value.copy(cam.matrixWorld);
      VU.uCamPos.value.setFromMatrixPosition(cam.matrixWorld);
      VU.uTime.value = t;
      VU.uVol.value.set(V.x, V.z, V.r, V.k);
      VU.uVolY.value.set(V.y0, V.y1, V.ext);
      if (V.fog) {
        VU.uFog.value.set(V.fog.k, V.fog.h);
        VU.uFogC.value.set(V.fog.x, V.fog.z, V.fog.rx, V.fog.rz);
        VU.uFogCol.value.set(...V.fog.col);
      } else VU.uFog.value.x = 0;
      pass(M.vol, s.vol);
    }
    renderer2.setRenderTarget(out);
    const U2 = M.comp.uniforms;
    U2.tVol.value = s.vol.texture;
    U2.uVolOn.value = V ? 1 : 0;
    U2.uDofBg.value = dofBg ? 1 : 0;
    if (dofBg) {
      U2.tDof.value = s.dofOut.texture;
      U2.uFD.value = P3.focus;
      U2.uFR.value = P3.focusRange ?? 1.2;
      U2.uCK.value = P3.cocK ?? 1.6;
    }
    U2.tC.value = s.scene.texture;
    U2.tD.value = s.scene.depthTexture;
    U2.tBloom.value = s.bloomU[0].texture;
    U2.tBlur.value = s.blurA.texture;
    U2.tAO.value = s.aoA.texture;
    U2.uAOK.value = aoK;
    U2.uTx.value.set(1 / s.w, 1 / s.h);
    U2.uNear.value = cam.near;
    U2.uFar.value = cam.far;
    U2.uHaze.value.set(P3.haze ?? 921878).convertSRGBToLinear();
    U2.uHazeK.value = P3.hazeK ?? 0;
    U2.uHazeStart.value = P3.hazeStart ?? 0;
    U2.uBloomK.value = P3.bloom ?? 0.08;
    U2.uExposure.value = P3.exposure ?? 1;
    U2.uFocus.value = P3.focus ?? 10;
    U2.uFocusRange.value = P3.focusRange ?? 10;
    U2.uDof.value = dof;
    U2.uVig.value = P3.vignette ?? 0.35;
    U2.uGrain.value = P3.grain ?? 0.025;
    U2.uTime.value = t;
    U2.uSat.value = P3.sat ?? 1;
    U2.uContrast.value = P3.contrast ?? 1;
    U2.uLift.value = P3.lift ?? 0.5;
    if (P3.shadowTint) U2.uShadowTint.value.set(...P3.shadowTint);
    if (P3.highTint) U2.uHighTint.value.set(...P3.highTint);
    U2.uFxaa.value = P3.fxaa === false ? 0 : 1;
    U2.uTM.value = P3.tm ?? 1;
    U2.uShoulder.value = P3.shoulder ?? 0.6;
    const S = P3.scan;
    U2.uScanP.value.y = 0;
    U2.uLensP.value.y = 0;
    U2.uWireOn.value = wireOn ? 1 : 0;
    U2.tWire.value = s.wire.texture;
    if (S) {
      U2.uInvProjS.value.copy(cam.projectionMatrixInverse);
      U2.uCamWorldS.value.copy(cam.matrixWorld);
      if (S.on) {
        U2.uScanO.value.set(S.o.x, S.o.y, S.o.z, 0);
        U2.uScanK.value.set(S.v, S.t1, S.K2, S.e2);
        U2.uScanP.value.set(S.hide, 1, S.cool ?? 1.6, S.t);
      }
      if (S.lens > 1e-3) {
        U2.uLensP.value.set(S.lensR ?? 0.36, S.lens, 0, 0);
        U2.uLensUV.value.set(S.lensUV.x, S.lensUV.y);
        U2.uScanP.value.w = S.t;
      }
      if (S.sculpt) U2.uSculpt.value.copy(S.sculpt);
    }
    quad.material = S && (S.on || S.lens > 1e-3) ? M.compScan : M.comp;
    renderer2.render(qScene, orthoCam);
    renderer2.setClearColor(0x000000, 0);
  }
  function stats(bands = 4) {
    if (!T) return null;
    const w = T.w, h = T.h, buf2 = new Uint16Array(w * h * 4);
    renderer2.readRenderTargetPixels(T.scene, 0, 0, w, h, buf2);
    const f = THREE.DataUtils.fromHalfFloat, out = [];
    for (let b = 0; b < bands; b++) {
      const L = [];
      for (let y = Math.floor(h * (bands - 1 - b) / bands); y < Math.floor(h * (bands - b) / bands); y += 3) for (let x = 0; x < w; x += 3) {
        const i = (y * w + x) * 4;
        L.push(0.2126 * f(buf2[i]) + 0.7152 * f(buf2[i + 1]) + 0.0722 * f(buf2[i + 2]));
      }
      L.sort((a, b2) => a - b2);
      out.push([0.1, 0.5, 0.9, 0.99].map((q) => +L[Math.floor(q * (L.length - 1))].toFixed(3)));
    }
    return out;
  }
  const reset = () => {
    if (T) dispose(T);
    T = null;
  };
  return { render, stats, reset, materials: Object.values(M) };
}
function leafStrip(out, M, { len, wid, pitch, arch, fold, twist = 0, segs = 12, cols = 4, taperBase = 0.15 }) {
  const base = out.pos.length / 3;
  const pts = [], tan = [];
  let a = pitch, p = new THREE.Vector3(), step2 = len / segs;
  for (let i = 0; i <= segs; i++) {
    pts.push(p.clone());
    tan.push(new THREE.Vector3(0, Math.cos(a), Math.sin(a)));
    p.addScaledVector(tan[i], step2);
    a += arch / segs;
  }
  const v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, T = tan[i];
    const N = new THREE.Vector3(0, -T.z, T.y);
    const tw = twist * t;
    for (let j = 0; j <= cols; j++) {
      const u = j / cols, x = (u - 0.5) * wid;
      const f = fold * Math.abs(u - 0.5) * 2;
      v.set(x * Math.cos(tw), 0, 0).addScaledVector(N, f * wid * 0.5 + x * Math.sin(tw)).add(pts[i]);
      v.applyMatrix4(M);
      out.pos.push(v.x, v.y, v.z);
      out.uv.push(u, t);
      out.sway.push(t * len);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < cols; j++) {
    const a0 = base + i * (cols + 1) + j, b0 = a0 + 1, c0 = a0 + cols + 1, d0 = c0 + 1;
    out.idx.push(a0, b0, c0, b0, d0, c0);
  }
}
function leafMesh(out, map, normalMap, { color = 16777215, rough = 0.55, sway = 0.03, name = "leaves" } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(out.uv, 2));
  g.setAttribute("aSway", new THREE.Float32BufferAttribute(out.sway, 1));
  g.setIndex(out.idx);
  g.computeVertexNormals();
  const time = { value: 0 };
  const m = new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.8, 0.8), alphaTest: 0.45, side: THREE.DoubleSide, roughness: rough, color, envMapIntensity: 0.35 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aSway; uniform float uTime;").replace("#include <begin_vertex>", `#include <begin_vertex>
        { vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz; float s = aSway * aSway;
          transformed.x += (sin(uTime * 1.3 + wp.x * 1.7 + wp.z) * 0.6 + sin(uTime * 2.9 + wp.y * 3.0) * 0.4) * ${sway.toFixed(3)} * s;
          transformed.z += cos(uTime * 1.1 + wp.x * 2.3) * ${(sway * 0.7).toFixed(3)} * s; }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n{ float tip = smoothstep(0.72, 1.0, vMapUv.y); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.92, 1.02, 0.86), diffuseColor.rgb * vec3(1.18, 1.04, 0.55), tip * 0.55); }").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.55, 0.8, 0.32) * (0.04 + 0.16 * fr + (gl_FrontFacing ? 0.0 : 0.06)); }");
  };
  m.customProgramCacheKey = () => "leaf" + sway;
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45 });
  mesh.userData.time = time;
  return mesh;
}
function buildPalm(group, { x, y, z, height = 1.5, crown = 16, seed = 3, reach = 1, skew = 0.3, pot = true, bush = true, trunkDX = -0.15, widK = 1 }) {
  const r = rng2(seed), G = new THREE.Group();
  const potH = 0.6, top = y + (pot ? potH : 0.3);
  if (pot) {
    const terra = new THREE.MeshStandardMaterial({ color: 7233622, roughness: 0.92, map: TEX.plaster_c, normalMap: TEX.plaster_n, normalScale: new THREE.Vector2(0.6, 0.6) });
    const pg = new THREE.CylinderGeometry(0.28, 0.21, potH - 0.06, 28, 4);
    pg.translate(0, (potH - 0.06) / 2, 0);
    const body = new THREE.Mesh(pg, terra);
    body.position.set(x, y, z);
    G.add(body);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.29, 0.07, 28), terra);
    rim.position.set(x, y + potH - 0.035, z);
    G.add(rim);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshStandardMaterial({ color: 1972242, roughness: 1 }));
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(x, y + potH - 0.05, z);
    G.add(soil);
    for (const o of [body, rim, soil]) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  }
  const tx = x + trunkDX, trunkPts = [], lean = new THREE.Vector3(-0.08 + (r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.1);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    trunkPts.push(new THREE.Vector3(tx + lean.x * t * t, top - 0.05 + t * height, z + lean.z * t * t));
  }
  const curve = new THREE.CatmullRomCurve3(trunkPts);
  const tg = new THREE.TubeGeometry(curve, 48, 1, 10, false);
  const tp = tg.attributes.position, cen = new THREE.Vector3();
  for (let i = 0; i < tp.count; i++) {
    const seg = Math.floor(i / 11) / 48;
    curve.getPointAt(seg, cen);
    const ring = 1 + 0.14 * Math.pow(Math.abs(Math.sin(seg * height * 24)), 6);
    const rr = (0.068 - 0.018 * seg) * ring;
    const d = new THREE.Vector3(tp.getX(i), tp.getY(i), tp.getZ(i)).sub(cen).normalize().multiplyScalar(rr).add(cen);
    tp.setXYZ(i, d.x, d.y, d.z);
  }
  tg.computeVertexNormals();
  const trunk = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 6969414, roughness: 0.85, map: TEX.bark_c, normalMap: TEX.bark_n }));
  trunk.castShadow = trunk.receiveShadow = true;
  G.add(trunk);
  const crownAt = curve.getPointAt(1);
  const fr = buf();
  for (let i = 0; i < crown; i++) {
    const yaw = i / crown * Math.PI * 2 + r() * 0.35, young = i % 5 === 0;
    const k = reach * (1 + skew * Math.sin(yaw));
    const len = (young ? 0.8 + r() * 0.2 : 1 + r() * 0.35) * k;
    leafStrip(fr, frame(crownAt.x, crownAt.y - 0.04, crownAt.z, yaw), {
      len,
      wid: (0.44 + r() * 0.1) * widK,
      pitch: young ? 0.2 + r() * 0.2 : 0.55 + r() * 0.5,
      arch: young ? 0.8 : 1.4 + r() * 0.5,
      fold: -0.34 - r() * 0.2,
      twist: (r() - 0.5) * 0.5,
      segs: 14,
      cols: 4
    });
  }
  if (pot) for (let i = 0; i < Math.round(crown * 0.3); i++) {
    const yaw = Math.PI * (0.7 + r() * 0.6) + (r() - 0.5) * 0.4, len = (0.55 + r() * 0.2) * reach;
    leafStrip(fr, frame(crownAt.x, crownAt.y - 0.12, crownAt.z, yaw), { len, wid: 0.4 + r() * 0.1, pitch: 1 + r() * 0.4, arch: 1.2 + r() * 0.5, fold: -0.35, twist: (r() - 0.5) * 0.5, segs: 12, cols: 4 });
  }
  const fronds = leafMesh(fr, TEX.frond_c, TEX.frond_n, { color: 13811852, rough: 0.5, sway: 0.04, name: "palm" });
  G.add(fronds);
  const meshes = [fronds];
  if (bush) {
    const bl = buf();
    for (let i = 0; i < 15; i++) {
      const yaw = i / 15 * Math.PI * 2 + r() * 0.5;
      leafStrip(bl, frame(x + (r() - 0.5) * 0.14, top - 0.04, z + (r() - 0.5) * 0.14, yaw), {
        len: 0.78 + r() * 0.25,
        wid: 0.5 + r() * 0.16,
        pitch: 0.35 + r() * 0.55,
        arch: 0.9 + r() * 0.6,
        fold: 0.14,
        twist: (r() - 0.5) * 0.5,
        segs: 8,
        cols: 6
      });
    }
    const b = leafMesh(bl, TEX.leafm_c, TEX.leafm_n, { color: 8229992, rough: 0.45, sway: 0.02, name: "palmUnder" });
    G.add(b);
    meshes.push(b);
  }
  group.add(G);
  return { group: G, meshes, crownAt };
}
function buildClump(group, { x, y, z, w = 1.1, seed = 1, broad = 22, split = 5, tint = 9411718, size = 1 }) {
  const r = rng2(seed), G = new THREE.Group();
  const lb = buf(), lm = buf();
  for (let i = 0; i < broad; i++) {
    const yaw = r() * Math.PI * 2, ox = (r() - 0.5) * w * 0.55, oz = (r() - 0.5) * w * 0.25;
    leafStrip(lb, frame(x + ox, y, z + oz, yaw), {
      len: (0.5 + r() * 0.35) * size,
      wid: (0.13 + r() * 0.05) * size,
      pitch: 0.1 + r() * 0.55,
      arch: 0.8 + r() * 0.9,
      fold: 0.18,
      twist: (r() - 0.5) * 0.8,
      segs: 10,
      cols: 2
    });
  }
  for (let i = 0; i < split; i++) {
    const yaw = r() * Math.PI * 2, ox = (r() - 0.5) * w * 0.5, oz = (r() - 0.5) * w * 0.2;
    leafStrip(lm, frame(x + ox, y, z + oz, yaw), {
      len: (0.55 + r() * 0.2) * size,
      wid: (0.55 + r() * 0.15) * size,
      pitch: 0.35 + r() * 0.4,
      arch: 0.9 + r() * 0.5,
      fold: 0.12,
      twist: (r() - 0.5) * 0.4,
      segs: 8,
      cols: 6
    });
  }
  const a = leafMesh(lb, TEX.leafb_c, TEX.leafb_n, { color: tint, rough: 0.45, sway: 0.02, name: "aspidistra" });
  const b = leafMesh(lm, TEX.leafm_c, TEX.leafm_n, { color: tint, rough: 0.45, sway: 0.02, name: "philodendron" });
  G.add(a, b);
  group.add(G);
  return { group: G, meshes: [a, b] };
}
var buf, frame;
function rng3(s) {
  return () => {
    s = s * 16807 % 2147483647;
    return (s - 1) / 2147483646;
  };
}
function tuneMat(m, key, vert, frag, U2) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U2);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + COMMON_V + "\nvarying vec3 vWP, vWN;\n" + (vert.head || "")).replace("#include <beginnormal_vertex>", vert.normal || "#include <beginnormal_vertex>").replace("#include <begin_vertex>", vert.begin || "#include <begin_vertex>").replace("#include <project_vertex>", PROJECT_WIND).replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n{ mat3 nm=mat3(modelMatrix);\n#ifdef USE_INSTANCING\nnm=nm*mat3(instanceMatrix);\n#endif\nvWN=normalize(nm*objectNormal); }");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + TRANS_F + "\n" + (frag.head || "")).replace("#include <map_fragment>", "#include <map_fragment>\n" + (frag.map || "")).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + (frag.rough || "")).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + (frag.emit || ""));
  };
  m.customProgramCacheKey = () => key;
  return m;
}
function stemGeometry(path, opt) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => p.p), false, "centripetal", 0.5);
  const len = curve.getLength(), n = Math.max(8, Math.ceil(len / 6e-3)), RS = 7;
  const fr = curve.computeFrenetFrames(n, false);
  const pos = [], nor = [], uv = [], ctr = [], free = [], born = [], idx = [];
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + path[i].p.distanceTo(path[i - 1].p));
  const at = (key, s) => {
    const x = s * cum[cum.length - 1];
    for (let i = 1; i < cum.length; i++) if (x <= cum[i] || i === cum.length - 1) {
      const k = THREE.MathUtils.clamp((x - cum[i - 1]) / Math.max(cum[i] - cum[i - 1], 1e-6), 0, 1);
      return path[i - 1][key] + (path[i][key] - path[i - 1][key]) * k;
    }
    return 0;
  };
  for (let i = 0; i <= n; i++) {
    const s = i / n, c = curve.getPointAt(s);
    const r = opt.r0 * THREE.MathUtils.lerp(1, opt.tip ?? 0.45, s) * (1 + 0.14 * Math.sin(s * len * 90 + opt.seed)) * Math.min(1, (1 - s) * 12 + 0.25);
    const f = at("free", s), b = opt.born0 + s * opt.dur;
    for (let j = 0; j <= RS; j++) {
      const a = j / RS * Math.PI * 2, N = fr.normals[i], B = fr.binormals[i];
      const d = V3(N.x * Math.cos(a) + B.x * Math.sin(a), N.y * Math.cos(a) + B.y * Math.sin(a), N.z * Math.cos(a) + B.z * Math.sin(a));
      pos.push(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r);
      nor.push(d.x, d.y, d.z);
      uv.push(s * len * 30, j / RS);
      ctr.push(c.x, c.y, c.z);
      free.push(f);
      born.push(b);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < RS; j++) {
    const a = i * (RS + 1) + j, b = a + RS + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aCtr", new THREE.Float32BufferAttribute(ctr, 3));
  g.setAttribute("aFree", new THREE.Float32BufferAttribute(free, 1));
  g.setAttribute("aBorn", new THREE.Float32BufferAttribute(born, 1));
  g.setIndex(idx);
  return { g, curve, len, at };
}
function leafGeometry() {
  const rows = 10, cols = [-1, -0.5, 0, 0.5, 1], pos = [], uv = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const w = 0.36 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85) * (1 - 0.12 * t) + 0.012;
    for (const s of cols) {
      const x = s * w, z = Math.abs(s) * w * 0.42 - 0.16 * t * t + 0.05 * Math.sin(t * 3.1);
      pos.push(x, t, z);
      uv.push((s + 1) / 2, t);
    }
  }
  const C = cols.length;
  for (let i = 0; i < rows; i++) for (let j = 0; j < C - 1; j++) {
    const a = i * C + j, b = a + C;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function flowerGeometry() {
  const pos = [], nor = [], pet = [], idx = [];
  let base = 0;
  const RN = 7, WN = 5;
  for (let k = 0; k < 5; k++) {
    const phi = k / 5 * Math.PI * 2 + k % 2 * 0.04;
    for (let i = 0; i <= RN; i++) {
      const r = i / RN;
      const pw = 0.5 * Math.pow(Math.sin(Math.PI * Math.min(r * 0.88 + 0.07, 1)), 0.55) * (0.55 + 0.45 * r);
      for (let j = 0; j <= WN; j++) {
        const w = j / WN * 2 - 1;
        const x = r * 0.87, z = w * pw, y = 0.16 * w * w * (r + 0.2) + 0.1 * r * r - 0.05 * Math.pow(r, 4) * (1 - w * w);
        pos.push(x, y, z);
        nor.push(0, 1, 0);
        pet.push(r, w, phi, 0);
      }
    }
    for (let i = 0; i < RN; i++) for (let j = 0; j < WN; j++) {
      const a = base + i * (WN + 1) + j, b = a + WN + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    base += (RN + 1) * (WN + 1);
  }
  const dome = (cx, cy, cz, rx, ry, seg) => {
    const b0 = pos.length / 3;
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= seg * 2; j++) {
      const th = i / seg * Math.PI * 0.5, ph = j / (seg * 2) * Math.PI * 2;
      const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
      pos.push(cx + nx * rx, cy + ny * ry, cz + nz * rx);
      nor.push(nx, ny, nz);
      pet.push(0, 0, 0, 1);
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg * 2; j++) {
      const a = b0 + i * (seg * 2 + 1) + j, b = a + seg * 2 + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  };
  dome(0, 0.02, 0, 0.15, 0.1, 5);
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2;
    dome(Math.cos(a) * 0.13, 0.09, Math.sin(a) * 0.13, 0.035, 0.035, 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aPet", new THREE.Float32BufferAttribute(pet, 4));
  g.setIndex(idx);
  return g;
}
function buildVines({ sword, axis, wind, baseTop }) {
  const P3 = sword.userData.P, gy = sword.userData.guardY;
  const R2 = rng3(9137);
  const ax = axis.x, az = axis.z, L = P3.guardY - P3.tipY, sg = P3.guardSpan / 2, dr = P3.droop;
  const vOf = (y) => THREE.MathUtils.clamp((y - P3.tipY) / L, 0, 1);
  const hw = (y) => (P3.wLow + (P3.wHigh - P3.wLow) * Math.pow(vOf(y), 0.8)) / 2;
  const ht = (y) => P3.thick / 2 * (0.82 + 0.18 * vOf(y));
  const PW = 7;
  const wrapPt = (y, th, m) => {
    const c = Math.cos(th), s = Math.sin(th), e = 2 / PW;
    return V3(ax + Math.sign(c) * Math.pow(Math.abs(c), e) * (hw(y) + m), y, az + Math.sign(s) * Math.pow(Math.abs(s), e) * (ht(y) + m));
  };
  const wrapOut = (p) => {
    const y = p.y, x = (p.x - ax) / hw(y), z = (p.z - az) / ht(y);
    const n = V3(Math.sign(x) * Math.pow(Math.abs(x), PW - 1) / hw(y), 0, Math.sign(z) * Math.pow(Math.abs(z), PW - 1) / ht(y));
    return n.lengthSq() > 1e-9 ? n.normalize() : V3(0, 0, 1);
  };
  const U2 = { uWind: wind, uGrow: { value: 1.4 }, uLoop: { value: 0 }, uLoopT: { value: 0 }, uGraceA: { value: V3(ax, 1.15, az) }, uGraceB: { value: V3(ax, 2.9, az) }, uGraceK: { value: 1 } };
  const paths = [];
  const helix = (y0, y1, th0, th1, m, n) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, y = y0 + (y1 - y0) * Math.pow(k, 0.92), p = wrapPt(y, th0 + (th1 - th0) * k, m);
      pts.push({ p, out: wrapOut(p), free: 0 });
    }
    return pts;
  };
  const zF = az + P3.guardT / 2 + 0.02;
  const H = P3.guardH;
  const topE = [[0.12, H * 0.62], [0.28, H * 0.5], [sg * 0.55, H * 0.18 - dr * 0.18], [sg * 0.82, -dr * 0.55], [sg * 0.95, -dr * 0.95]];
  const botE = [[0.16, -H * 0.72], [0.25, -H * 0.55], [sg * 0.5, -H * 0.35 - dr * 0.18], [sg * 0.74, -dr * 0.62 - H * 0.2], [sg * 0.86, -dr * 1.08]];
  const edge = (E, x) => {
    if (x <= E[0][0]) return E[0][1];
    for (let i = 0; i < E.length - 1; i++) if (x <= E[i + 1][0]) return E[i][1] + (E[i + 1][1] - E[i][1]) * (x - E[i][0]) / (E[i + 1][0] - E[i][0]);
    return E[E.length - 1][1];
  };
  const arm = (side, x0, x1, m) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12, x = x0 + (x1 - x0) * k;
      const y = gy + THREE.MathUtils.lerp(edge(botE, x), edge(topE, x), 0.6 + 0.2 * Math.sin(k * 8.5 + side));
      pts.push({ p: V3(ax + side * x, y, zF + m + 3e-3 * Math.sin(k * 13)), out: V3(side * 0.12, 0.3, 1).normalize(), free: 0.04 * k });
    }
    return pts;
  };
  const bridge = (side) => [
    { p: V3(ax + side * 0.19, 3.34, az + 0.03), out: V3(side, 0, 0.6).normalize(), free: 0 },
    { p: V3(ax + side * 0.22, gy + edge(botE, 0.22) + 0.02, zF + 0.012), out: V3(side * 0.3, 0, 1).normalize(), free: 0 }
  ];
  const hang = (from, dropLen, side, curl, n = 9) => {
    const pts = [];
    const ph = R2() * 6.28, bow = 0.045 + R2() * 0.04;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const p = from.clone().add(V3(
        side * (bow * Math.sin(k * Math.PI * 1.15) + 0.02 * Math.sin(k * 5.3 + ph) + curl * Math.pow(k, 3)),
        -dropLen * k * (1 - 0.07 * Math.sin(k * Math.PI)) + 0.05 * Math.pow(k, 6),
        0.05 * Math.sin(k * 2.6 + ph) + 0.03 * k
      ));
      pts.push({ p, out: V3(side * 0.3, 0, 1).normalize(), free: Math.pow(k, 1.1) });
    }
    return pts;
  };
  {
    const h = helix(2.45, 3.27, Math.PI + 0.9, 0.08, 0.012, 40);
    const a = arm(1, 0.25, sg * 0.8, 0.012);
    const end = a[a.length - 1].p;
    paths.push({ pts: [...h, ...bridge(1), ...a, ...hang(end, 0.62, 1, -0.06)], r0: 0.0105, born0: 0.08, dur: 0.62, seed: 1 });
    const mid = a[5].p;
    paths.push({ pts: [{ p: mid, out: V3(0, 0, 1), free: 0.05 }, ...hang(mid, 0.34, 1, 0.04, 6)], r0: 65e-4, born0: 0.62, dur: 0.22, seed: 2 });
  }
  {
    const h = helix(2.15, 3.27, -0.75, Math.PI - 0.08, 0.012, 40);
    const a = arm(-1, 0.25, sg * 0.74, 0.012);
    const end = a[a.length - 1].p;
    paths.push({ pts: [...h, ...bridge(-1), ...a, ...hang(end, 0.88, -1, 0.07)], r0: 0.0105, born0: 0.14, dur: 0.6, seed: 3 });
    const mid = a[4].p;
    paths.push({ pts: [{ p: mid, out: V3(0, 0, 1), free: 0.05 }, ...hang(mid, 0.26, -1, -0.03, 5)], r0: 6e-3, born0: 0.64, dur: 0.2, seed: 4 });
  }
  {
    const y0 = (baseTop ? baseTop.y : 1) + 0.1;
    paths.push({ pts: helix(y0, 2.2, Math.PI * 0.95, -Math.PI * 0.7, 0.011, 34), r0: 95e-4, born0: 0, dur: 0.45, seed: 5 });
  }
  if (baseTop) {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const a = -0.35 + i / 26 * (Math.PI + 0.7);
      const dip = Math.max(0, Math.sin(a * 3.2 + 0.6)) * 0.045;
      const p = V3(baseTop.x + Math.cos(a) * baseTop.rx * 1.01, baseTop.y + 0.015 - dip + 8e-3 * Math.sin(a * 11), baseTop.z + Math.sin(a) * (baseTop.rz ?? baseTop.rx) * 1.01);
      pts.push({ p, out: V3(Math.cos(a), 0.45, Math.sin(a)).normalize(), free: dip * 4 });
    }
    paths.push({ pts, r0: 95e-4, born0: 0.02, dur: 0.5, seed: 6, tip: 0.7 });
  }
  const G = new THREE.Group();
  G.name = "vines";
  const stemMat = tuneMat(
    Object.assign(new THREE.MeshStandardMaterial({ color: 16777215, roughness: 0.9, metalness: 0, envMapIntensity: 0.2 }), { defines: { USE_UV: "" } }),
    "vine-stem",
    {
      head: "attribute vec3 aCtr; varying float vAge;",
      begin: `vec3 transformed = mix(aCtr, position, smoothstep(aBorn, aBorn + .035, uGrow)); vAge = aBorn;`
    },
    {
      head: "varying float vAge;",
      map: `{ float st=.5+.5*sin(vUv.x*1.7+sin(vUv.x*.31)*3.)*sin(vUv.y*6.283*3.+vUv.x*.2);
        vec3 bark=mix(vec3(.035,.028,.018),vec3(.07,.058,.034),st);
        diffuseColor.rgb=mix(bark,vec3(.05,.075,.03),smoothstep(.3,.8,vAge)*.6); }`,
      emit: "totalEmissiveRadiance+=graceThrough(diffuseColor.rgb,.2);"
    },
    U2
  );
  const stems = [];
  for (const path of paths) {
    const S = stemGeometry(path.pts, path);
    const mesh = new THREE.Mesh(S.g, stemMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    G.add(mesh);
    stems.push({ ...S, path });
  }
  const leafM = [], leafA = [], flowerM = [], flowerA = [];
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  const up = V3(0, 1, 0);
  for (const S of stems) {
    const { curve, len, path } = S;
    const outAt = (s) => {
      const f = s * (path.pts.length - 1), i = Math.min(Math.floor(f), path.pts.length - 2), k = f - i;
      return path.pts[i].out.clone().lerp(path.pts[i + 1].out, k).normalize();
    };
    let side = 1;
    for (let d = 0.02 + R2() * 0.02; d < len - 0.015; d += 0.022 + R2() * 0.016) {
      const s = d / len, p = curve.getPointAt(s), tan = curve.getTangentAt(s), out = outAt(s);
      const free = S.at("free", s), born = path.born0 + s * path.dur;
      side = -side;
      const perp = V3().crossVectors(tan, out).normalize();
      const dir = perp.clone().multiplyScalar(side * 0.85).addScaledVector(tan, 0.35 + R2() * 0.3).addScaledVector(out, 0.5 + R2() * 0.3).addScaledVector(up, free > 0.3 ? -0.35 : 0.1).add(V3(R2() - 0.5, R2() - 0.5, R2() - 0.5).multiplyScalar(0.35)).normalize();
      const face = out.clone().addScaledVector(dir, -out.dot(dir)).normalize();
      const X = V3().crossVectors(dir, face).normalize();
      tmpM.makeBasis(X, dir, face);
      const size = (0.055 + R2() * 0.04) * (1 - 0.35 * s) * (path.r0 > 8e-3 ? 1 : 0.8) * (1 - 0.55 * Math.pow(free, 1.3));
      tmpM.scale(sc.set(size, size, size)).setPosition(p.clone().addScaledVector(out, path.r0 * 0.6));
      leafM.push(tmpM.clone());
      leafA.push([free, born + 0.02, R2(), R2()]);
    }
    for (let d = 0.1 + R2() * 0.1; d < len - 0.02; d += 0.13 + R2() * 0.12) {
      const s = d / len, p = curve.getPointAt(s), out = outAt(s), tan = curve.getTangentAt(s);
      const free = S.at("free", s), born = path.born0 + s * path.dur;
      const n = 1 + Math.floor(R2() * 2.6);
      for (let c = 0; c < n; c++) {
        const perp = V3().crossVectors(tan, out).normalize();
        const off = perp.clone().multiplyScalar((R2() - 0.5) * 0.05).addScaledVector(tan, (R2() - 0.5) * 0.04).addScaledVector(out, 0.012 + R2() * 0.012);
        const axisF = out.clone().addScaledVector(up, 0.25 - (free > 0.3 ? 0.45 : 0)).add(V3(R2() - 0.5, R2() - 0.5, R2() - 0.5).multiplyScalar(0.5)).normalize();
        q.setFromUnitVectors(up, axisF);
        const bud = R2() < 0.34 ? 1 : 0, size = (bud ? 0.014 + R2() * 0.01 : 0.024 + R2() * 0.036) * (1 - 0.2 * s) * (1 - 0.45 * Math.pow(free, 1.3));
        tmpM.compose(p.clone().add(off), q.multiply(new THREE.Quaternion().setFromAxisAngle(up, R2() * 6.28)), sc.set(size, size, size));
        flowerM.push(tmpM.clone());
        flowerA.push([free, born + 0.05 + c * 0.02, R2(), bud]);
      }
    }
    {
      const p = curve.getPointAt(1), out = outAt(1), tan = curve.getTangentAt(1);
      q.setFromUnitVectors(up, tan.clone().addScaledVector(out, 0.5).normalize());
      tmpM.compose(p, q, sc.set(0.016, 0.016, 0.016));
      flowerM.push(tmpM.clone());
      flowerA.push([S.at("free", 1), path.born0 + path.dur, R2(), 1]);
    }
  }
  const inst = (geo, mats, attrs, mat2) => {
    const m = new THREE.InstancedMesh(geo, mat2, mats.length);
    mats.forEach((M, i) => m.setMatrixAt(i, M));
    const f = new Float32Array(attrs.length), b = new Float32Array(attrs.length), s = new Float32Array(attrs.length), k = new Float32Array(attrs.length);
    attrs.forEach(([a0, a1, a2, a3], i) => {
      f[i] = a0;
      b[i] = a1;
      s[i] = a2;
      k[i] = a3;
    });
    geo.setAttribute("aFree", new THREE.InstancedBufferAttribute(f, 1));
    geo.setAttribute("aBorn", new THREE.InstancedBufferAttribute(b, 1));
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(s, 1));
    geo.setAttribute("aKind", new THREE.InstancedBufferAttribute(k, 1));
    m.frustumCulled = false;
    m.receiveShadow = true;
    return m;
  };
  const leafMat = tuneMat(
    Object.assign(new THREE.MeshStandardMaterial({ color: 16777215, roughness: 0.5, metalness: 0, side: THREE.DoubleSide }), { defines: { USE_UV: "" } }),
    "vine-leaf",
    {
      head: "attribute float aSeed, aKind; varying float vSeed, vKind;",
      begin: `vec3 transformed = position;
        // flutter on the stalk, more toward the tip
        transformed.z += (sin(uWind*(4.3+aSeed*2.)+aSeed*40.+position.y*3.)*.06+sin(uWind*9.1+aSeed*17.)*.025)*position.y*(1.+aFree*2.);
        transformed.x += sin(uWind*3.1+aSeed*23.)*.04*position.y;
        { float lw=loopWave(aBorn,aSeed);
          // unfurling: the blade curls in about its rib and shrinks a little, then opens
          transformed.x *= 1.-.3*lw; transformed.z += lw*.14*abs(position.x)*position.y;
          transformed *= 1.-.1*lw; }
        transformed *= smoothstep(aBorn, aBorn+.06, uGrow);
        vSeed = aSeed; vKind = aKind;`
    },
    {
      head: "varying float vSeed, vKind;",
      map: `{ float mid=abs(vUv.x-.5)*2., al=vUv.y;
        // deep green to sage, a few turned gold with the season
        vec3 g0=mix(vec3(.022,.042,.016),vec3(.05,.072,.03),vSeed);
        vec3 g1=mix(vec3(.06,.088,.035),vec3(.1,.12,.05),vSeed);
        vec3 col=mix(g0,g1,al*.6+mid*.3);
        float autumn=smoothstep(.9,.97,vKind);
        col=mix(col,mix(vec3(.2,.1,.025),vec3(.3,.2,.05),vSeed),autumn);
        float rib=smoothstep(.07,.0,mid)*smoothstep(1.,.2,al);
        float side=smoothstep(.09,.0,abs(fract(al*6.5-mid*2.3)-.5)-.41)*smoothstep(.95,.3,mid)*(1.-rib);
        col=mix(col,col*1.9+vec3(.03,.035,.01),rib*.7+side*.35);
        col*=.85+.3*smoothstep(.7,1.,mid);                        // a paler rim
        col=mix(col,vec3(.12,.075,.03),smoothstep(.85,1.,al)*vSeed*.4);   // dry at the tip
        diffuseColor.rgb=col; }`,
      rough: "roughnessFactor=.5+.25*vSeed;",
      emit: "totalEmissiveRadiance+=graceThrough(diffuseColor.rgb*1.6,1.);"
    },
    U2
  );
  const leaves = inst(leafGeometry(), leafM, leafA, leafMat);
  leaves.castShadow = true;
  G.add(leaves);
  const flowerMat = tuneMat(
    new THREE.MeshStandardMaterial({ color: 16777215, roughness: 0.55, metalness: 0, side: THREE.DoubleSide }),
    "vine-flower",
    {
      head: `attribute vec4 aPet; attribute float aSeed, aKind; varying vec4 vPet; varying float vSeed, vKind;
        float fOpen(){ float o=smoothstep(aBorn+.04,aBorn+.3,uGrow)*(.88+.12*sin(uWind*.5+aSeed*9.))*(1.-.38*loopWave(aBorn,aSeed));
          return aKind>.5 ? o*.12 : o; }
        vec3 petalTurn(vec3 v, bool isPos){
          if(aPet.w>.5) return v;
          float lift=mix(1.38,.22+.1*aSeed,fOpen())+.06*sin(uWind*1.3+aSeed*7.+aPet.z*2.);
          float c=cos(lift), s=sin(lift);
          v=vec3(v.x*c-v.y*s, v.x*s+v.y*c, v.z);
          float cp=cos(aPet.z), sp=sin(aPet.z);
          v=vec3(v.x*cp+v.z*sp, v.y, -v.x*sp+v.z*cp);
          if(isPos) v+=vec3(cp,0.,-sp)*${HINGE.toFixed(3)};
          return v; }`,
      normal: "vec3 objectNormal = petalTurn(normal, false);",
      begin: `vec3 transformed = petalTurn(position, true);
        // nodding on the stem
        transformed.x += sin(uWind*1.7+aSeed*31.)*.06*(1.+aFree*3.);
        transformed *= smoothstep(aBorn, aBorn+.08, uGrow)*(1.-.05*loopWave(aBorn,aSeed));
        vPet = aPet; vSeed = aSeed; vKind = aKind;`
    },
    {
      head: "varying vec4 vPet; varying float vSeed, vKind;",
      map: `{ vec3 ivory=vec3(.66,.62,.54);
        vec3 tint=vSeed<.62 ? ivory : vSeed<.86 ? vec3(.78,.7,.86) : vec3(.9,.78,.5);
        float r=vPet.x, w=vPet.y;
        vec3 col=mix(vec3(.95,.72,.34),tint,smoothstep(.0,.45,r));              // warm at the throat
        col*=1.-.12*smoothstep(.1,.0,abs(fract(w*2.5+.5)-.5))*smoothstep(.1,.5,r);   // faint veins
        col*=.9+.1*smoothstep(.95,.7,r);
        if(vPet.w>.5) col=vec3(.9,.62,.22);                                    // the heart
        if(vKind>.5) col=mix(col,vec3(.5,.55,.3),.5);                          // buds are still green-tipped
        diffuseColor.rgb=col; }`,
      rough: "roughnessFactor=vPet.w>.5 ? .4 : .6;",
      // lit by the grace, not lit from inside: a faint translucency only, so they
      // read as petals, not a string of lights
      emit: `totalEmissiveRadiance+=graceThrough(diffuseColor.rgb*.45,.5);
        if(vPet.w>.5) totalEmissiveRadiance+=vec3(1.,.6,.2)*.06*uGraceK;`
    },
    U2
  );
  const flowers = inst(flowerGeometry(), flowerM, flowerA, flowerMat);
  G.add(flowers);
  return {
    group: G,
    uniforms: U2,
    counts: { stems: stems.length, leaves: leafM.length, flowers: flowerM.length },
    setGrow(k) {
      U2.uGrow.value = k;
    },
    setLoop(k, t) {
      U2.uLoop.value = k;
      U2.uLoopT.value = t;
    }
  };
}
var V3, COMMON_V, PROJECT_WIND, TRANS_F, HINGE;
function frames(C) {
  const n = C.length, T = [], N = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)];
    T.push(new THREE.Vector3().subVectors(b, a).normalize());
  }
  let n0 = new THREE.Vector3(0, 0, 1);
  if (Math.abs(T[0].dot(n0)) > 0.9) n0.set(1, 0, 0);
  n0.sub(T[0].clone().multiplyScalar(T[0].dot(n0))).normalize();
  N.push(n0);
  B.push(new THREE.Vector3().crossVectors(T[0], n0));
  for (let i = 1; i < n; i++) {
    const ax = new THREE.Vector3().crossVectors(T[i - 1], T[i]);
    const sl = ax.length();
    const v = N[i - 1].clone();
    if (sl > 1e-6) {
      ax.divideScalar(sl);
      v.applyAxisAngle(ax, Math.asin(Math.min(1, sl)));
    }
    v.sub(T[i].clone().multiplyScalar(T[i].dot(v))).normalize();
    N.push(v);
    B.push(new THREE.Vector3().crossVectors(T[i], v));
  }
  return { T, N, B };
}
function braid(paths, seed = 1) {
  const r = rng2(seed), subs = [];
  paths.forEach((p, pi) => {
    const curve = new THREE.CatmullRomCurve3(p.pts, false, "centripetal");
    const len = curve.getLength();
    const n = Math.max(6, Math.ceil(len / 0.01));
    const rAt = (u) => {
      const f = u * (p.rad.length - 1);
      const i = Math.min(p.rad.length - 2, Math.floor(f));
      const t = f - i;
      const s = t * t * (3 - 2 * t);
      return p.rad[i] * (1 - s) + p.rad[i + 1] * s;
    };
    const C = [], rads = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      C.push(curve.getPointAt(u));
      rads.push(rAt(u));
    }
    const F = frames(C);
    const rMax = Math.max(...p.rad);
    const k = p.braid ?? (rMax > 0.055 ? 3 : rMax > 0.028 ? 2 : 1);
    const turn = (0.55 + r() * 0.5) * (r() > 0.5 ? 1 : -1);
    const ph0 = r() * TAU;
    for (let s = 0; s < k; s++) {
      const ph = ph0 + s / k * TAU + (r() - 0.5) * 0.6;
      const sc = k === 3 ? 0.62 : k === 2 ? 0.7 : 1;
      const off = k === 1 ? 0 : k === 3 ? 0.46 : 0.38;
      const endU = k === 1 ? 1 : 1 - r() * 0.12, startU = k === 1 ? 0 : r() * 0.04;
      const pts = [], rr = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        if (u < startU || u > endU) continue;
        const sArc = u * len;
        const a = ph + sArc / turn * TAU;
        const d = rads[i] * off * (1 + 0.25 * noise3(sArc * 2.1, pi * 3.7, s * 5.3));
        const c = C[i].clone().addScaledVector(F.N[i], Math.cos(a) * d).addScaledVector(F.B[i], Math.sin(a) * d);
        const swell = 1 + 0.22 * noise3(sArc * 3.3 + s * 11, pi * 1.7, 0.5);
        let rad = rads[i] * sc * swell;
        const e = Math.min((u - startU) / 0.05, (endU - u) / 0.07);
        if (k > 1 && e < 1) rad *= 0.35 + 0.65 * Math.max(0, e);
        pts.push(c);
        rr.push(Math.max(15e-4, rad));
      }
      if (pts.length > 3) subs.push({ C: pts, rad: rr, kind: p.kind || 0, red: p.red || null, id: subs.length, pid: pi, grain: turn });
    }
  });
  return subs;
}
function traceAO(vox, px, py, pz, nx, ny, nz, self = -1, maxD = 0.36) {
  let tx = Math.abs(nx) < 0.9 ? 1 : 0, ty = tx ? 0 : 1, tz = 0;
  let bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
  let l = Math.hypot(bx, by, bz);
  bx /= l;
  by /= l;
  bz /= l;
  const cx = by * nz - bz * ny, cy = bz * nx - bx * nz, cz = bx * ny - by * nx;
  const st = vox.cell * 1.1, o0 = vox.cell * 1.6;
  let vis = 0, wsum = 0;
  for (const [a, b, c] of DIRS) {
    const dx = bx * a + cx * b + nx * c, dy = by * a + cy * b + ny * c, dz = bz * a + cz * b + nz * c;
    let hit = 0;
    for (let t = o0; t < maxD; t += st * (1 + t * 3)) {
      if (vox.solid(px + dx * t, py + dy * t, pz + dz * t, self)) {
        hit = 1 - Math.pow(t / maxD, 1.4) * 0.8;
        break;
      }
    }
    const w = c;
    vis += (1 - hit) * w;
    wsum += w;
  }
  return vis / wsum;
}
function tubeArrays(S) {
  const C = S.C, n = C.length - 1;
  const F = frames(C);
  const rMax = Math.max(...S.rad);
  const M = Math.max(7, Math.min(26, Math.round(rMax * TAU / 9e-3)));
  const pos = new Float32Array((n + 1) * (M + 1) * 3), uv = new Float32Array((n + 1) * (M + 1) * 2), ridge = new Float32Array((n + 1) * (M + 1));
  const around = Math.max(1, Math.round(rMax * TAU / 0.16));
  const seed = S.id * 13.7;
  const nR = Math.max(4, Math.round(rMax * TAU / 0.022));
  let sArc = 0;
  for (let i = 0; i <= n; i++) {
    if (i > 0) sArc += C[i].distanceTo(C[i - 1]);
    const r0 = S.rad[i];
    const tw = sArc / S.grain * TAU * 0.7;
    const flat = 0.14 * noise3(sArc * 1.3, seed, 2);
    for (let j = 0; j <= M; j++) {
      const th = j / M * TAU;
      const g = th + tw;
      const rid = Math.pow(Math.abs(Math.sin(g * nR * 0.5 + 1.6 * noise3(Math.cos(th) * 1.4 + seed, Math.sin(th) * 1.4, sArc * 4))), 0.6);
      const lob = 0.14 * noise3(Math.cos(th) * 1.2 + seed, Math.sin(th) * 1.2, sArc * 1.8);
      const fine = 0.05 * noise3(Math.cos(g) * 7 + seed, Math.sin(g) * 7, sArc * 5);
      const k = 1 + lob + fine + (rid - 0.6) * 0.3 + flat * Math.cos(2 * th);
      const rr = r0 * Math.max(0.5, k);
      const ct = Math.cos(th), sn = Math.sin(th);
      const o = i * (M + 1) + j;
      pos[o * 3] = C[i].x + (F.N[i].x * ct + F.B[i].x * sn) * rr;
      pos[o * 3 + 1] = C[i].y + (F.N[i].y * ct + F.B[i].y * sn) * rr;
      pos[o * 3 + 2] = C[i].z + (F.N[i].z * ct + F.B[i].z * sn) * rr;
      ridge[o] = rid;
      uv[o * 2] = j / M * around;
      uv[o * 2 + 1] = sArc / 0.24;
    }
  }
  const nor = new Float32Array(pos.length);
  const P3 = (i, j) => {
    j = (j % M + M) % M;
    const o = (i * (M + 1) + j) * 3;
    return o;
  };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= M; j++) {
    const a = P3(i, j + 1), b = P3(i, j - 1), c = P3(Math.min(n, i + 1), j), d = P3(Math.max(0, i - 1), j);
    const ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2];
    const vx = pos[c] - pos[d], vy = pos[c + 1] - pos[d + 1], vz = pos[c + 2] - pos[d + 2];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const o = (i * (M + 1) + j) * 3;
    if ((pos[o] - C[i].x) * nx + (pos[o + 1] - C[i].y) * ny + (pos[o + 2] - C[i].z) * nz < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    nor[o] = nx;
    nor[o + 1] = ny;
    nor[o + 2] = nz;
  }
  const index = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  return { pos, nor, uv, ridge, index, count: (n + 1) * (M + 1), M, n };
}
var TAU, Voxels, DIRS;
function onFont(px, py, rad) {
  const kz = 1 / (FIT && FIT.gFontZ || 1);
  const dir = new THREE.Vector3((px - REF.cx) / REF.f, -(py - REF.cy) / REF.f, -1 * kz);
  const o = new THREE.Vector3(CAM.x - FONT.x - (FIT.x || 0), CAM.y, (CAM.z - FONT.z) * kz);
  const a = dir.x * dir.x + dir.z * dir.z, b = 2 * (o.x * dir.x + o.z * dir.z), c = o.x * o.x + o.z * o.z - rad * rad;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return new THREE.Vector3(CAM.x + dir.x * t, CAM.y + dir.y * t, CAM.z - t);
}
function fontRadius(y) {
  if (y > FONT.top) return 0;
  if (y > 0.84) return FONT.rim;
  if (y > 0.74) return 0.58;
  if (y > 0.3) return 0.5;
  if (y > 0.16) return 0.57;
  return 0.66;
}
function P2([px, py, d, r]) {
  if (d === "g") {
    const z = groundZ(py, r * 0.6);
    const v = R(px, py, z);
    v.y = Math.max(v.y, r * 0.35);
    return v;
  }
  if (typeof d === "string" && d[0] === "f") {
    const extra = parseFloat(d.slice(1) || "0");
    const y0 = R(px, py, FONT.z).y;
    const v = onFont(px, py, fontRadius(y0) + r + extra + 0.01);
    if (v) return v;
    return R(px, py, FONT.z + 0.4);
  }
  return R(px, py, d);
}
function barkMaterial() {
  const m = new THREE.MeshStandardMaterial({
    map: TEX.bark_c,
    normalMap: TEX.bark_n,
    roughnessMap: TEX.bark_r,
    roughness: 1,
    vertexColors: true,
    normalScale: new THREE.Vector2(1.6, 1.6),
    color: 13222066,
    envMapIntensity: 0.35
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aRed; varying float vRed; varying float vChar; varying vec3 vWP;").replace("#include <color_vertex>", "#include <color_vertex>\nvRed = aRed; vChar = color.a; vColor = vec4(color.rgb, 1.0);").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.vertexShader = sh.vertexShader.replace("#include <color_pars_vertex>", "varying vec4 vColor;").replace(/#if defined\( USE_COLOR_ALPHA \)[\s\S]*?#endif\n/, "");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vRed; varying float vChar; varying vec3 vWP; varying vec4 vColor;\n" + GLSL_HASH).replace("#include <color_pars_fragment>", "").replace("#include <color_fragment>", `
        vec3 wood = diffuseColor.rgb;
        float lum = dot(wood, vec3(0.333));
        // charred roots: near-black with a faint grey sheen on the fibres
        wood = mix(wood, vec3(0.045, 0.043, 0.042) + wood * 0.1, vChar);
        // ember crust: crimson crystal flakes seated in the grooves of the upper trunk
        float n1 = vnoise(vWP * 38.0), n2 = vnoise(vWP * 11.0 + 7.0);
        float crust = smoothstep(0.62, 0.8, n2 * 0.75 + (0.55 - lum) * 0.5 + n1 * 0.2) * vRed;
        vec3 redc = mix(vec3(0.16, 0.03, 0.02), vec3(0.62, 0.34, 0.24), smoothstep(0.3, 0.75, n1));
        wood = mix(wood, redc, crust);
        diffuseColor.rgb = wood * vColor.rgb;
      `).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.45, crust * 0.8);").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.9, 0.12, 0.05) * crust * smoothstep(0.7, 0.95, n1) * 0.25;");
  };
  return m;
}
function addWind(sh, amp, y0, y1, r0 = 0, r1 = 1e-3) {
  sh.uniforms.uWind = WIND.t;
  sh.uniforms.uWindAxis = WIND.axis;
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uWind; uniform vec3 uWindAxis;").replace("#include <begin_vertex>", "#include <begin_vertex>\n" + windGLSL(amp, y0, y1, r0, r1));
}
function buildSword(env) {
  const G = new THREE.Group();
  const { tip, guard, top } = SWORD;
  const steel = new THREE.MeshStandardMaterial({ color: 1908257, metalness: 0.85, roughness: 0.62, envMap: env, envMapIntensity: 0.18 });
  const rc = document.createElement("canvas");
  rc.width = 64;
  rc.height = 1024;
  const c = rc.getContext("2d");
  c.fillStyle = "#000";
  c.fillRect(0, 0, 64, 1024);
  const r = rng2(21);
  c.strokeStyle = "#fff";
  c.lineWidth = 3;
  c.lineCap = "round";
  for (let y = 60; y < 900; y += 44) {
    c.beginPath();
    const x0 = 32;
    const k = Math.floor(r() * 5);
    c.moveTo(x0, y);
    c.lineTo(x0, y + 30);
    if (k === 0) {
      c.moveTo(x0, y + 8);
      c.lineTo(x0 + 10, y);
      c.moveTo(x0, y + 18);
      c.lineTo(x0 - 10, y + 10);
    }
    if (k === 1) {
      c.moveTo(x0 - 10, y + 6);
      c.lineTo(x0 + 10, y + 24);
    }
    if (k === 2) {
      c.moveTo(x0, y + 15);
      c.lineTo(x0 + 11, y + 8);
      c.lineTo(x0 + 11, y + 22);
    }
    if (k === 3) {
      c.moveTo(x0 - 10, y);
      c.lineTo(x0, y + 12);
      c.lineTo(x0 + 10, y);
    }
    if (k === 4) {
      c.moveTo(x0 - 9, y + 30);
      c.lineTo(x0, y + 18);
      c.lineTo(x0 + 9, y + 30);
    }
    c.stroke();
  }
  const runeTex = new THREE.CanvasTexture(rc);
  const L = guard - tip, segs = 60;
  const sec = (w, th, fullerK) => [
    [-w, 0],
    [-w * 0.62, th * 0.42],
    [-w * 0.3, th * 0.5],
    [-w * 0.16, th * (0.5 - 0.3 * fullerK)],
    [0, th * (0.5 - 0.42 * fullerK)],
    [w * 0.16, th * (0.5 - 0.3 * fullerK)],
    [w * 0.3, th * 0.5],
    [w * 0.62, th * 0.42],
    [w, 0],
    [w * 0.62, -th * 0.42],
    [w * 0.3, -th * 0.5],
    [w * 0.16, -th * (0.5 - 0.3 * fullerK)],
    [0, -th * (0.5 - 0.42 * fullerK)],
    [-w * 0.16, -th * (0.5 - 0.3 * fullerK)],
    [-w * 0.3, -th * 0.5],
    [-w * 0.62, -th * 0.42]
  ];
  const K = 16, pos = [], uvs = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = tip + u * L;
    const tipK = Math.min(1, u / (SWORD.tipLen ?? 0.13));
    const leaf = SWORD.leaf ? 1 + SWORD.leaf * Math.exp(-Math.pow((u - 0.2) / 0.12, 2)) : 1;
    const core = SWORD.coreY ? 1 - THREE.MathUtils.smoothstep(y, SWORD.coreY, SWORD.coreY + 0.2) : 1;
    const w = ((SWORD.w0 ?? 0.085) * (1 - (SWORD.taper ?? 0.26) * (1 - u)) * leaf * Math.pow(tipK, 0.8) + 15e-4) * core;
    const th = 0.036 * (0.6 + 0.4 * tipK) * (0.5 + 0.5 * core);
    const fullerK = THREE.MathUtils.smoothstep(u, 0.2, 0.3) * (1 - THREE.MathUtils.smoothstep(u, 0.96, 1));
    const S = sec(w, th, fullerK);
    for (let k = 0; k < K; k++) {
      pos.push(S[k][0], y, S[k][1]);
      uvs.push(k / K, u);
    }
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < K; k++) {
    const a = i * K + k, b = i * K + (k + 1) % K, c2 = a + K, d = b + K;
    idx.push(a, b, c2, b, d, c2);
  }
  let bg = new THREE.BufferGeometry();
  bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  bg.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  bg.setIndex(idx);
  bg = bg.toNonIndexed();
  bg.computeVertexNormals();
  const bladeMat = steel.clone();
  bladeMat.onBeforeCompile = (sh) => {
    sh.uniforms.tRune = { value: runeTex };
    sh.uniforms.tBark = { value: TEX.bark_c };
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tRune, tBark;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float fu = abs(vUv.x - 0.25) < 0.09 || abs(vUv.x - 0.75) < 0.09 ? 1.0 : 0.0;
          vec2 ruv = vec2((fract(vUv.x * 2.0 + 0.5) - 0.5) / 0.18 + 0.5, vUv.y);
          float rn = texture2D(tRune, ruv).r * fu * smoothstep(0.25, 0.35, vUv.y) * (1.0 - smoothstep(0.88, 0.95, vUv.y));
          totalEmissiveRadiance += vec3(1.0, 0.62, 0.25) * rn * 0.0;
          diffuseColor.rgb *= 1.0 - rn * 0.6;
          // light pours up out of the font along the steel: the reference's bright streak above the blade
          float veil = smoothstep(0.31, 0.36, vUv.y) * (1.0 - smoothstep(0.4, 0.5, vUv.y));
          totalEmissiveRadiance += vec3(1.0, 0.86, 0.66) * veil * 0.55; }
      `);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nfloat wrapMetal = 0.0; float edgeK = 0.0; float grind = 0.5;\nfloat bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bh(i), bh(i + vec2(1, 0)), f.x), mix(bh(i + vec2(0, 1)), bh(i + vec2(1, 1)), f.x), f.y); }").replace("#include <map_fragment>", `#include <map_fragment>
        { // forged steel: bright bevelled edges, grinding streaks along the length, pitting and rust toward the point
          float d = min(min(abs(vUv.x), abs(vUv.x - 0.5)), abs(vUv.x - 1.0));
          edgeK = smoothstep(0.1, 0.0, d);
          grind = bn(vec2(vUv.x * 60.0, vUv.y * 5.0)) * 0.6 + bn(vec2(vUv.x * 160.0, vUv.y * 14.0)) * 0.4;
          float pit = smoothstep(0.72, 0.9, bn(vUv * vec2(90.0, 700.0)));
          float rust = smoothstep(0.2, 0.05, vUv.y) * smoothstep(0.5, 0.75, bn(vUv * vec2(9.0, 60.0)));
          diffuseColor.rgb *= 0.8 + 0.35 * grind + 0.55 * edgeK;
          diffuseColor.rgb *= 1.0 - 0.5 * pit;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.07, 0.05), rust * 0.3);
          edgeK *= 1.0 - rust;
        }`).replace("#include <map_fragment>", "#include <map_fragment>\n{ float wrapK = smoothstep(0.58, 0.64, vUv.y); float fib = texture2D(tBark, vec2(vUv.x * 1.5, vUv.y * 9.0)).r;\n  float vein = smoothstep(0.62, 0.7, fract(sin(floor(vUv.y * 60.0) * 12.9) * 43758.5)) * smoothstep(0.3, 0.1, abs(vUv.x - 0.5));\n  vec3 core = mix(vec3(0.66, 0.6, 0.5) * (0.55 + 0.6 * fib), vec3(0.36, 0.07, 0.06), vein * 0.8);\n  diffuseColor.rgb = mix(diffuseColor.rgb, core, wrapK); wrapMetal = wrapK; }").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - wrapMetal;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (fract(sin(dot(floor(vUv * vec2(40.0, 900.0)), vec2(12.9898, 78.233))) * 43758.5) - 0.5) * 0.12, 0.08, 1.0);\nroughnessFactor = mix(roughnessFactor, 0.85, wrapMetal);\nroughnessFactor = clamp(roughnessFactor * (0.75 + 0.5 * grind) - 0.3 * edgeK, 0.12, 1.0);");
  };
  bladeMat.defines = { USE_UV: "" };
  const blade = new THREE.Mesh(bg, bladeMat);
  blade.castShadow = true;
  G.add(blade);
  const dark = new THREE.MeshStandardMaterial({ color: 3814962, metalness: 1, roughness: 0.42, envMap: env, envMapIntensity: 0.9 });
  const bone = new THREE.MeshStandardMaterial({ color: 14076082, emissive: 1840914, roughness: 0.85, metalness: 0, map: TEX.bark_c, normalMap: TEX.bark_n, normalScale: new THREE.Vector2(1, 1) });
  bone.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGW;\n" + GLSL_HASH).replace("#include <map_fragment>", "#include <map_fragment>\n{ float n = vnoise(vGW * 70.0), m2 = vnoise(vGW * 18.0 + 4.0); float fl = smoothstep(0.72, 0.86, n * 0.6 + m2 * 0.5) * (0.4 + 0.6 * smoothstep(2.2, 2.8, vGW.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.035, 0.015), fl * 0.8); }").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.8, 0.58) * (0.45 + 0.55 * smoothstep(3.0, 1.5, vGW.y)) * smoothstep(1.3, 1.5, vGW.y);");
  };
  bone.customProgramCacheKey = () => "boneguard";
  const gm = SWORD.bare ? bone : dark;
  const gnarl = (pts, r0, r1, mat2, seed = 1, rs = 9, ts = 40) => {
    const cv = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    const g = new THREE.TubeGeometry(cv, ts, 1, rs, false), pp = g.attributes.position, cen = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < pp.count; i++) {
      const seg = Math.floor(i / (rs + 1)) / ts, j = i % (rs + 1);
      cv.getPointAt(Math.min(1, seg), cen);
      const wob = 1 + 0.22 * Math.sin(seg * 31 + seed + j * 2.1) * Math.sin(seg * 11 + j * 0.7 + seed * 3) + 0.12 * Math.sin(j * 4.2 + seg * 60);
      v.set(pp.getX(i), pp.getY(i), pp.getZ(i)).sub(cen).normalize().multiplyScalar((r0 + (r1 - r0) * seg) * wob).add(cen);
      pp.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat2);
    G.add(m);
    return m;
  };
  if (SWORD.bare) {
    const sleeve = bone.clone();
    sleeve.color = new THREE.Color(13812653);
    {
      const cg = new THREE.CylinderGeometry(0.034, 0.03, 0.09, 14, 3);
      const col = new THREE.Mesh(cg, sleeve);
      col.position.y = 1.41;
      col.scale.z = 0.7;
      G.add(col);
    }
    sleeve.onBeforeCompile = bone.onBeforeCompile;
    sleeve.customProgramCacheKey = bone.customProgramCacheKey;
    const y0 = 1.42, y1 = 2.72, NS = 5, lean = (y) => -0.12 * Math.exp(-Math.pow((y - 2.2) / 0.35, 2));
    for (let k = 0; k < NS; k++) {
      const pts = [];
      const ph = k / NS * Math.PI * 2;
      for (let i = 0; i <= 16; i++) {
        const t = i / 16, y = y0 + (y1 - y0) * t, a = ph + t * Math.PI * (1.6 + 0.3 * (k % 3));
        const hr = 0.03 + 0.055 * Math.pow(1 - t, 4) + 0.03 * Math.exp(-Math.pow((y - 2.2) / 0.3, 2)) + 6e-3 * Math.sin(t * 17 + k);
        pts.push([lean(y) + Math.cos(a) * hr * 1.2, y, Math.sin(a) * hr * 0.85]);
      }
      gnarl(pts, 0.026 - 4e-3 * (k % 2), 0.03, sleeve, 11 + k * 5, 10, 64);
    }
    gnarl([[-0.04, 2.48, 0], [-0.12, 2.36, 0.02], [-0.22, 2.22, 0.03], [-0.3, 2.1, 0.02], [-0.36, 1.98, 0]], 0.034, 0.02, sleeve, 71, 10, 40);
    gnarl([[-0.02, 2.55, -0.02], [-0.1, 2.4, -0.03], [-0.2, 2.22, -0.02], [-0.27, 2.08, -0.03]], 0.026, 0.016, sleeve, 73, 10, 40);
    {
      const gy0 = 2.4, gy1 = 3.27, gg = new THREE.CylinderGeometry(1, 1, gy1 - gy0, 16, 64);
      gg.translate(0, (gy0 + gy1) / 2, 0);
      const pp = gg.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const y = pp.getY(i), a = Math.atan2(pp.getZ(i), pp.getX(i)), rib = 1 + 0.16 * Math.pow(Math.abs(Math.sin(y * 70)), 3) + 0.05 * Math.sin(a * 3 + y * 9);
        const r2 = 0.05 * rib * (1 + 0.25 * Math.exp(-Math.pow((y - gy0) / 0.08, 2)));
        pp.setX(i, pp.getX(i) * r2);
        pp.setZ(i, pp.getZ(i) * r2 * 0.9);
      }
      gg.computeVertexNormals();
      const gm2 = sleeve.clone();
      gm2.color = new THREE.Color(15655631);
      gm2.emissive = new THREE.Color(0.22, 0.19, 0.15);
      gm2.onBeforeCompile = sleeve.onBeforeCompile;
      gm2.customProgramCacheKey = sleeve.customProgramCacheKey;
      const grip2 = new THREE.Mesh(gg, gm2);
      grip2.position.set(0, 0, 0.04);
      grip2.scale.set(1.15, 1, 1.1);
      G.add(grip2);
    }
    {
      const pg = new THREE.CylinderGeometry(0.03, 0.036, 0.2, 14, 20);
      const pp = pg.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const y = pp.getY(i), k = 1 + 0.14 * Math.pow(Math.abs(Math.sin(y * 95)), 4);
        pp.setX(i, pp.getX(i) * k);
        pp.setZ(i, pp.getZ(i) * k);
      }
      pg.computeVertexNormals();
      const pom2 = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 2827296, roughness: 0.7, metalness: 0.2, map: TEX.bark_c }));
      pom2.position.set(-0.035 - (SWORD.x + (SWORD.dx || 0)), 3.47, 0.01);
      G.add(pom2);
    }
    const ox = SWORD.x + (SWORD.dx || 0), W = (pts) => pts.map(([x, y, z]) => [x - ox, y, z]), rt0 = rng2(61);
    const crust = new THREE.MeshStandardMaterial({ color: 11049354, roughness: 0.9, map: TEX.bark_c, normalMap: TEX.bark_n, normalScale: new THREE.Vector2(1.6, 1.6) });
    crust.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vCW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCW;\n" + GLSL_HASH + GLSL_CRUST).replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = crustOver(diffuseColor.rgb * 0.85, vCW, 0.45 + 0.35 * smoothstep(-0.25, 0.2, vCW.x));").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.8, 0.58) * 0.2;");
    };
    crust.customProgramCacheKey = () => "guardcrust2";
    const knot = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), crust);
    {
      const pp = knot.geometry.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), k = 1 + 0.22 * noise3(x * 3.1, y * 3.1, z * 3.1) + 0.1 * noise3(x * 9, y * 9, z * 9);
        pp.setXYZ(i, x * k, y * k, z * k);
      }
      knot.geometry.computeVertexNormals();
    }
    knot.scale.set(0.115, 0.085, 0.09);
    knot.position.set(-0.03 - ox, 3.31, 0.01);
    G.add(knot);
    gnarl(W([[-0.03, 3.25, 0], [-0.12, 3.255, 0.01], [-0.21, 3.24, 0.02], [-0.29, 3.21, 0.02], [-0.352, 3.175, 0.015]]), 0.062, 0.012, crust, 21, 12, 40);
    gnarl(W([[0, 3.25, 0], [0.09, 3.26, 0.01], [0.18, 3.255, 0.015], [0.245, 3.235, 0.015], [0.275, 3.205, 0.01], [0.262, 3.175, 5e-3], [0.24, 3.165, 0]]), 0.06, 0.01, crust, 23, 12, 48);
    for (let k = 0; k < 12; k++) {
      const t = k / 11, x = -0.33 + t * 0.58, a = (rt0() - 0.5) * 2.2;
      gnarl(W([[x, 3.245, 0.02], [x + Math.sin(a) * 0.035, 3.245 + Math.cos(a) * 0.045, 0.03 + rt0() * 0.02]]), 0.016 * (1 - 0.5 * Math.abs(t - 0.5)), 1e-3, crust, 40 + k, 6, 6);
    }
    const thorn = crust.clone();
    thorn.color = new THREE.Color(4864563);
    thorn.onBeforeCompile = crust.onBeforeCompile;
    thorn.customProgramCacheKey = () => "guardcrust2";
    const rt = rng2(57);
    for (let k = 0; k < 7; k++) {
      const y = 2.8 + rt() * 0.3, len = 0.06 + rt() * 0.08, a = Math.PI * (0.8 + rt() * 0.4), up = (rt() - 0.5) * 0.8, x0 = -0.06 - rt() * 0.04, z0 = (rt() - 0.3) * 0.06;
      const pts = [[x0, y, z0]];
      for (let i = 1; i <= 3; i++) {
        const t = i / 3;
        pts.push([x0 + Math.cos(a) * len * t, y + up * len * t, z0 + 0.02 * t]);
      }
      gnarl(W(pts), 0.04 + rt() * 0.015, 0.012, thorn, 31 + k, 8, 10);
    }
    for (let k = 0; k < 5; k++) {
      const y = 2.8 + rt() * 0.3, x0 = -0.14 - rt() * 0.08, a = Math.PI * (0.7 + rt() * 0.6);
      gnarl(W([[x0, y, 0.02], [x0 + Math.cos(a) * 0.08, y + Math.sin(a) * 0.06, 0.03]]), 0.012, 1e-3, thorn, 51 + k, 6, 8);
    }
  }
  for (const s of SWORD.bare ? [] : [-1, 1]) {
    const qc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08 * s, guard + 0.02, 0),
      new THREE.Vector3(0.16 * s, guard + 0.03, 5e-3),
      new THREE.Vector3(0.24 * s, guard + 0, 0.01),
      new THREE.Vector3(0.29 * s, guard - 0.05, 0.015),
      new THREE.Vector3(0.3 * s, guard - 0.1, 0.02)
    ]);
    const q = new THREE.Mesh(new THREE.TubeGeometry(qc, 24, 1, 10, false), gm);
    const p = q.geometry.attributes.position;
    const cen = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const seg = Math.floor(i / 11) / 24;
      qc.getPointAt(Math.min(1, seg), cen);
      const rr = (SWORD.bare ? 0.036 : 0.028) * (1 - seg * 0.7);
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(cen).normalize().multiplyScalar(rr).add(cen);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    q.geometry.computeVertexNormals();
    G.add(q);
  }
  const lang = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.05), dark);
  lang.position.y = guard - 0.07;
  if (!SWORD.bare) G.add(lang);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(SWORD.bare ? 0.024 : 0.03, SWORD.bare ? 0.03 : 0.034, top - guard - 0.12, 14), new THREE.MeshStandardMaterial({ color: SWORD.bare ? 3023900 : 4863270, roughness: 0.8, metalness: 0, map: TEX.bark_c }));
  grip.position.y = guard + 0.06 + (top - guard - 0.12) / 2;
  if (!SWORD.bare) G.add(grip);
  if (!SWORD.bare) for (let i = 0; i < 9; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 6e-3, 6, 16), dark);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = i * 0.4;
    ring.position.y = guard + 0.09 + i * 0.022;
    G.add(ring);
  }
  const pom = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), dark);
  pom.position.y = top - 0.07;
  if (!SWORD.bare) G.add(pom);
  const pomBase = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8), dark);
  pomBase.scale.y = 0.6;
  pomBase.position.y = top - 0.13;
  if (!SWORD.bare) G.add(pomBase);
  G.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  G.position.set(SWORD.x + (SWORD.dx || 0), 0, SWORD.z);
  G.rotation.y = SWORD.bare ? 0 : 0.35;
  return G;
}
function buildCandles(group, lights) {
  const waxFor = (topY, lit = 1, bodyK = 2.2) => {
    const w = new THREE.ShaderMaterial({
      uniforms: { uTopY: { value: topY }, uLit: { value: lit }, uBodyK: { value: bodyK } },
      vertexShader: "varying float vWY; varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWY = wp.y; vN = normalize(normalMatrix * normal); vec4 mv = viewMatrix * wp; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
      fragmentShader: `varying float vWY; varying vec3 vN; varying vec3 vV; uniform float uTopY; uniform float uLit; uniform float uBodyK;
        void main(){ float d = max(uTopY - vWY, 0.0);
          float glow = exp(-d * 30.0), body = exp(-d * uBodyK);
          float rim = pow(clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), 0.6);
          vec3 c = vec3(0.2, 0.075, 0.02) * (0.35 + 0.65 * body) + vec3(1.0, 0.52, 0.15) * (0.26 * body + 0.8 * glow);
          gl_FragColor = vec4(c * (0.45 + 0.55 * rim) * mix(0.32, 1.0, uLit), 1.0);
          #include <colorspace_fragment>
        }`
    });
    return w;
  };
  const L = [
    [200, 705, 770, 0.022],
    [222, 731, 788, 0.022],
    [178, 737, 786, 0.021],
    [168, 753, 794, 0.019],
    [190, 780, 800, 0.02],
    [212, 786, 804, 0.02],
    [217, 777, 796, 0.017],
    [228, 781, 800, 0.017],
    [203, 791, 806, 0.018],
    [444, 726, 800, 0.022],
    [451, 748, 808, 0.017],
    [460, 781, 832, 0.023],
    [434, 795, 832, 0.022],
    [457, 822, 840, 0.02]
  ];
  const flames = [];
  const r = rng2(4);
  const mound = group.getObjectByName("mound"), rc = new THREE.Raycaster();
  for (const [px, fy, py, rad] of L) {
    const onStick = px === 200;
    const z = groundZ(onStick ? 790 : py);
    const base = R(px, onStick ? 790 : py, z);
    base.y = onStick ? R(px, py, z).y : 0;
    if (mound && !onStick) {
      rc.set(new THREE.Vector3(base.x, 2, z), new THREE.Vector3(0, -1, 0));
      const hit = rc.intersectObject(mound, false)[0];
      if (hit) base.y = Math.max(0, hit.point.y - 0.01);
    }
    const h = Math.max(0.012, R(px, fy + 3, z).y - base.y);
    const g = new THREE.CylinderGeometry(rad * 0.97, rad, h, 18, 6, false);
    g.translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i), zz = p.getZ(i);
      if (y > h - 2e-3) {
        const rr = Math.hypot(x, zz);
        if (rr < rad * 0.9) p.setY(i, y - 6e-3);
        else p.setY(i, y + (r() - 0.5) * 4e-3);
      }
      const a = Math.atan2(zz, x);
      const drip = Math.max(0, Math.sin(a * 3 + px) - 0.7) * 0.012 * (y / h);
      p.setX(i, x * (1 + drip / rad));
      p.setZ(i, zz * (1 + drip / rad));
    }
    g.computeVertexNormals();
    const wax = waxFor(base.y + h, px === 451 ? 0 : 1, px === 444 ? 6 : 2.2);
    const m = new THREE.Mesh(g, wax);
    m.position.copy(base);
    m.receiveShadow = true;
    group.add(m);
    for (let k = 0; k < (h > 0.08 ? 3 : h > 0.04 ? 1 : 0); k++) {
      const a = r() * 6.283, len = h * (0.2 + r() * 0.4);
      const dg = new THREE.CapsuleGeometry(rad * 0.14, len, 3, 6);
      const dr = new THREE.Mesh(dg, wax);
      dr.position.set(base.x + Math.cos(a) * rad * 0.97, base.y + h - len / 2 - 4e-3, base.z + Math.sin(a) * rad * 0.97);
      group.add(dr);
    }
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(15e-4, 15e-4, 0.014, 4), new THREE.MeshBasicMaterial({ color: 1182728 }));
    wick.position.set(base.x, base.y + h + 4e-3, base.z);
    group.add(wick);
    flames.push({ pos: new THREE.Vector3(base.x, base.y + h + 0.02, base.z), h: 0.035 + rad * 0.5, seed: r() * 100, s: { 444: 1.8, 434: 1.35, 460: 1.3, 451: 0, 457: 0.25, 168: 0.5, 203: 0.5, 190: 1.4, 217: 0.7, 228: 0.5, 222: 1.3, 200: 1.25 }[px] ?? (h < 0.03 ? 0.95 : 1) });
  }
  {
    const z = groundZ(790), b = R(201, 770, z);
    const brass = new THREE.MeshStandardMaterial({ color: 11569738, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide, emissive: new THREE.Color(0.28, 0.17, 0.07) });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.04, 20, 1, true), brass);
    cup.position.set(b.x, b.y - 0.01, z);
    group.add(cup);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, b.y - 0.03, 10), brass);
    stem.position.set(b.x, (b.y - 0.03) / 2, z);
    group.add(stem);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.07, 0.05, 16), brass);
    foot.position.set(b.x, 0.025, z);
    group.add(foot);
  }
  const fg = new THREE.PlaneGeometry(1, 1);
  const fm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute vec4 aF; attribute float aS; uniform float uTime; varying vec2 vUv; varying float vSeed;
      void main(){ vUv = uv; vSeed = aF.w;
        float fl = 1.0 + 0.12 * sin(uTime * 13.0 + aF.w) + 0.08 * sin(uTime * 23.0 + aF.w * 2.1);
        vec3 c = aF.xyz; vec4 mv = modelViewMatrix * vec4(c, 1.0);
        float h = 0.088 * fl * aS; mv.xy += vec2(position.x * h * 0.55, (position.y + 0.32) * h);
        mv.x += sin(uTime * 7.0 + aF.w) * 0.0015 * (position.y + 0.5);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying float vSeed; uniform float uTime;
      void main(){ vec2 p = vUv - vec2(0.5, 0.3);
        // teardrop: round bottom, pointed top
        float w = mix(0.22, 0.02, clamp(p.y / 0.62, 0.0, 1.0));
        if (p.y < 0.0) w = 0.22 * sqrt(max(0.0, 1.0 - pow(p.y / 0.22, 2.0)));
        float d = abs(p.x) / max(w, 1e-3);
        float body = smoothstep(1.0, 0.55, d) * smoothstep(-0.24, -0.12, p.y) * smoothstep(0.66, 0.2, p.y);
        float core = smoothstep(0.7, 0.0, d) * smoothstep(-0.2, -0.05, p.y) * smoothstep(0.35, 0.02, p.y);
        float blue = smoothstep(0.9, 0.3, d) * smoothstep(-0.24, -0.16, p.y) * smoothstep(-0.02, -0.12, p.y);
        vec3 col = vec3(1.0, 0.45, 0.1) * body * 6.5 + vec3(1.0, 0.78, 0.42) * core * 14.0 + vec3(0.1, 0.18, 0.6) * blue * 1.2;
        float halo = exp(-dot(p * vec2(1.3, 1.0), p * vec2(1.3, 1.0)) * 7.0) * 0.32;
        col += vec3(1.0, 0.45, 0.12) * halo;
        gl_FragColor = vec4(col, 1.0); }`
  });
  const inst = new THREE.InstancedMesh(fg, fm, flames.length);
  const aF = new Float32Array(flames.length * 4);
  const aS = new Float32Array(flames.length);
  flames.forEach((f, i) => {
    aF.set([f.pos.x, f.pos.y, f.pos.z, f.seed], i * 4);
    aS[i] = f.s;
    inst.setMatrixAt(i, new THREE.Matrix4());
  });
  fg.setAttribute("aS", new THREE.InstancedBufferAttribute(aS, 1));
  fg.setAttribute("aF", new THREE.InstancedBufferAttribute(aF, 4));
  inst.frustumCulled = false;
  inst.renderOrder = 10;
  group.add(inst);
  const cl = new THREE.PointLight(16742952, 0.65, 1.4, 2);
  cl.position.set(R(200, 0, groundZ(785)).x - 0.12, 0.34, groundZ(785) - 0.05);
  group.add(cl);
  const cr = new THREE.PointLight(16742952, 1, 0.72, 2);
  cr.position.set(0.24, 0.32, 0.92);
  group.add(cr);
  lights.push({ l: cl, base: 0.65, seed: 1, amp: 0.1 }, { l: cr, base: 1, seed: 2, amp: 0.1 });
  CAND[0].set(R(200, 0, groundZ(785)).x - 0.05, 0.3, groundZ(785) - 0.2, 2.1);
  CAND[1].set(R(446, 0, groundZ(815)).x, 0.18, groundZ(815) - 0.05, 0.6);
  CAND[2].set(0.42, 0.3, 1.1, 2.6);
  return fm;
}
function buildGlow(group) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uK: { value: 1 } },
    vertexShader: "varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime, uK; uniform vec2 uSize; uniform float uCoreX;
      ${GLSL_HASH}
      void main(){
        vec2 q = vec2((vUv.x - 0.5) * uSize.x, vUv.y * uSize.y);     // metres from the bottom centre
        float y = q.y;
        // billowing, grainy dust lit from inside: a broad soft body broken up by slow fbm,
        // vertical falling streaks and fine grain; brightest a third of the way up
        float t = uTime;
        float f1 = vnoise(vec3(q.x * 3.0, y * 2.2 - t * 0.06, 1.7)), f2 = vnoise(vec3(q.x * 6.5 + 3.0, y * 4.5 - t * 0.1, 5.2));
        float f3 = vnoise(vec3(q.x * 13.0 + 7.0, y * 9.0 - t * 0.16, 2.9));
        float fb = f1 * 0.5 + f2 * 0.32 + f3 * 0.18;
        float bill = 0.15 + 1.6 * smoothstep(0.28, 0.78, fb);
        float xs = q.x + (f1 - 0.5) * 0.12;
        float sig = 0.22 + 0.12 * (1.0 - smoothstep(0.0, 1.2, y));
        float lobe = 0.2 + 0.8 * exp(-pow((y - 0.72) / 0.32, 2.0));
        float body = exp(-xs * xs / (sig * sig)) * smoothstep(0.0, 0.06, y) * (1.0 - smoothstep(0.95, 1.45, y)) * lobe;
        float s1 = vnoise(vec3(q.x * 28.0, y * 1.6 + t * 0.22, 1.3)), s2 = vnoise(vec3(q.x * 80.0, y * 3.0 + t * 0.4, 4.1));
        float streak = 0.45 + 0.8 * s1 * s1 * s1 + 0.35 * s2 * s2;
        float grain = 0.85 + 0.3 * vnoise(vec3(q * 260.0, t * 2.0));
        float cx = q.x - uCoreX;
        float core = 0.0;
        float beam = exp(-pow(q.x - uCoreX * 0.6, 2.0) / 0.0012) * smoothstep(0.9, 1.3, y) * (1.0 - smoothstep(1.4, 1.9, y)) * 0.12;
        float basin = exp(-pow((y - 0.012) / 0.03, 2.0)) * exp(-q.x * q.x / 0.09) * 0.4;
        float a = (body * bill * streak * grain + core + beam + basin) * uK;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.64) * a * 0.36, 1.0);
      }`
  });
  const cx = SWORD.x, cz = SWORD.z;
  const H = 2.1, W = 1.4;
  const gx = R(322, 0, cz).x;
  const cards = [];
  for (const [dz, k] of []) {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m.clone());
    q.material.uniforms = { uTime: m.uniforms.uTime, uK: { value: k }, uSize: { value: new THREE.Vector2(W, H) }, uCoreX: { value: (cx - gx) * 0.55 } };
    q.position.set(gx, FONT.top - 0.02 + H / 2, cz + dz);
    q.renderOrder = 5;
    group.add(q);
    cards.push({ q, ox: gx - cx, dz });
  }
  const veilFS = m.fragmentShader.replace("uniform float uCoreX;", "uniform float uCoreX; uniform float uVeil;").replace("float sig = 0.22 + 0.12 * (1.0 - smoothstep(0.0, 1.2, y));", "float sig = 0.16 + 0.1 * (1.0 - smoothstep(0.0, 1.2, y));").replace("uniform float uVeil;", "uniform float uVeil; uniform float uBladeX;").replace(/gl_FragColor = vec4\(vec3\(1.0, 0.84, 0.64\) \* a \* [0-9.]+, 1.0\);/, "a *= mix(0.25, 1.0, smoothstep(uBladeX + 0.12, uBladeX - 0.2, q.x)); float av = clamp(a * uVeil, 0.0, 0.55); gl_FragColor = vec4(vec3(1.0, 0.8, 0.56) * a * 0.46, av);");
  for (const [dz, k, sw] of []) {
    const W2 = W * sw;
    const vm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTime: m.uniforms.uTime, uK: { value: k }, uSize: { value: new THREE.Vector2(W2, H) }, uCoreX: { value: 0 }, uVeil: { value: 0.9 }, uBladeX: { value: 0 } },
      vertexShader: m.vertexShader,
      fragmentShader: veilFS
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(W2, H), vm);
    q.position.set(R(326, 0, cz + dz).x, FONT.top - 0.02 + H / 2, cz + dz);
    q.renderOrder = 6;
    group.add(q);
    cards.push({ q, ox: q.position.x - cx, dz, veil: vm });
  }
  const n = 84, r = rng2(8);
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rad = Math.pow(r(), 1.5) * 0.45;
    pos.set([cx + Math.cos(a) * rad, SWORD.tip + r() * 2.2, cz + Math.sin(a) * rad], i * 3);
    seed[i] = r();
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const pm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { uTime: m.uniforms.uTime, uPx: { value: 1 } },
    vertexShader: `attribute float aSeed; uniform float uTime, uPx; varying float vA;
      void main(){ vec3 p = position; float t = uTime * (0.05 + aSeed * 0.08) + aSeed * 10.0;
        p.y = ${SWORD.tip.toFixed(3)} + mod(p.y - ${SWORD.tip.toFixed(3)} - t, 2.2);
        p.x += sin(t * 3.0 + aSeed * 30.0) * 0.03; p.z += cos(t * 2.3 + aSeed * 17.0) * 0.03;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = (0.4 + 0.6 * fract(aSeed * 7.13)) * smoothstep(0.0, 0.3, p.y - ${SWORD.tip.toFixed(3)}) * (1.0 - smoothstep(1.4, 2.2, p.y - ${SWORD.tip.toFixed(3)}));
        gl_PointSize = uPx * (1.2 + 2.0 * fract(aSeed * 3.7)) * 6.0 / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = exp(-dot(d, d) * 18.0) * vA; gl_FragColor = vec4(vec3(1.0, 0.75, 0.4) * a * 0.9, 1.0); }`
  });
  const pts = new THREE.Points(pg, pm);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  group.add(pts);
  const f = new THREE.Vector3(), rt = new THREE.Vector3(), dir = new THREE.Vector3(), hit = new THREE.Vector3(), bp = new THREE.Vector3();
  function aim(cam) {
    f.set(cam.position.x - cx, 0, cam.position.z - cz).normalize();
    rt.set(f.z, 0, -f.x);
    const rotY = Math.atan2(f.x, f.z);
    for (const c of cards) {
      c.q.position.set(cx + rt.x * c.ox + f.x * c.dz, c.q.position.y, cz + rt.z * c.ox + f.z * c.dz);
      c.q.rotation.y = rotY;
      if (c.veil) {
        bp.set(cx, 1.5, cz);
        dir.subVectors(bp, cam.position).normalize();
        const t = dir.dot(f) !== 0 ? f.dot(hit.subVectors(c.q.position, cam.position)) / dir.dot(f) : 0;
        hit.copy(cam.position).addScaledVector(dir, t).sub(c.q.position);
        c.veil.uniforms.uBladeX.value = hit.dot(rt) - 0.03;
      }
    }
  }
  return { m, pm, aim };
}
function buildShards(group, barkMat) {
  const list = [[291, 460, 0.25, 0.12, 0.44, 0.05], [367, 428, 0.2, 0.13, 0.4, -0.08], [340, 370, 0.12, 0.05, 0.17, 0.2]];
  const out = [];
  for (const [px, py, z, w, h, rot] of list) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 10, 40);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 0.5;
      const prof = Math.sin(Math.PI * Math.pow(y, 0.8)) ** 0.7;
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const jag = 0.78 + 0.22 * Math.abs(Math.sin(y * 31 + a * 2 + px)) * (0.6 + 0.4 * Math.sin(y * 71 + px));
      p.setX(i, p.getX(i) * w * 0.42 * prof * jag);
      p.setZ(i, p.getZ(i) * 0.012 * prof);
      p.setY(i, (y - 0.5) * h);
    }
    g.computeVertexNormals();
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * h / 0.32);
    const col = new Float32Array(p.count * 4).fill(1);
    for (let i = 0; i < p.count; i++) col[i * 4 + 3] = 0;
    g.setAttribute("color", new THREE.BufferAttribute(col, 4));
    g.setAttribute("aRed", new THREE.BufferAttribute(new Float32Array(p.count).fill(0.45), 1));
    const m = new THREE.Mesh(g, barkMat);
    m.position.copy(R(px, py, z));
    m.rotation.set(0.2, rot * 2, rot);
    m.castShadow = true;
    group.add(m);
    out.push({ m, y0: m.position.y, seed: px });
  }
  return out;
}
async function buildFont(group, opts = {}) {
  const font = await loadGLB("sword-shrine-assets/models/font.glb");
  let mesh = null;
  font.traverse((o) => {
    if (o.isMesh && !mesh) mesh = o;
  });
  font.updateMatrixWorld(true);
  const p = mesh.geometry.attributes.position, v = new THREE.Vector3();
  const pts = [];
  let ymin = 1e9, ymax = -1e9;
  for (let i = 0; i < p.count; i += 2) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    pts.push(v.x, v.y, v.z);
    ymin = Math.min(ymin, v.y);
    ymax = Math.max(ymax, v.y);
  }
  const Hm = ymax - ymin;
  let cx = 0, cz = 0, n = 0;
  const top = [];
  for (let i = 0; i < pts.length; i += 3) if (pts[i + 1] > ymax - Hm * 0.12) {
    top.push(i);
    cx += pts[i];
    cz += pts[i + 2];
    n++;
  }
  cx /= n;
  cz /= n;
  let rim = 0;
  for (const i of top) rim = Math.max(rim, Math.hypot(pts[i] - cx, pts[i + 2] - cz));
  let far = 0, fdx = 1, fdz = 0;
  for (let i = 0; i < pts.length; i += 3) if (pts[i + 1] < ymin + Hm * 0.35) {
    const dx = pts[i] - cx, dz = pts[i + 2] - cz, d = Math.hypot(dx, dz);
    if (d > far) {
      far = d;
      fdx = dx;
      fdz = dz;
    }
  }
  const stepAng = Math.atan2(fdz, fdx);
  const inner = new THREE.Group();
  inner.add(font);
  font.position.set(-cx, -ymin, -cz);
  const holder = new THREE.Group();
  holder.add(inner);
  const kx = FONT.rim / rim, ky = (opts.top || FONT.top) / Hm;
  inner.scale.set(kx, ky, kx);
  inner.rotation.y = stepAng - (opts.stepAng ?? -0.55);
  holder.position.set(FONT.x + (opts.x || 0), 0, FONT.z);
  holder.scale.z = opts.kz || 1;
  font.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material;
      m.envMapIntensity = 0.2;
      m.color = new THREE.Color(opts.color ?? 6972767);
      const topY = opts.top || FONT.top;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uEntry = { value: new THREE.Vector3(SWORD.x, topY, SWORD.z) };
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPW; varying vec3 vPN;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz; vPN = normalize(mat3(modelMatrix) * objectNormal);");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vPW; varying vec3 vPN; uniform vec3 uEntry;").replace("#include <map_fragment>", `#include <map_fragment>
          { float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 0.55) * vec3(0.97, 0.98, 1.02);
            float topK = smoothstep(${(topY - 0.2).toFixed(3)}, ${(topY - 0.15).toFixed(3)}, vPW.y) * smoothstep(0.35, 0.75, normalize(vPN).y);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.47, 0.37) * (0.6 + 0.8 * l), topK); }`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          { float d = length((vPW - uEntry) * vec3(1.0, 1.0, 0.7)); float up = smoothstep(${(topY - 0.24).toFixed(3)}, ${(topY - 0.12).toFixed(3)}, vPW.y);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * up * (1.4 / (1.0 + d * d / 0.05) + 0.9 * exp(-d * d / 0.5)); }`);
      };
      m.customProgramCacheKey = () => "pedestal" + topY.toFixed(3);
    }
  });
  holder.userData = { rim, Hm, stepAng, kx, ky };
  group.add(holder);
  return holder;
}
async function buildTreeGLB(group, F) {
  const root2 = await loadGLB(`sword-shrine-assets/models/${F.model}.glb`);
  let mesh;
  root2.traverse((o) => {
    if (o.isMesh) mesh = o;
  });
  root2.updateMatrixWorld(true);
  const geo = mesh.geometry.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  const bb = geo.boundingBox, H = bb.max.y - bb.min.y;
  const cx0 = (bb.min.x + bb.max.x) / 2, cz0 = (bb.min.z + bb.max.z) / 2;
  const p = geo.attributes.position, n = geo.attributes.normal;
  const cy = Math.cos(F.yaw * Math.PI / 180), sy = Math.sin(F.yaw * Math.PI / 180);
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  let ax = 0, na = 0;
  for (let i = 0; i < p.count; i++) if ((p.getY(i) - bb.min.y) / H > 0.985) {
    ax += (p.getX(i) - cx0) / H;
    na++;
  }
  ax /= Math.max(1, na);
  const bladeZ = (h) => F.bladeZ0 - F.lean * (h - 0.45);
  const bladeRimZ = bladeZ(F.hr);
  const bladeV = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    let x = (p.getX(i) - cx0) / H, h = (p.getY(i) - bb.min.y) / H, z = (p.getZ(i) - cz0) / H;
    let nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    const bm = h > 0.12 ? smooth(0.04, 0.022, Math.abs(x - ax)) * smooth(0.06, 0.03, Math.abs(z - bladeZ(h))) : 0;
    bladeV[i] = h > F.hr - 0.02 && h < 0.99 ? smooth(0.03, 0.018, Math.abs(x - ax)) * smooth(0.045, 0.025, Math.abs(z - bladeZ(h))) : 0;
    const up = Math.max(0, h - F.hr);
    z += F.lean * up;
    ny -= F.lean * nz;
    let y, vy;
    if (h < F.hr) {
      vy = F.rimY / F.hr;
      y = h * vy;
    } else if (h < F.hg) {
      vy = (F.guardY - F.rimY) / (F.hg - F.hr);
      y = F.rimY + (h - F.hr) * vy;
    } else {
      vy = (F.top - F.guardY) / (1 - F.hg);
      y = F.guardY + (h - F.hg) * vy;
    }
    const k = Math.max(smooth(F.hr - F.blend * 0.3, F.hr + F.blend, h), bm);
    const g = F.gFont + (F.gTree - F.gFont) * k;
    let X = (x - F.fx) * g + F.x + (F.xTop - F.x) * k;
    let Z2 = (z - F.fz) * g * (1 + (F.gFontZ - 1) * (1 - k)) + F.z;
    if (y > 0.1 && y < F.rimY - 0.06 && Z2 > 0 && X > -0.5 && X < 0.55) {
      const rr = Math.hypot(X, Z2), lim = 0.52 * F.gFontZ;
      const w = smooth(0.1, 0.2, y) * smooth(F.rimY - 0.06, F.rimY - 0.2, y) * smooth(-0.5, -0.3, X) * smooth(0.55, 0.4, X);
      if (rr > lim && w > 0) {
        const q = 1 + (lim / rr - 1) * w;
        X *= q;
        Z2 *= q;
      }
    }
    if (X < F.pullL) X = F.pullL + (X - F.pullL) * F.pullK;
    if (y < 0.45) {
      const r = Math.hypot(X, Z2), lim = F.sprawl;
      if (r > lim) {
        const r2 = lim + (r - lim) * (F.sprawlK + (1 - F.sprawlK) * smooth(0.45, 0.2, 0.45 - y) * 0);
        const q = r2 / r;
        X *= q;
        Z2 *= q;
      }
    }
    p.setXYZ(i, FONT.x + X, y, FONT.z + Z2);
    nx /= g;
    ny /= vy;
    nz /= g;
    const l = Math.hypot(nx, ny, nz) || 1;
    n.setXYZ(i, nx / l, ny / l, nz / l);
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  {
    let sx = 0, sz = 0, k = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > F.top - 0.06) {
      sx += p.getX(i);
      sz += p.getZ(i);
      k++;
    }
    if (k) {
      SWORD.x = sx / k;
      SWORD.z = sz / k;
    }
  }
  const pm0 = mesh.material;
  const mat2 = new THREE.MeshStandardMaterial({ map: pm0.map, normalMap: pm0.normalMap, roughnessMap: pm0.roughnessMap, metalnessMap: pm0.metalnessMap, roughness: pm0.roughness, metalness: pm0.metalness, envMapIntensity: 0.3, color: new THREE.Color(...F.tint), side: THREE.FrontSide });
  mat2.onBeforeCompile = (sh) => {
    sh.uniforms.uAxis = { value: new THREE.Vector3(SWORD.x, 0, SWORD.z) };
    sh.uniforms.uNoTop = { value: F.noTop ? 1 : 0 };
    sh.uniforms.uCutY = { value: F.cutY ?? 3.02 };
    if (F.noTop) addWind(sh, 0.08, 1.1, 3.3, 0.24, 0.95);
    sh.uniforms.uFontZ = { value: FONT.z };
    sh.uniforms.uClipY = { value: F.clipY ?? F.rimY - 0.07 };
    sh.uniforms.uBowl = { value: F.bowl || new THREE.Vector4(0, 0, 1e-3, 1e-3) };
    sh.uniforms.tCrack = { value: TEX.bark_c };
    sh.uniforms.uGlow = { value: new THREE.Vector3(1, 0.82, 0.62).multiplyScalar(1.15) };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;\nattribute float aAO; varying float vAO;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal); vAO = aAO;");
    sh.uniforms.uCand = { value: CAND };
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vAO; uniform vec3 uAxis; uniform float uNoTop; uniform float uCutY; uniform float uFontZ; uniform vec3 uGlow; uniform float uClipY; uniform vec4 uBowl; uniform sampler2D tCrack;\n" + GLSL_HASH + GLSL_CAND).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n{ float brk = uNoTop > 0.5 ? (vnoise(vWP * 34.0) * 0.07 + vnoise(vWP * 9.0) * 0.05) : 0.0;   // splintered, not sawn\nif (uNoTop > 0.5 && vWP.y > uCutY + brk && length(vWP.xz - uAxis.xz) < 0.75) discard;\nif (uNoTop > 0.5 && vWP.y > 2.96 + brk && abs(vWP.x - uAxis.x) > mix(0.165, 0.12, smoothstep(3.18, 3.26, vWP.y)) && length(vWP.xz - uAxis.xz) < 0.75) discard; }\nif (vWP.y < uClipY) discard;\nif (vWP.y < uClipY + 0.16 && length((vWP.xz - uBowl.xy) / uBowl.zw) < 0.93) discard;\nif (vWP.x > -0.33 && vWP.x < -0.15 && vWP.y > 2.95 && vWP.y < 3.2 && abs(vWP.z - uAxis.z) < 0.4) discard;\nif (vWP.x > 0.28 && vWP.y > 3.1 && vWP.y < 3.5 && abs(vWP.z - uAxis.z) < 0.4) discard;\nif (vWP.x > -0.01 && vWP.x < 0.09 && vWP.y > 1.05 && vWP.y < 1.75 && vWP.z > 0.25) discard;\nif (vWP.x > 0.38 && vWP.y < 0.45 && vWP.z > 0.35) discard;\nif (abs(vWP.x - uAxis.x) < 0.1 && vWP.z - uAxis.z > 0.03 && vWP.y > 0.95 && vWP.y < 1.8) discard;").replace("#include <map_fragment>", `#include <map_fragment>
        { // the scan's texture is striped like planed timber: keep only a softened version of its light and dark,
          // on a grey-tan driftwood base; the triplanar bark detail (withDetail) supplies the grooves
          float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          diffuseColor.rgb = ${WOOD_OLD ? "mix(vec3(l), diffuseColor.rgb, 0.42) * vec3(1.02, 0.95, 0.86) * 1.12" : "vec3(0.5, 0.44, 0.37) * clamp(pow(dot(texture2D(map, vMapUv, 2.5).rgb, vec3(0.3, 0.55, 0.15)) / 0.38, 1.25), 0.12, 1.8) * (0.8 + 0.4 * l / max(0.05, dot(texture2D(map, vMapUv, 2.5).rgb, vec3(0.3, 0.55, 0.15))) * 0.5)"}; }
        diffuseColor.rgb *= mix(0.12, 1.0, pow(clamp(vAO, 0.0, 1.0), 1.6));   // deep gaps between the strands
        diffuseColor.rgb *= 1.0 - 0.65 * smoothstep(-0.74, -0.68, vWP.x) * smoothstep(-0.46, -0.52, vWP.x) * smoothstep(0.82, 0.9, vWP.y) * smoothstep(1.25, 1.15, vWP.y) * smoothstep(0.2, 0.3, vWP.z);
        float crLine = 2.67 + 0.57 * vWP.x + 0.35 * max(vWP.x - 0.25, 0.0), crD = vWP.y - crLine; float crR = smoothstep(-0.02, 0.06, vWP.x) * smoothstep(0.72, 0.62, vWP.x) * smoothstep(-0.13, -0.07, crD) * smoothstep(0.1, 0.04, crD);
        { // left of the grip, under the guard: dark crust, not pale wood (reference x 290-320 px, y 226-340)
          float cb = smoothstep(-0.36, -0.32, vWP.x) * smoothstep(-0.1, -0.14, vWP.x) * smoothstep(2.38, 2.48, vWP.y) * smoothstep(3.2, 3.1, vWP.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.018, 0.01), vec3(0.18, 0.06, 0.03), smoothstep(0.4, 0.8, vnoise(vWP * 30.0))), cb * 0.9); }
        { // deep dry cracks: the bark texture's dark grooves, triplanar in world space
          vec3 an = abs(normalize(vWN)); an /= (an.x + an.y + an.z);
          float cx = texture2D(tCrack, vWP.zy * vec2(1.7, 0.8)).r, cy = texture2D(tCrack, vWP.xz * 1.7).r, cz = texture2D(tCrack, vWP.xy * vec2(1.7, 0.8)).r;
          float cr = cx * an.x + cy * an.y + cz * an.z;
          diffuseColor.rgb *= mix(0.36, 1.12, smoothstep(0.2, 0.62, cr)); }
        // the outer left of the trunk sits away from the light: dusty grey-brown
        diffuseColor.rgb *= mix(1.0, 0.5, smoothstep(-0.45, -0.85, vWP.x - uAxis.x));
        float lowK = smoothstep(0.7, 0.02, vWP.y);
        diffuseColor.rgb *= mix(1.0, 0.42, lowK);
        // roots reaching toward the camera sit in the altar's own shadow: ashen, dark
        float frontK = smoothstep(0.35, 0.75, vWP.z - uFontZ) * smoothstep(0.75, 0.1, vWP.y) * smoothstep(-0.55, -0.25, vWP.x - uAxis.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.3, 0.32, 0.36), frontK);
        // the carved font itself is near-black iron-stone below its rim
        float fontK = smoothstep(0.8, 0.7, vWP.y) * smoothstep(0.1, 0.2, vWP.y) * smoothstep(0.62 * 1.5, 0.45, length((vWP.xz - vec2(uAxis.x + ${(FIT.x - FIT.xTop).toFixed(3)}, uFontZ)) * vec2(1.0, 0.67)));
        diffuseColor.rgb *= mix(1.0, 0.55, fontK);
        // everything low on the centre and right is ashen and in shadow; the left flare stays pale
        float ashK = smoothstep(-0.4, -0.12, vWP.x - uAxis.x) * smoothstep(0.62, 0.18, vWP.y) * (1.0 - frontK);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.34, 0.35, 0.38), ashK);
        float charK = smoothstep(0.12, 0.38, vWP.x - uAxis.x) * smoothstep(1.25, 0.5, vWP.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.028, 0.03), charK);
        float ax = length(vWP.xz - uAxis.xz);
        float guardK = smoothstep(3.08, 3.15, vWP.y) * (1.0 - smoothstep(3.4, 3.46, vWP.y)) * smoothstep(0.55, 0.4, ax);
        { float gl = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.55, 0.45) * (0.55 + 0.9 * gl), guardK); }
        // sparse dark-maroon flecks on the upper column and the crown, clustered in the grooves
        float band = smoothstep(2.2, 2.6, vWP.y) * (1.0 - smoothstep(3.35, 3.45, vWP.y)) * smoothstep(0.42, 0.16, ax);
        float n1 = vnoise(vWP * 48.0), n2 = vnoise(vWP * 11.0 + 3.0);
        float lumA = dot(diffuseColor.rgb, vec3(0.333));
        float crust = smoothstep(0.66, 0.78, n1 * 0.55 + n2 * 0.45 + (0.3 - lumA) * 0.5) * max(band, guardK * 1.2);
        vec3 redc = mix(vec3(0.075, 0.02, 0.008), vec3(0.21, 0.075, 0.035), smoothstep(0.55, 0.9, n1));
        diffuseColor.rgb = mix(diffuseColor.rgb, redc, crust * 0.9);
        if (uNoTop > 0.5) { // ancient roots: lichen and moss settle in the grooves that face the sky, low down
          float up = clamp(normalize(vWN).y, 0.0, 1.0);
          float grv = 1.0 - smoothstep(0.22, 0.55, dot(texture2D(tCrack, vWP.xz * 1.9).rgb, vec3(0.333)));
          float moss = smoothstep(0.15, 0.7, up) * smoothstep(2.1, 0.9, vWP.y) * smoothstep(0.42, 0.68, vnoise(vWP * 5.5)) * (0.45 + 0.55 * grv);
          vec3 mc = mix(vec3(0.10, 0.13, 0.06), vec3(0.28, 0.30, 0.17), vnoise(vWP * 38.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, mc, moss * 0.7);
          float lich = smoothstep(0.7, 0.86, vnoise(vWP * 17.0 + 7.0)) * smoothstep(0.1, 0.5, up) * smoothstep(3.0, 1.6, vWP.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.64, 0.55), lich * 0.35);
        }`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.82, mix(0.4, 0.62, clamp(roughnessFactor, 0.0, 1.0)), smoothstep(0.35, 0.8, vAO));").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = 0.0;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.8, 0.12, 0.05) * crust * smoothstep(0.75, 0.95, n1) * 0.12;
        { // the blade's light: a line source along the sword from the basin to mid-height
          vec3 ap = vec3(uAxis.x, clamp(vWP.y, 1.0, 3.1), uAxis.z - 0.12);
          vec3 L = ap - vWP; float d = length(L); L /= max(d, 1e-3);
          float wrap = clamp(dot(normalize(vWN), L) * 0.6 + 0.4, 0.0, 1.0);
          float fall = 1.0 / (1.0 + d * d / 0.07) * smoothstep(3.4, 2.9, vWP.y) * smoothstep(0.8, 1.0, vWP.y);
          totalEmissiveRadiance += diffuseColor.rgb * uGlow * wrap * fall;
          totalEmissiveRadiance += candleBounce(vWP, vWN, diffuseColor.rgb);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.8, 0.55) * crR * 1.0;
        }`);
  };
  const idx = geo.index.array, keep = [], sw = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    (bladeV[a] + bladeV[b] + bladeV[c] > 1.8 ? sw : keep).push(a, b, c);
  }
  const swGeo = geo.clone();
  swGeo.setIndex(sw);
  geo.setIndex(keep);
  const swMat = new THREE.MeshStandardMaterial({ color: 5593182, metalness: 1, roughness: 0.34, envMap: F.envMap || null, envMapIntensity: 0.75 });
  swMat.onBeforeCompile = (sh) => {
    sh.uniforms.uGuard = { value: F.guardY };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP2;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP2; uniform float uGuard;\n" + GLSL_HASH).replace("#include <map_fragment>", `#include <map_fragment>
        float gripK = smoothstep(uGuard + 0.02, uGuard + 0.06, vWP2.y);
        float n = vnoise(vWP2 * 60.0), wrap = sin(vWP2.y * 180.0 + atan(vWP2.z, vWP2.x) * 2.0) * 0.5 + 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.85 + 0.3 * n), vec3(0.035, 0.027, 0.022) * (0.75 + 0.5 * wrap), gripK);
        // a little rust creeping up from the point
        float rust = smoothstep(1.45, 1.0, vWP2.y) * smoothstep(0.35, 0.7, vnoise(vWP2 * 22.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.07, 0.035), rust * 0.7);`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.38 + 0.16 * vnoise(vWP2 * vec3(90.0, 6.0, 90.0)), 0.85, max(gripK, rust * 0.8));").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(1.0, 0.0, max(gripK, rust * 0.8));");
  };
  const swMesh = new THREE.Mesh(swGeo, swMat);
  swMesh.castShadow = true;
  swMesh.receiveShadow = true;
  group.add(swMesh);
  group.userData.scanSword = swMesh;
  withDetail(mat2, WOOD_OLD ? { k: 1, scale: 5.5, albedo: 0.5 } : F.noTop ? { k: 1.5, scale: 6.2, albedo: 0.95, far: 0.9, bump: 2.3 } : { k: 1.3, scale: 4.6, albedo: 0.75 });
  const out = new THREE.Mesh(geo, mat2);
  out.castShadow = true;
  out.receiveShadow = true;
  const clipDepth = (dm) => {
    dm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vCY;").replace("#include <project_vertex>", "#include <project_vertex>\nvCY = (modelMatrix * vec4(transformed, 1.0)).y;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vCY;").replace("void main() {", "void main() {\nif (vCY < " + (F.clipY ?? F.rimY - 0.07).toFixed(3) + ") discard;");
    };
    return dm;
  };
  out.customDepthMaterial = clipDepth(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  out.customDistanceMaterial = clipDepth(new THREE.MeshDistanceMaterial());
  group.add(out);
  return out;
}
function buildBasinCap(group, aniso, scan) {
  const rc = new THREE.Raycaster();
  const hs = [];
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * 6.283;
    rc.set(new THREE.Vector3(FONT.x + Math.cos(a) * 0.36, 3, FONT.z + Math.sin(a) * 0.36), new THREE.Vector3(0, -1, 0));
    const hit = rc.intersectObject(scan, true).find((h) => h.point.y < 1.12 && h.point.y > 0.6);
    if (hit) hs.push(hit.point.y);
  }
  hs.sort((a, b) => a - b);
  const BT = group.userData.baseTop;
  const topY = BT ? BT.y : hs.length ? hs[hs.length >> 1] : FONT.top;
  group.userData.capY = topY;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1024;
  const c = cv.getContext("2d");
  const r = rng2(31);
  c.fillStyle = "#b09878";
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) {
    const v = 110 + r() * 70;
    c.fillStyle = `rgba(${v | 0},${v * 0.88 | 0},${v * 0.72 | 0},${0.08 + r() * 0.12})`;
    c.beginPath();
    c.arc(r() * 1024, r() * 1024, 8 + r() * 60, 0, 7);
    c.fill();
  }
  for (let i = 0; i < 4e3; i++) {
    const v = 60 + r() * 150;
    c.fillStyle = `rgba(${v | 0},${v * 0.9 | 0},${v * 0.78 | 0},${0.3 + r() * 0.5})`;
    c.save();
    c.translate(r() * 1024, r() * 1024);
    c.rotate(r() * 6.3);
    c.fillRect(0, 0, 2 + r() * 9, 2 + r() * 6);
    c.restore();
  }
  const sheet = (x, y, w, h, a, tone) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, `rgb(${tone[0] - 30},${tone[1] - 30},${tone[2] - 30})`);
    g.addColorStop(0.5, `rgb(${tone[0]},${tone[1]},${tone[2]})`);
    g.addColorStop(1, `rgb(${tone[0] - 20},${tone[1] - 25},${tone[2] - 30})`);
    c.fillStyle = g;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.strokeStyle = "rgba(70,50,30,0.35)";
    c.lineWidth = 1.5;
    for (let yy = -h / 2 + 14; yy < h / 2 - 10; yy += 11) {
      c.beginPath();
      c.moveTo(-w / 2 + 12, yy);
      c.lineTo(-w / 2 + 12 + (w - 24) * (0.6 + r() * 0.4), yy);
      c.stroke();
    }
    c.strokeStyle = "rgba(40,25,15,0.5)";
    c.lineWidth = 2;
    c.strokeRect(-w / 2, -h / 2, w, h);
    c.restore();
  };
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.283, d = 120 + r() * 300;
    sheet(512 + Math.cos(a) * d, 512 + Math.sin(a) * d, 110 + r() * 90, 150 + r() * 90, a + (r() - 0.5) * 1.2, [222 - r() * 30 | 0, 196 - r() * 30 | 0, 150 - r() * 30 | 0]);
  }
  for (let i = 0; i < 1; i++) {
    c.save();
    c.translate(512 + (r() - 0.5) * 600, 512 + (r() - 0.5) * 600);
    c.rotate(r() * 6.283);
    c.fillStyle = ["#4a2418", "#2d2a24", "#5a3a1e", "#3a1d14"][i];
    c.fillRect(-90, -120, 180, 240);
    c.strokeStyle = "rgba(200,160,90,0.4)";
    c.lineWidth = 4;
    c.strokeRect(-75, -105, 150, 210);
    c.restore();
  }
  for (let i = 0; i < 14; i++) {
    c.fillStyle = `rgba(235,220,190,${0.5 + r() * 0.4})`;
    c.beginPath();
    c.ellipse(r() * 1024, r() * 1024, 8 + r() * 26, 6 + r() * 16, r() * 3, 0, 7);
    c.fill();
  }
  const rg = c.createRadialGradient(512, 512, 430, 512, 512, 512);
  rg.addColorStop(0, "rgba(0,0,0,0)");
  rg.addColorStop(0.55, "rgba(60,52,44,0.9)");
  rg.addColorStop(1, "rgba(40,34,28,1)");
  c.fillStyle = rg;
  c.fillRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  const bladeLit = (m, k) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uEntry = { value: new THREE.Vector3(SWORD.x, topY, SWORD.z) };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvBW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vBW; uniform vec3 uEntry;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float d = length((vBW - uEntry) * vec3(1.0, 1.0, 0.75)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.7, 0.4) * " + k.toFixed(2) + " * (0.25 / (1.0 + d * d / 0.03) + 0.9 * exp(-d * d / 0.7)); }");
    };
    m.customProgramCacheKey = () => "bladeLit" + k;
  };
  const mat2 = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, envMapIntensity: 0.2 });
  bladeLit(mat2, 4.2);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(FONT.rim * 0.97, 64), mat2);
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(FONT.x, topY + 6e-3, FONT.z);
  if (BT) {
    disc.position.set(BT.x, topY + 0.012, BT.z);
    disc.rotation.x = -Math.PI / 2 + BT.tilt;
    disc.scale.set(BT.rx * 0.93 / (FONT.rim * 0.97), BT.rz * 0.93 / (FONT.rim * 0.97), 1);
  }
  disc.receiveShadow = true;
  group.add(disc);
  const pm = new THREE.MeshStandardMaterial({ color: 12887412, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.2 });
  bladeLit(pm, 1.3);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * 6.283 + r() * 0.5, d = FONT.rim * (0.55 + r() * 0.4);
    const g = new THREE.PlaneGeometry(0.16 + r() * 0.08, 0.2 + r() * 0.1, 6, 1);
    const pp = g.attributes.position;
    for (let k = 0; k < pp.count; k++) {
      const x = pp.getX(k);
      pp.setZ(k, Math.pow(Math.abs(x) * 5, 2) * 0.02 * (r() > 0.5 ? 1 : -1));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, pm);
    m.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.3, 0, a);
    m.position.set(FONT.x + Math.cos(a) * d, topY + 0.014 + r() * 0.02, FONT.z + Math.sin(a) * d);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  if (!BT) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(FONT.rim + 0.014, FONT.rim + 8e-3, 0.055, 64, 1, true), new THREE.MeshStandardMaterial({ color: 2762532, metalness: 0.8, roughness: 0.55, side: THREE.DoubleSide }));
    band.scale.z = FIT.gFontZ;
    band.position.set(FONT.x + FIT.x, FIT.rimY - 0.07, FONT.z);
    band.castShadow = band.receiveShadow = true;
    group.add(band);
    const stud = new THREE.SphereGeometry(9e-3, 8, 6), sm = new THREE.MeshStandardMaterial({ color: 4866104, metalness: 0.9, roughness: 0.4 });
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * 6.283;
      const st = new THREE.Mesh(stud, sm);
      st.position.set(FONT.x + FIT.x + Math.cos(a) * (FONT.rim + 0.018), FIT.rimY - 0.07, FONT.z + Math.sin(a) * (FONT.rim + 0.018) * FIT.gFontZ);
      group.add(st);
    }
  }
  const sheaf = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.15), pm);
    b.position.set((r() - 0.5) * 0.02, i * 0.013, (r() - 0.5) * 0.02);
    b.rotation.y = (r() - 0.5) * 0.3;
    b.castShadow = b.receiveShadow = true;
    sheaf.add(b);
  }
  sheaf.position.copy(R(398, 600, FONT.z + 0.18));
  sheaf.position.y = topY + 0.01;
  sheaf.rotation.y = 0.5;
  group.add(sheaf);
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.26), new THREE.MeshStandardMaterial({ color: 3940374, roughness: 0.7 }));
  book.position.copy(R(272, 600, FONT.z + 0.2));
  book.position.y = topY + 0.03;
  book.rotation.set(0.1, 0.8, 0.05);
  book.castShadow = book.receiveShadow = true;
  group.add(book);
}
function buildTwigs(group, barkMat) {
  const paths = TWIGS.map((pts) => ({ pts: pts.map(P2), rad: pts.map((p) => p[3]), kind: 1, braid: 1 }));
  const subs = braid(paths, 17);
  const parts = subs.map(tubeArrays);
  let total = 0;
  parts.forEach((p) => total += p.count);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), col = new Float32Array(total * 4), red = new Float32Array(total);
  const index = [];
  let o = 0;
  parts.forEach((p, pi) => {
    const sh = pi >= parts.length - subs.filter((S2) => S2.id === subs[subs.length - 1].id).length ? 0.18 : 0.8;
    pos.set(p.pos, o * 3);
    nor.set(p.nor, o * 3);
    uv.set(p.uv, o * 2);
    for (let v = 0; v < p.count; v++) col.set([sh, sh, sh, 1], (o + v) * 4);
    for (const k of p.index) index.push(k + o);
    o += p.count;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  g.setAttribute("aRed", new THREE.BufferAttribute(red, 1));
  g.setIndex(index);
  let mat2 = barkMat;
  if (FIT.noTop) {
    mat2 = barkMat.clone();
    const prev = barkMat.onBeforeCompile;
    mat2.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      addWind(sh, 0.035, 0.35, 1.5);
    };
    mat2.customProgramCacheKey = () => "bark-wind";
  }
  const m = new THREE.Mesh(g, mat2);
  m.castShadow = true;
  group.add(m);
}
async function buildRootMasses(group, keep = () => true) {
  const src = await loadGLB("sword-shrine-assets/models/flare.glb");
  let mesh;
  src.traverse((o) => {
    if (o.isMesh) mesh = o;
  });
  src.updateMatrixWorld(true);
  const base = mesh.geometry.clone();
  base.applyMatrix4(mesh.matrixWorld);
  base.computeBoundingBox();
  const bb = base.boundingBox, H = bb.max.y - bb.min.y, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  base.translate(-cx, -bb.min.y, -cz);
  base.scale(1 / H, 1 / H, 1 / H);
  for (const P22 of ROOTS) {
    if (!keep(P22)) continue;
    const g = base.clone();
    if (P22.flip) g.rotateZ(Math.PI);
    g.rotateY(P22.yaw * Math.PI / 180);
    g.scale(P22.h * (P22.sx || 1), P22.h, P22.h * (P22.sz || 1));
    if (P22.x === "sword") {
      g.translate(SWORD.x, P22.y, SWORD.z);
      const pp = g.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const y = pp.getY(i);
        const t = Math.min(1, Math.max(0, (3.05 - y) / 0.45));
        const k = 1 + 1.3 * t * t * (3 - 2 * t);
        pp.setX(i, SWORD.x + (pp.getX(i) - SWORD.x) * k);
        pp.setZ(i, SWORD.z + (pp.getZ(i) - SWORD.z) * k);
      }
      g.computeVertexNormals();
    } else g.translate(FONT.x + FIT.x + P22.x, -0.02, FONT.z + P22.z);
    const m = mesh.material.clone();
    m.envMapIntensity = 0.25;
    const ch = P22.char;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uAx = { value: new THREE.Vector3(SWORD.x, 0, SWORD.z) };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRW; varying vec3 vRN;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRN = normalize(mat3(modelMatrix) * objectNormal);");
      sh.uniforms.uCand = { value: CAND };
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRW; varying vec3 vRN; uniform vec3 uAx;\n" + GLSL_CAND).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          { vec3 ap = vec3(uAx.x, clamp(vRW.y, 1.0, 3.1), uAx.z); vec3 L = ap - vRW; float d = length(L); L /= max(d, 1e-3);
            float wrap = clamp(dot(normalize(vRN), L) * 0.5 + 0.5, 0.0, 1.0);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.8, 0.58) * ${P22.crust ? "2.4" : "0.25"} * wrap / (1.0 + d * d / 0.08);
            totalEmissiveRadiance += candleBounce(vRW, vRN, diffuseColor.rgb); }`).replace("#include <map_fragment>", `#include <map_fragment>
          { float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
            diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 0.4) * vec3(1.0, 0.94, 0.86) * ${P22.crust ? "1.05" : "0.95"};
            diffuseColor.rgb *= mix(1.0, 0.6, smoothstep(0.25, 0.0, vRW.y));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.055, 0.062) * (0.5 + 1.2 * l), ${ch.toFixed(2)});
            ${P22.crust ? `{ float n1 = 0.5 + 0.5 * sin(vRW.x * 83.0 + sin(vRW.y * 71.0) * 2.0) * sin(vRW.z * 67.0 + vRW.y * 53.0 + sin(vRW.x * 41.0));
              float n2 = sin(vRW.x * 31.0 + sin(vRW.y * 23.0) * 2.0) * sin(vRW.y * 27.0 + vRW.z * 19.0);
              float crust = smoothstep(0.7, 0.9, n2 * 0.6 + (0.36 - l) * 1.0) * smoothstep(2.3, 2.7, vRW.y) * step(0.62, n1);
              diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.15, 0.022, 0.02), vec3(0.38, 0.08, 0.065), n1), crust * 0.85); }` : ""} }`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.48, 0.68, clamp(roughnessFactor, 0.0, 1.0));");
    };
    m.customProgramCacheKey = () => "rootmass" + ch.toFixed(2) + (P22.crust ? "c" : "");
    withDetail(m, { k: 0.9, scale: 6.5, albedo: ch > 0.5 ? 0.25 : 0.5 });
    const rm = new THREE.Mesh(g, m);
    rm.castShadow = true;
    rm.receiveShadow = true;
    group.add(rm);
  }
}
async function buildBaseGLB(group, B) {
  const root2 = await loadGLB(`sword-shrine-assets/models/${B.model}.glb`);
  let mesh;
  root2.traverse((o) => {
    if (o.isMesh) mesh = o;
  });
  root2.updateMatrixWorld(true);
  const geo = mesh.geometry.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  const bb = geo.boundingBox, H = bb.max.y - bb.min.y;
  geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  geo.rotateY(B.yaw * Math.PI / 180);
  const k = B.h / H;
  geo.scale(k * B.s, k, k * B.s * B.sz);
  if (B.tilt) geo.rotateX(B.tilt);
  geo.translate(FONT.x + FIT.x + B.x, B.dy, FONT.z + B.z);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  {
    const p = geo.attributes.position, n = geo.attributes.normal, hist = /* @__PURE__ */ new Map();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (n.getY(i) > 0.8 && y > 0.55 && y < 1.3) {
        const b = Math.round(y * 100);
        hist.set(b, (hist.get(b) || 0) + 1);
      }
    }
    let best = 0, by = 0;
    for (const [b, c] of hist) if (c > best) {
      best = c;
      by = b / 100;
    }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - by) < 0.05 && n.getY(i) > 0.7) {
      x0 = Math.min(x0, p.getX(i));
      x1 = Math.max(x1, p.getX(i));
      z0 = Math.min(z0, p.getZ(i));
      z1 = Math.max(z1, p.getZ(i));
    }
    group.userData.baseTop = { y: by, x: (x0 + x1) / 2, z: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2, tilt: B.tilt || 0 };
  }
  const m = mesh.material;
  m.envMapIntensity = 0.25;
  const topY = group.userData.baseTop.y + 0.04;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uEntry = { value: new THREE.Vector3(SWORD.x, topY, SWORD.z) };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBW; varying vec3 vBN;\nattribute float aAO; varying float vAO;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvBW = (modelMatrix * vec4(transformed, 1.0)).xyz; vBN = normalize(mat3(modelMatrix) * objectNormal); vAO = aAO;");
    sh.uniforms.uCand = { value: CAND };
    const BT = group.userData.baseTop;
    sh.uniforms.uBT = { value: new THREE.Vector4(BT.x, BT.z, BT.rx * 1.04, BT.rx * 1.14) };
    sh.uniforms.uLid = { value: new THREE.Vector3(BT.y - 0.035, Math.tan(BT.tilt || 0), BT.z) };
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vBW; varying vec3 vBN; varying float vAO; uniform vec3 uEntry; uniform vec4 uBT; uniform vec3 uLid;\n" + GLSL_CAND).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vBW.y > uLid.x - uLid.y * (vBW.z - uLid.z) && length((vBW.xz - uBT.xy) / uBT.zw) < 1.0) discard;\nif (vBW.x > 1.3) discard;").replace("#include <map_fragment>", `#include <map_fragment>
        { float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          // pale roots toward bleached bone; everything low and in front cools into ash
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.48, 0.42) * pow(l / 0.4, 1.3), 0.35 * smoothstep(0.25, 0.45, l));
          float gold = smoothstep(0.12, 0.3, diffuseColor.r - diffuseColor.b);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.12, 0.08), gold * 0.7);
          diffuseColor.rgb *= mix(1.0, 0.5, smoothstep(0.3, 0.8, normalize(vBN).z) * smoothstep(0.85, 0.5, vBW.y));
          // the font is dark iron-stone: desaturate and darken everything that isn't its upward face
          float upF = smoothstep(0.55, 0.85, normalize(vBN).y);
          float l2 = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          float stepK = smoothstep(0.08, 0.2, vBW.x - uBT.x - 0.1) * smoothstep(0.1, 0.35, vBW.z) * smoothstep(0.45, 0.3, vBW.y);   // the lit stepped block, lower right
          diffuseColor.rgb = mix(mix(mix(vec3(l2), diffuseColor.rgb, 0.45) * 0.38, diffuseColor.rgb * vec3(1.1, 0.95, 0.8), stepK), diffuseColor.rgb, upF);
          diffuseColor.rgb *= mix(0.15, 1.0, pow(clamp(vAO, 0.0, 1.0), 1.5));
          diffuseColor.rgb *= 1.0 - 0.85 * smoothstep(0.45, 0.55, vBW.x) * smoothstep(0.35, 0.45, vBW.y) * smoothstep(1.0, 0.9, vBW.y);   // the curled horn on the right is near-black
          // the notched outer ring of the top (the scan's 'wheel') is dark weathered stone, not pale wood
          float ring = smoothstep(0.72, 0.8, length((vBW.xz - uBT.xy) / uBT.zw)) * smoothstep(0.55, 0.75, vBW.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l2) * vec3(0.5, 0.46, 0.42), ring * 0.85); }`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.85, mix(0.36, 0.58, clamp(roughnessFactor, 0.0, 1.0)), smoothstep(0.35, 0.8, vAO));").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float d = length((vBW - uEntry) * vec3(1.0, 1.0, 0.7)); float up = smoothstep(${(topY - 0.25).toFixed(3)}, ${(topY - 0.08).toFixed(3)}, vBW.y) * smoothstep(0.2, 0.7, normalize(vBN).y);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * up * (1.2 / (1.0 + d * d / 0.06) + 1.8 * exp(-d * d / 0.6));
          totalEmissiveRadiance += candleBounce(vBW, vBN, diffuseColor.rgb); }`);
  };
  m.customProgramCacheKey = () => "basescan";
  withDetail(m, { k: 0.55, scale: 6, albedo: 0.3 });
  const out = new THREE.Mesh(geo, m);
  out.castShadow = true;
  out.receiveShadow = true;
  group.add(out);
  return out;
}
async function buildHeaps(group) {
  let src;
  try {
    src = await loadGLB("sword-shrine-assets/models/heap.glb");
  } catch (e) {
    return;
  }
  let mesh;
  src.traverse((o) => {
    if (o.isMesh) mesh = o;
  });
  src.updateMatrixWorld(true);
  const base = mesh.geometry.clone();
  base.applyMatrix4(mesh.matrixWorld);
  base.computeBoundingBox();
  const bb = base.boundingBox, sz = bb.getSize(new THREE.Vector3());
  base.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  for (const Hp of HEAPS) {
    const g = base.clone();
    g.rotateY(Hp.yaw * Math.PI / 180);
    g.computeBoundingBox();
    const s2 = g.boundingBox.getSize(new THREE.Vector3());
    g.scale(Hp.w / s2.x, Hp.h / s2.y, Hp.d / s2.z);
    g.translate(FONT.x + FIT.x + Hp.x, -0.03, FONT.z + Hp.z);
    g.computeVertexNormals();
    const m = mesh.material.clone();
    m.envMapIntensity = 0.15;
    const dk = (Hp.dark || 1).toFixed(2);
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= vec3(0.55, 0.6, 0.72) * " + dk + ";").replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, 0.9);");
    };
    m.customProgramCacheKey = () => "heap" + (Hp.dark || 1);
    withDetail(m, { k: 0.8, scale: 7, albedo: 0.2 });
    const hm = new THREE.Mesh(g, m);
    hm.castShadow = true;
    hm.receiveShadow = true;
    group.add(hm);
  }
}
function buildAshHeap(group) {
  const g = new THREE.IcosahedronGeometry(1, 5), pp = g.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
    const k = 1 + 0.18 * noise3(x * 2.6, y * 2.6, z * 2.6) + 0.11 * Math.abs(noise3(x * 6, y * 6, z * 6)) + 0.05 * noise3(x * 17, y * 17, z * 17);
    x *= k;
    y = Math.max(-0.05, y * k);
    z *= k;
    const lean = (1 - 0.7 * Math.max(0, x)) * (1 - 0.5 * Math.max(0, -x - 0.35));
    pp.setXYZ(i, x * 0.46, y * 0.4 * lean, z * 0.38);
  }
  g.computeVertexNormals();
  const mat2 = new THREE.MeshStandardMaterial({ color: 987413, roughness: 1, map: TEX.ash_c, normalMap: TEX.ash_n, normalScale: new THREE.Vector2(1.2, 1.2), emissive: new THREE.Color(6e-3, 9e-3, 0.015) });
  mat2.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.33))) * vec3(0.85, 0.95, 1.2);");
  };
  mat2.customProgramCacheKey = () => "ashheap";
  const m = new THREE.Mesh(g, mat2);
  m.position.set(0.98, 0, 0.88);
  m.castShadow = m.receiveShadow = true;
  group.add(m);
}
function buildClaw(group) {
  const mat2 = new THREE.MeshStandardMaterial({ color: 2762276, roughness: 0.95, map: TEX.bark_c, normalMap: TEX.bark_n });
  const tube = (pts, r0, r1, seed) => {
    const cv = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(cv, 40, 1, 8, false), pp = g.attributes.position, cen = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < pp.count; i++) {
      const seg = Math.floor(i / 9) / 40, j = i % 9;
      cv.getPointAt(Math.min(1, seg), cen);
      const wob = 1 + 0.2 * Math.sin(seg * 23 + seed + j * 2.3);
      v.set(pp.getX(i), pp.getY(i), pp.getZ(i)).sub(cen).normalize().multiplyScalar((r0 + (r1 - r0) * seg) * wob).add(cen);
      pp.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat2);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  tube([[-0.25, 1.32, 0.05], [-0.36, 1.2, 0.12], [-0.5, 1.06, 0.2], [-0.62, 0.95, 0.25], [-0.72, 0.85, 0.26]], 0.03, 6e-3, 1);
  tube([[-0.5, 1.06, 0.2], [-0.58, 1.1, 0.26], [-0.66, 1.08, 0.3]], 0.012, 2e-3, 4);
  const rs = rng2(19);
  for (let k = 0; k < 6; k++) {
    const x0 = 0.66 + rs() * 0.12, z0 = 0.85 + rs() * 0.15, hgt = 0.22 + rs() * 0.18, lean = (rs() - 0.5) * 0.18;
    tube([[x0, 0.12, z0], [x0 + lean * 0.4, 0.12 + hgt * 0.5, z0 + 0.02], [x0 + lean, 0.12 + hgt, z0 + 0.03]], 0.014, 1e-3, 7 + k);
  }
}
function bakeScanAO(geos, cell = 0.015) {
  const t0 = performance.now(), box = new THREE.Box3();
  for (const g of geos) {
    g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  box.expandByScalar(0.1);
  const vox = new Voxels(box.min, box.max, cell), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  for (const g of geos) {
    const P3 = g.attributes.position, I = g.index ? g.index.array : null, nt = I ? I.length / 3 : P3.count / 3;
    for (let t = 0; t < nt; t++) {
      const i0 = I ? I[t * 3] : t * 3, i1 = I ? I[t * 3 + 1] : t * 3 + 1, i2 = I ? I[t * 3 + 2] : t * 3 + 2;
      a.fromBufferAttribute(P3, i0);
      b.fromBufferAttribute(P3, i1);
      c.fromBufferAttribute(P3, i2);
      const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (cell * 0.7)));
      for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
        p.copy(a).addScaledVector(b.clone().sub(a), u / n).addScaledVector(c.clone().sub(a), v / n);
        const k = vox.idx(p.x, p.y, p.z);
        if (k >= 0) vox.g[k] = 1;
      }
    }
  }
  for (const g of geos) {
    const P3 = g.attributes.position, N = g.attributes.normal, ao = new Float32Array(P3.count);
    for (let i = 0; i < P3.count; i++) ao[i] = traceAO(vox, P3.getX(i), P3.getY(i), P3.getZ(i), N.getX(i), N.getY(i), N.getZ(i), -1, 0.3);
    g.setAttribute("aAO", new THREE.BufferAttribute(ao, 1));
  }
  console.log("scan AO baked in", Math.round(performance.now() - t0), "ms", geos.map((g) => g.attributes.position.count));
}
function fibreTexture() {
  if (_fibre) return _fibre.clone();
  const W = 256, H = 1024, c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d"), r = rng2(303);
  x.fillStyle = "#8a8378";
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    const cx = r() * W, w = 0.6 + r() * 3.5, y0 = r() * H, len = 120 + r() * 700, dark = r() < 0.45;
    const l = dark ? 20 + r() * 45 : 150 + r() * 90;
    x.fillStyle = `rgba(${l},${l * 0.95},${l * 0.88},${dark ? 0.55 : 0.35})`;
    for (const off of [0, -H]) {
      x.beginPath();
      let px = cx;
      x.moveTo(px, y0 + off);
      for (let y = y0; y < y0 + len; y += 24) {
        px += (r() - 0.5) * 1.6;
        x.lineTo(px, y + off);
      }
      x.lineWidth = w;
      x.strokeStyle = x.fillStyle;
      x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  _fibre = t;
  return t.clone();
}
function buildFrontTrunk(group) {
  const path = new THREE.CatmullRomCurve3([[-0.95, 0.8, -0.22], [-0.8, 0.6, 0.05], [-0.6, 0.38, 0.45], [-0.4, 0.17, 1], [-0.22, 0.04, 1.6], [-0.06, -0.06, 2.5]].map((p) => new THREE.Vector3(...p)));
  const fc = fibreTexture(), fn = TEX.bark_n?.clone?.() ?? null;
  for (const t of [fc, fn]) {
    if (!t) continue;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.needsUpdate = true;
  }
  if (fn) fn.repeat.set(0.35, 1);
  const mat2 = new THREE.MeshStandardMaterial({ color: 12622452, roughness: 0.95, map: fc, normalMap: fn, normalScale: new THREE.Vector2(1.5, 1.5) });
  mat2.onBeforeCompile = (sh) => {
    sh.uniforms.uCand = { value: CAND };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vTW; varying vec3 vTN;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz; vTN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vTW; varying vec3 vTN;\n" + GLSL_CAND).replace("#include <map_fragment>", "#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(0.33)); diffuseColor.rgb = vec3(l) * vec3(0.95, 0.95, 1.0) * mix(0.2, 1.0, smoothstep(0.04, 0.55, vTW.y)) * mix(1.0, 0.45, smoothstep(0.7, 1.6, vTW.z)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.06, 0.08), smoothstep(0.35, 0.05, vTW.y) * smoothstep(0.6, 1.2, vTW.z) * 0.8); }").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += candleBounce(vTW, vTN, diffuseColor.rgb) * 3.2;");
  };
  mat2.customProgramCacheKey = () => "fronttrunk2";
  const matF = mat2.clone();
  matF.color = new THREE.Color(2762018);
  matF.onBeforeCompile = (sh) => {
    mat2.onBeforeCompile(sh);
    sh.fragmentShader = sh.fragmentShader.replace("candleBounce(vTW, vTN, diffuseColor.rgb) * 3.2", "candleBounce(vTW, vTN, diffuseColor.rgb * mix(1.0, 1.8, smoothstep(0.3, 0.6, vTW.y))) * mix(0.25, 4.5, smoothstep(0.22, 0.55, vTW.y))");
  };
  matF.customProgramCacheKey = () => "fronttrunkF";
  braidAlong(group, path, matF, { seed: 91, NS: 7, r0: 0.09, r1: 0.02, spread: [0.07, -0.02] });
  {
    const rr = rng2(95), cen = new THREE.Vector3(), v = new THREE.Vector3();
    for (let k = 0; k < 64; k++) {
      const t0 = 0.4 + rr() * 0.4, a = path.getPointAt(t0), ex = -0.55 + rr() * 0.85, ez = 1.8 + rr() * 0.75, pts = [a.clone()];
      for (let j = 1; j < 6; j++) {
        const u = j / 6;
        pts.push(new THREE.Vector3(a.x + (ex - a.x) * u + (rr() - 0.5) * 0.12, Math.max(0.015, a.y * (1 - u) * (1 - u) + (rr() - 0.5) * 0.02), a.z + (ez - a.z) * u + (rr() - 0.5) * 0.1));
      }
      pts.push(new THREE.Vector3(ex, -0.02, ez));
      const cv = new THREE.CatmullRomCurve3(pts);
      const g = new THREE.TubeGeometry(cv, 36, 1, 6, false), pp = g.attributes.position, r0 = 0.01 + rr() * 0.026;
      for (let i = 0; i < pp.count; i++) {
        const seg = Math.floor(i / 7) / 36;
        cv.getPointAt(Math.min(1, seg), cen);
        v.set(pp.getX(i), pp.getY(i), pp.getZ(i)).sub(cen).normalize().multiplyScalar(r0 * (1 - 0.96 * seg)).add(cen);
        pp.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, matF);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
  }
  const path2 = new THREE.CatmullRomCurve3([[-0.72, 1.25, -0.05], [-0.8, 0.95, 0.08], [-0.85, 0.62, 0.22], [-0.9, 0.32, 0.38], [-0.95, 0.08, 0.52], [-0.98, -0.04, 0.6]].map((p) => new THREE.Vector3(...p)));
  braidAlong(group, path2, mat2, { seed: 93, NS: 6, r0: 0.07, r1: 0.045, spread: [0.06, 0.05], turns: 0.8 });
}
function braidAlong(group, path, mat2, { seed, NS, r0: R0, r1: R1, spread: SP, turns: TW = 0.25 }) {
  const r = rng2(seed), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < NS; k++) {
    const pts = [], ph = k / NS * Math.PI * 2 + r() * 0.4, turns = TW + r() * 0.25;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, c = path.getPointAt(t);
      path.getTangentAt(t, T);
      N.crossVectors(T, Math.abs(T.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : up).normalize();
      B.crossVectors(N, T).normalize();
      const spread = SP[0] + SP[1] * Math.pow(t, 2), a = ph + t * Math.PI * 2 * turns;
      const off = N.clone().multiplyScalar(Math.cos(a) * spread * 1.2).addScaledVector(B, Math.sin(a) * spread * (1 - 0.6 * t));
      const p = c.clone().add(off);
      if (c.y > 0) p.y = Math.max(0.025, p.y);
      pts.push([p.x, p.y, p.z]);
    }
    const cv = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    const g = new THREE.TubeGeometry(cv, 72, 1, 9, false), pp = g.attributes.position, cen = new THREE.Vector3(), v = new THREE.Vector3();
    const r0 = R0 + r() * 0.035, r1 = R1 + r() * 0.02, sd = r() * 10;
    for (let i = 0; i < pp.count; i++) {
      const seg = Math.floor(i / 10) / 72, j = i % 10;
      cv.getPointAt(Math.min(1, seg), cen);
      const wob = 1 + 0.18 * Math.sin(seg * 29 + sd + j * 1.9) * Math.sin(seg * 9 + j * 0.8) + 0.1 * Math.sin(j * 3.7 + seg * 70 + sd);
      const rr = (r0 + (r1 - r0) * seg) * wob * (seg > 0.96 ? (1 - seg) / 0.04 * 0.8 + 0.2 : 1);
      v.set(pp.getX(i), pp.getY(i), pp.getZ(i)).sub(cen).normalize().multiplyScalar(rr).add(cen);
      v.y = Math.max(-0.01, v.y);
      pp.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i), v2 = uv.getY(i);
        uv.setXY(i, v2 * 1.5, u * 9);
      }
    }
    const m = new THREE.Mesh(g, mat2);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
}
function buildMound(group) {
  const cx = FONT.x + FIT.x, cz = FONT.z;
  const A = 96, Rn = 44;
  const reach = (a) => {
    const fx = Math.cos(a), fz = Math.sin(a);
    return 0.45 + 0.9 * Math.max(0, fz) + 0.55 * Math.max(0, -fx) + 0.75 * Math.max(0, fx) * (0.6 + 0.4 * Math.max(0, fz));
  };
  const pos = [], uv = [], col = [], idx = [];
  const kz = FIT.gFontZ || 1, fr = 0.5;
  const inner = (a) => 1 / Math.sqrt(Math.pow(Math.cos(a) / fr, 2) + Math.pow(Math.sin(a) / (fr * kz), 2));
  for (let j = 0; j <= Rn; j++) for (let i = 0; i <= A; i++) {
    const a = i / A * Math.PI * 2, t = j / Rn;
    const r0 = inner(a) - 0.05, R2 = r0 + reach(a) * (1 + 0.38 * noise3(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 5.3)), rr = r0 + (R2 - r0) * t;
    const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    const front = Math.max(0, Math.sin(a));
    let h = (0.03 + 0.08 * front) * Math.pow(1 - t, 1.5) + 0.07 * Math.max(0, fbm3(x * 3.2, z * 3.2, 3.1)) * Math.pow(1 - t, 0.8) + 0.02 * noise3(x * 9, z * 9, 1.7) * (1 - t);
    const hx = R(490, 0, 1).x;
    h += 0.25 * (0.2 + 0.09 * noise3(x * 9, z * 9, 4.4) + 0.04 * noise3(x * 23, z * 23, 1.9)) * Math.exp(-(Math.pow(x - hx, 2) / 0.16 + Math.pow(z - 0.95, 2) / 0.12)) * (1 + 0.8 * Math.max(0, hx - x) - 0.35 * Math.max(0, x - hx)) + 0.1 * Math.exp(-(Math.pow(x - R(360, 0, 1.3).x, 2) / 0.08 + Math.pow(z - 1.25, 2) / 0.08));
    const dl = Math.hypot(x - R(195, 0, 1).x, z - 1);
    h *= 0.15 + 0.85 * Math.min(1, dl / 0.55);
    h += (0.03 + 0.02 * noise3(x * 7, z * 7, 2.2) + 0.012 * noise3(x * 19, z * 19, 5.5)) * Math.exp(-(Math.pow(x - R(175, 0, 1).x, 2) / 0.22 + Math.pow(z - 1, 2) / 0.12));
    h = Math.max(2e-3, h * (t < 0.02 ? 1.4 : 1));
    pos.push(x, h, z);
    uv.push(x / 0.7, z / 0.7);
    const sand = Math.max(0, 1 - Math.hypot(x - R(165, 0, 1.05).x, (z - 1.05) * 1.3) / 0.85);
    const c1 = [0.16, 0.18, 0.21], c2 = [1.05, 0.72, 0.4], c3 = [0.9, 0.92, 0.98];
    const edge = Math.min(1, Math.max(0, (t - 0.45) / 0.55));
    const e2 = edge * edge * (3 - 2 * edge);
    const heapK = Math.exp(-(Math.pow(x - R(515, 0, 1).x, 2) / 0.2 + Math.pow(z - 0.95, 2) / 0.2));
    col.push(...c1.map((v2, k) => (v2 + (c2[k] - v2) * sand) * (1 - heapK) + [0.07, 0.085, 0.115][k] * heapK), e2);
  }
  for (let j = 0; j < Rn; j++) for (let i = 0; i < A; i++) {
    const a = j * (A + 1) + i, b = a + 1, c = a + A + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: TEX.ash_c, normalMap: TEX.ash_n, normalScale: new THREE.Vector2(0.5, 0.5), vertexColors: true, roughness: 1, metalness: 0, color: 10264228, envMapIntensity: 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCand = { value: CAND };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvMW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMW;\n" + GLSL_CAND).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += candleBounce(vMW, vec3(0.0, 1.0, 0.0), diffuseColor.rgb) * 1.4;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `
      vec3 ashc = diffuseColor.rgb * vColor.rgb;
      diffuseColor.rgb = mix(ashc, vec3(0.034, 0.036, 0.04), vColor.a);
      diffuseColor.a = 1.0;`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.name = "mound";
  group.add(mesh);
  const r = rng2(77), sp = new THREE.CylinderGeometry(4e-3, 7e-3, 1, 5);
  sp.rotateZ(Math.PI / 2);
  const inst = new THREE.InstancedMesh(sp, new THREE.MeshStandardMaterial({ color: 1841950, roughness: 0.9 }), 0);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  for (let i = 0; i < 0; i++) {
    const a = r() * Math.PI * 2, rr = 0.6 + r() * 1.1;
    const x = cx + Math.cos(a) * rr, z = cz + Math.abs(Math.sin(a)) * rr * 1.2;
    q.setFromEuler(e.set((r() - 0.5) * 0.4, r() * Math.PI, (r() - 0.5) * 0.4));
    M.compose(v.set(x, 0.02 + 0.12 * Math.max(0, 1 - rr / 1.6), z), q, new THREE.Vector3(0.05 + r() * 0.12, 0.8, 0.8));
    inst.setMatrixAt(i, M);
  }
  inst.castShadow = true;
  inst.receiveShadow = true;
  group.add(inst);
}
async function buildAltar(scene2, env, opts = {}) {
  const G = new THREE.Group();
  scene2.add(G);
  const lights = [];
  const scanned = opts.mode && opts.mode !== "proc";
  if (scanned) Object.assign(FIT, opts.fit || {}, { model: "altar_" + opts.mode, envMap: env, noTop: !!opts.greatsword });
  const useBase = scanned && opts.base !== "old";
  if (useBase) Object.assign(BASE, opts.basefit || {});
  let pedestal = useBase ? await buildBaseGLB(G, BASE) : null;
  if (useBase && G.userData.baseTop) {
    const BT0 = G.userData.baseTop;
    FIT.rimY = BT0.y + 0.03;
    FIT.clipY = FIT.rimY + 0.01;
    FIT.bowl = new THREE.Vector4(BT0.x, BT0.z, BT0.rx * 1.04, BT0.rx * 1.14);
  }
  const font = scanned ? await buildTreeGLB(G, FIT) : await buildFont(G);
  if (scanned && pedestal) bakeScanAO([font.geometry, pedestal.geometry]);
  if (scanned && !useBase) pedestal = await buildFont(G, { x: FIT.x, kz: FIT.gFontZ, top: FIT.rimY, stepAng: 0.5, color: 5327943 });
  if (!scanned) {
    const r = rng2(12), slab = new THREE.MeshStandardMaterial({ color: 9076336, map: TEX.steps_c, normalMap: TEX.steps_n, roughness: 0.9 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(FONT.rim - 0.08, FONT.rim - 0.08, 0.04, 40), slab);
    disc.position.set(FONT.x, FONT.top - 0.05, FONT.z);
    disc.receiveShadow = true;
    G.add(disc);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + r() * 0.3, rr = 0.2 + r() * 0.3;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.16 + r() * 0.14, 0.025, 0.07 + r() * 0.05), slab);
      b.position.set(FONT.x + Math.cos(a) * rr, FONT.top - 0.02 + r() * 0.012, FONT.z + Math.sin(a) * rr);
      b.rotation.set((r() - 0.5) * 0.12, -a + (r() - 0.5) * 0.4, (r() - 0.5) * 0.1);
      b.castShadow = b.receiveShadow = true;
      G.add(b);
    }
  }
  if (scanned) Object.assign(SWORD, { tip: 0.78, guard: 3.2, top: 3.58, w0: 0.042, taper: 0.05, tipLen: 0.14, leaf: 0.15, bare: true, coreY: 1.5, dx: -0.035 });
  const sword = opts.greatsword ? buildGreatsword(env, { x: SWORD.x, z: SWORD.z }, opts.greatsword === true ? {} : opts.greatsword) : buildSword(env);
  G.add(sword);
  const vines = opts.greatsword ? buildVines({ sword, axis: { x: SWORD.x, z: SWORD.z }, wind: WIND.t, baseTop: G.userData.baseTop }) : null;
  if (vines) G.add(vines.group);
  if (scanned && G.userData.scanSword) G.userData.scanSword.visible = false;
  const barkMat = barkMaterial();
  let roots = null;
  if (!scanned) {
    const paths = STRANDS.map((S) => ({ pts: S.pts.map(P2), rad: S.pts.map((p) => p[3]), kind: S.kind || 0, red: S.red || null, braid: S.braid }));
    const subs = braid(paths, 5);
    const vox = new Voxels(new THREE.Vector3(-1.6, -0.1, -1), new THREE.Vector3(1.4, 3.8, 2.4), 0.02);
    for (const S of subs) for (let i = 0; i < S.C.length; i += 2) vox.sphere(S.C[i].x, S.C[i].y, S.C[i].z, S.rad[i] * 0.95, S.id);
    for (let y = 0.01; y < FONT.top; y += 0.02) {
      const rr = fontRadius(y) - 0.01;
      for (let a = 0; a < 64; a++) for (let q = 0.2; q <= 1; q += 0.2) vox.sphere(FONT.x + Math.cos(a / 64 * 6.283) * rr * q, y, FONT.z + Math.sin(a / 64 * 6.283) * rr * q, 0.03);
    }
    for (let y = SWORD.tip; y < SWORD.guard; y += 0.02) vox.sphere(SWORD.x, y, SWORD.z, 0.03);
    const parts = subs.map(tubeArrays);
    let total = 0;
    parts.forEach((p) => total += p.count);
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), col = new Float32Array(total * 4), red = new Float32Array(total);
    const index = [];
    let o = 0;
    parts.forEach((p, pi) => {
      const S = subs[pi];
      pos.set(p.pos, o * 3);
      nor.set(p.nor, o * 3);
      uv.set(p.uv, o * 2);
      for (let v = 0; v < p.count; v++) {
        const x = p.pos[v * 3], y = p.pos[v * 3 + 1], z = p.pos[v * 3 + 2];
        const ao = traceAO(vox, x, y, z, p.nor[v * 3], p.nor[v * 3 + 1], p.nor[v * 3 + 2], S.id);
        const crev = 0.62 + 0.38 * p.ridge[v];
        const a = Math.pow(ao, 1.3) * crev;
        const g = (o + v) * 4;
        col[g] = a;
        col[g + 1] = a;
        col[g + 2] = a;
        col[g + 3] = S.kind === 1 ? 1 : 0;
        if (S.red) {
          const u = Math.floor(v / (p.M + 1)) / p.n;
          red[o + v] = u >= S.red[0] && u <= S.red[1] ? Math.min(1, (u - S.red[0]) / 0.1) : 0;
        }
      }
      for (const k of p.index) index.push(k + o);
      o += p.count;
    });
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    rg.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    rg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    rg.setAttribute("color", new THREE.BufferAttribute(col, 4));
    rg.setAttribute("aRed", new THREE.BufferAttribute(red, 1));
    rg.setIndex(index);
    G.userData.vox = vox;
    roots = new THREE.Mesh(rg, barkMat);
    roots.castShadow = true;
    roots.receiveShadow = true;
    G.add(roots);
  }
  const shards = opts.greatsword ? [] : buildShards(G, barkMat);
  if (scanned) {
    const ec = document.createElement("canvas");
    ec.width = ec.height = 256;
    const c2 = ec.getContext("2d");
    c2.strokeStyle = "#d9b06a";
    c2.lineWidth = 9;
    c2.lineCap = "round";
    c2.translate(128, 128);
    for (let i = 0; i < 4; i++) {
      c2.save();
      c2.rotate(i * Math.PI / 2);
      c2.beginPath();
      c2.ellipse(0, -42, 26, 44, 0, 0, 7);
      c2.stroke();
      c2.restore();
    }
    c2.beginPath();
    c2.arc(0, 0, 70, 0, 7);
    c2.lineWidth = 6;
    c2.stroke();
    const et = new THREE.CanvasTexture(ec);
    et.colorSpace = THREE.SRGBColorSpace;
    const niche = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.44), new THREE.MeshStandardMaterial({ color: 789001, roughness: 1 }));
    const em = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshStandardMaterial({ map: et, transparent: true, alphaTest: 0.2, metalness: 0.85, roughness: 0.45, color: 6179376, bumpMap: et, bumpScale: 2 }));
    const ez = FONT.z + 0.47 * FIT.gFontZ + 0.02;
    em.position.set(R(340, 0, ez).x, 0.42, ez + 0.012);
    pedestal.updateMatrixWorld(true);
    if (useBase) G.userData.capY = G.userData.baseTop.y;
    else buildBasinCap(G, 8, pedestal);
    if (useBase) {
      const BT = G.userData.baseTop, rcs = new THREE.Raycaster(), rs = rng2(41), up = new THREE.Vector3(0, 1, 0);
      const slabMat = new THREE.MeshStandardMaterial({ color: 12034691, roughness: 1, map: TEX.wall_c, normalMap: TEX.wall_n, normalScale: new THREE.Vector2(1.5, 1.5), flatShading: true, envMapIntensity: 0.05 });
      slabMat.onBeforeCompile = (sh) => {
        sh.uniforms.uEntry = { value: new THREE.Vector3(SWORD.x, BT.y, SWORD.z) };
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSW2;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvSW2 = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSW2; uniform vec3 uEntry;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float d = length(vSW2 - uEntry); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.7, 0.4) * (0.35 / (1.0 + d * d / 0.05) + 0.22 * exp(-d * d / 0.5)); }");
      };
      slabMat.customProgramCacheKey = () => "slab";
      const tilt = BT.tilt || 0, lidY = BT.y - 0.035, planeY = (x, z) => lidY - Math.tan(tilt) * (z - BT.z);
      const RX = BT.rx * 1.04, RZ = BT.rx * 1.1;
      {
        const edge = new THREE.MeshStandardMaterial({ color: 3025189, roughness: 1, map: TEX.wall_c, normalMap: TEX.wall_n, normalScale: new THREE.Vector2(1.2, 1.2) });
        const lg = new THREE.CylinderGeometry(1, 0.985, 0.075, 72, 1);
        worldUV(lg, 2);
        const lid = new THREE.Mesh(lg, [edge, slabMat, edge]);
        lid.scale.set(RX, 1, RZ);
        lid.rotation.x = tilt;
        lid.position.set(BT.x, lidY - 0.0375, BT.z);
        lid.castShadow = lid.receiveShadow = true;
        G.add(lid);
      }
      for (let k = 0; k < 52; k++) {
        const a = rs() * 6.283, rr = 0.1 + Math.sqrt(rs()) * 0.82;
        const x = BT.x + Math.cos(a) * RX * rr, z = BT.z + Math.sin(a) * RZ * rr;
        const w = 0.14 + rs() * 0.16, d2 = 0.1 + rs() * 0.12, th = 0.025 + rs() * 0.025;
        let g = new THREE.BoxGeometry(w, th, d2, 6, 2, 5);
        const pp = g.attributes.position, sd = rs() * 100;
        for (let i = 0; i < pp.count; i++) {
          const x2 = pp.getX(i), y = pp.getY(i), z2 = pp.getZ(i);
          const e = 0.72 + 0.56 * (noise3(x2 * 16 + sd, z2 * 16, 1.3) * 0.5 + 0.5);
          pp.setXYZ(i, x2 * e, y + noise3(x2 * 30 + sd, z2 * 30, 4.1) * 6e-3 + (y > 0 ? 0 : -4e-3), z2 * (0.75 + 0.5 * (noise3(z2 * 14 + sd, x2 * 14, 2.7) * 0.5 + 0.5)));
        }
        g = g.toNonIndexed();
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, slabMat);
        m.rotation.set(tilt + (rs() - 0.5) * 0.2, rs() * 6.283, (rs() - 0.5) * 0.2, "XYZ");
        m.position.set(x, planeY(x, z) + th * 0.4 + rs() * 0.03 * (1 - rr * 0.6), z);
        m.castShadow = m.receiveShadow = true;
        G.add(m);
      }
      const eg = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.62, 0.3), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
      eg.rotation.x = -Math.PI / 2 + BT.tilt;
      eg.position.set(SWORD.x, BT.y + 0.03, SWORD.z);
      eg.renderOrder = 7;
    }
    if (useBase) {
      await buildRootMasses(G, (P22) => P22.base);
      await buildHeaps(G);
      // ash floor mound removed: sculpture floats over the transparent/black backdrop
      buildTwigs(G, barkMat);
      buildFrontTrunk(G);
      buildClaw(G);
    } else {
      buildTwigs(G, barkMat);
      await buildRootMasses(G);
    }
  }
  const basinL = new THREE.PointLight(16763024, 1.25, 2.6, 1.8);
  basinL.position.set(SWORD.x - 0.32, (G.userData.capY || FONT.top) + 0.36, SWORD.z + 0.5);
  G.add(basinL);
  lights.push({ l: basinL, base: 1.25, seed: 6, amp: 0.05 });
  const flameMat = buildCandles(G, lights);
  const glow = buildGlow(G);
  try {
    const fl = await loadGLB("sword-shrine-assets/models/flowers.glb");
    const box = new THREE.Box3().setFromObject(fl), size = box.getSize(new THREE.Vector3());
    const k = 0.62 / Math.max(size.x, size.z);
    fl.scale.setScalar(k);
    fl.position.y -= box.min.y * k;
    const h = new THREE.Group();
    h.add(fl);
    const z = groundZ(748) - 0.25;
    h.position.set(R(514, 0, 1).x, 0.42, 1);
    h.rotation.set(0.95, -0.4, 0.1);
    h.scale.setScalar(1.2);
    fl.traverse((o2) => {
      if (o2.isMesh) {
        o2.castShadow = true;
        o2.receiveShadow = true;
        o2.material.envMapIntensity = 0.2;
        o2.material.onBeforeCompile = (sh) => {
          sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n{ float red = smoothstep(1.3, 2.2, diffuseColor.r / max(0.02, max(diffuseColor.g, diffuseColor.b))); if (red < 0.85 && vRoseY > 0.43) discard; diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.18, 0.2, 0.25), diffuseColor.rgb * vec3(3.0, 0.45, 0.62), red); }").replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = 0.45;").replace("#include <common>", "#include <common>\nvarying float vRoseY;");
          sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vRoseY;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvRoseY = (modelMatrix * vec4(transformed, 1.0)).y;");
        };
      }
    });
    G.add(h);
  } catch (e) {
  }
  return {
    group: G,
    font,
    sword,
    roots,
    vines,
    update(t, cam) {
      glow.m.uniforms.uTime.value = t;
      flameMat.uniforms.uTime.value = t;
      if (opts.greatsword) glow.m.uniforms.uK.value = 0.45;
      sword.userData.update?.(t);
      WIND.t.value = t;
      WIND.axis.value.set(SWORD.x, 0, SWORD.z);
      if (cam) glow.aim(cam);
      for (const L of lights) {
        const a = L.amp ?? 0.18;
        L.l.intensity = L.base * (1 + a * Math.sin(t * 11 + L.seed * 3) * 0.6 + a * Math.sin(t * 17.3 + L.seed) * 0.4);
      }
      for (const s of shards) {
        s.m.position.y = s.y0 + Math.sin(t * 0.6 + s.seed) * 0.012;
        s.m.rotation.y += 8e-4;
      }
    },
    setPx(px) {
      glow.pm.uniforms.uPx.value = px;
    },
    vol: { fog: null, x: SWORD.x - 0.14, z: SWORD.z - 0.22, r: 0.85, k: 3.3, y0: (G.userData.capY || FONT.top) - 0.02, y1: (G.userData.capY || FONT.top) + 2.15, ext: 1.4 }
  };
}
var WOOD_OLD, FONT, SWORD, groundZ, STRANDS, GLSL_HASH, GLSL_CRUST, WIND, windGLSL, CAND, GLSL_CAND, FIT, TWIGS, ROOTS, BASE, HEAPS, _fibre;
function buildWire(root2, { cell = 0.05, skip = () => false, maxEdge = 2.6 } = {}) {
  root2.updateMatrixWorld(true);
  const P3 = [], N = [], A = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), m3 = new THREE.Matrix3();
  let rnd = 91;
  const R2 = () => (rnd = rnd * 16807 % 2147483647) / 2147483647;
  const skipped = (o) => {
    for (let q = o; q; q = q.parent) if (skip(q)) return true;
    return false;
  };
  root2.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || skipped(o)) return;
    const mats = [].concat(o.material);
    if (mats.some((x) => x.transparent || x.colorWrite === false || x.depthWrite === false)) return;
    const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal;
    if (!pos || !nor) return;
    m3.getNormalMatrix(o.matrixWorld);
    const cnt = pos.count, map = new Int32Array(cnt), keys = /* @__PURE__ */ new Map(), acc = [];
    for (let i = 0; i < cnt; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const k = ((Math.floor(v.x / cell) + 2048) * 4096 + (Math.floor(v.y / cell) + 2048)) * 4096 + (Math.floor(v.z / cell) + 2048);
      let id = keys.get(k);
      if (id === void 0) {
        id = acc.length / 7;
        keys.set(k, id);
        acc.push(0, 0, 0, 0, 0, 0, 0);
      }
      n.fromBufferAttribute(nor, i).applyMatrix3(m3).normalize();
      const b = id * 7;
      acc[b] += v.x;
      acc[b + 1] += v.y;
      acc[b + 2] += v.z;
      acc[b + 3] += n.x;
      acc[b + 4] += n.y;
      acc[b + 5] += n.z;
      acc[b + 6]++;
      map[i] = id;
    }
    const nc = acc.length / 7, C = new Float32Array(nc * 6);
    for (let i = 0; i < nc; i++) {
      const b = i * 7, c = acc[b + 6], nl = Math.hypot(acc[b + 3], acc[b + 4], acc[b + 5]) || 1;
      C.set([acc[b] / c, acc[b + 1] / c, acc[b + 2] / c, acc[b + 3] / nl, acc[b + 4] / nl, acc[b + 5] / nl], i * 6);
    }
    const idx = g.index ? g.index.array : null, tris = (idx ? idx.length : cnt) / 3, seen = /* @__PURE__ */ new Set();
    const edge = (a, b) => {
      if (a === b) return;
      const lo = a < b ? a : b, hi = a < b ? b : a, k = lo * nc + hi;
      if (seen.has(k)) return;
      seen.add(k);
      const ax = C[lo * 6], ay = C[lo * 6 + 1], az = C[lo * 6 + 2], bx = C[hi * 6], by = C[hi * 6 + 1], bz = C[hi * 6 + 2];
      if (Math.hypot(bx - ax, by - ay, bz - az) > cell * maxEdge) return;
      const s = R2();
      P3.push(ax, ay, az, bx, by, bz);
      N.push(C[lo * 6 + 3], C[lo * 6 + 4], C[lo * 6 + 5], C[hi * 6 + 3], C[hi * 6 + 4], C[hi * 6 + 5]);
      A.push(s, 0, s, 1);
    };
    for (let t = 0; t < tris; t++) {
      const a = map[idx ? idx[t * 3] : t * 3], b = map[idx ? idx[t * 3 + 1] : t * 3 + 1], c = map[idx ? idx[t * 3 + 2] : t * 3 + 2];
      edge(a, b);
      edge(b, c);
      edge(c, a);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P3, 3));
  geo.setAttribute("aN", new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute("aSE", new THREE.Float32BufferAttribute(A, 2));
  const U2 = {
    tD: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uNear: { value: 0.1 },
    uFar: { value: 160 },
    uInvProj: { value: new THREE.Matrix4() },
    uCamWorld: { value: new THREE.Matrix4() },
    uTime: { value: 0 },
    uT: { value: 0 },
    uOn: { value: 0 },
    uHide: { value: 1 },
    uCool: { value: 1.5 },
    uK: { value: new THREE.Vector4(1, 1e3, 1, 1) },
    uO: { value: new THREE.Vector3() },
    uGrace: { value: new THREE.Vector3() },
    uKey: { value: new THREE.Vector3(-0.5, 0.45, 0.75).normalize() },
    uBreath: { value: 1 },
    uLens: { value: new THREE.Vector4(0.5, 0.5, 0, 0.36) }
  };
  const mat2 = new THREE.ShaderMaterial({
    uniforms: U2,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: `attribute vec3 aN; attribute vec2 aSE; varying vec3 vP, vN; varying float vEnd, vSeed, vZ;
      void main(){ vP = position; vN = aN; vSeed = aSE.x; vEnd = aSE.y;
        vec4 mv = viewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `precision highp float;
      uniform sampler2D tD; uniform vec2 uRes; uniform float uNear, uFar, uTime, uT, uOn, uHide, uCool, uBreath;
      uniform mat4 uInvProj, uCamWorld; uniform vec4 uK, uLens; uniform vec3 uO, uGrace, uKey;
      varying vec3 vP, vN; varying float vEnd, vSeed, vZ;
      float lz(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
      float scanT(float D){ float D1 = uK.x * uK.y; return D < D1 ? D / uK.x : uK.y + pow((D - D1) / uK.z, 1.0 / uK.w); }
      vec3 fireC(float k){ return mix(mix(vec3(0.30, 0.025, 0.004), vec3(1.0, 0.30, 0.035), smoothstep(0.0, 0.45, k)), vec3(1.0, 0.86, 0.56), smoothstep(0.55, 1.0, k)); }
      vec3 wpos(vec2 uv, float d){ vec4 v = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w; return (uCamWorld * vec4(v.xyz, 1.0)).xyz; }
      void main(){
        // hidden-line removal against the solid sculpture (the net sits within a
        // few cm of the true surface, so the test has that much slack)
        float zs = lz(texture2D(tD, gl_FragCoord.xy / uRes).x);
        float slack = 0.022 + zs * 0.0025;
        if (vZ > zs + slack) discard;
        // fade what lies a little behind the visible surface (inner shells of the scans,
        // two scans overlapping at the base), so only the skin reads, not a tangle
        float skin = 1.0 - smoothstep(0.0, slack, vZ - zs + 0.004);
        vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
        float ndv = dot(N, V);
        if (ndv < -0.08) discard;                                 // the far side of a thin blade or root, and inner shells
        // light: the grace from low in the font, the key, and the silhouette
        vec3 Lg = uGrace - vP; float dg = length(Lg); Lg /= dg;
        float lit = (max(dot(N, Lg), 0.0) * 0.8 + 0.2) * (1.6 / (1.0 + dg * dg * 0.3)) * uBreath
                  + max(dot(N, uKey), 0.0) * 0.45 + pow(1.0 - abs(ndv), 2.2) * 0.9;
        float shim = 0.72 + 0.28 * sin(vP.y * 15.0 - uTime * 2.4 + sin(vP.x * 11.0 + vP.z * 9.0) * 1.8);
        float run = pow(fract(vEnd * 0.999 + vSeed * 7.0 - uTime * (0.5 + vSeed)), 22.0) * 1.8;   // a spark running along the edge
        float I = lit * (shim + run) * skin;
        vec3 col = vec3(0.0);
        if (uOn > 0.5) {
          float D = length(vP - uO), age = uT - scanT(D);
          float wv = step(0.0, age) * exp(-age * uCool) * (1.0 - smoothstep(0.7, 1.5, age * uCool / 1.6));
          wv *= uHide > 0.5 ? 1.0 : 1.0 - smoothstep(0.6, 1.05, D);                   // a hover pulse stays local
          col += fireC(clamp(1.0 - pow(max(age, 0.0), 0.6) * 1.15, 0.0, 1.0)) * I * wv;  // white-hot, orange, ember, gone
        }
        if (uLens.z > 0.001) {
          float dl = texture2D(tD, uLens.xy).x;
          vec3 L = wpos(uLens.xy, dl);
          float lr = length(vP - L), lens = (1.0 - smoothstep(uLens.w * 0.3, uLens.w, lr)) * uLens.z * step(dl, 0.99995);
          col += fireC(0.6 + 0.32 * exp(-lr * 5.0)) * I * lens;
        }
        if (max(col.r, max(col.g, col.b)) < 1e-4) discard;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const lines = new THREE.LineSegments(geo, mat2);
  lines.frustumCulled = false;
  const scene2 = new THREE.Scene();
  scene2.add(lines);
  return { scene: scene2, uniforms: U2, edges: P3.length / 6 };
}
function makeEnvMap(renderer2) {
  const s = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    toneMapped: false,
    vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vD; void main(){ float e = vD.y;
      vec3 c = mix(vec3(0.030, 0.034, 0.045), vec3(0.075, 0.085, 0.11), smoothstep(-0.1, 0.25, e));
      c = mix(c, vec3(0.05, 0.06, 0.085), smoothstep(0.3, 1.0, e));
      c += vec3(0.25, 0.16, 0.08) * exp(-pow(length(vD.xz - normalize(vec2(-0.7, 0.4)) * 0.9), 2.0) * 6.0) * smoothstep(-0.1, 0.4, e) * 0.5;
      gl_FragColor = vec4(c, 1.0); }`
  }));
  s.add(dome);
  const pm = new THREE.PMREMGenerator(renderer2);
  const world = pm.fromScene(s, 0.02, 0.1, 100).texture;
  const warm2 = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.8) }));
  warm2.position.set(-6, 1, 12);
  s.add(warm2);
  const warm22 = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.9, 0.4) }));
  warm22.position.set(8, -6, 10);
  s.add(warm22);
  const strip = (w, h, pos, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  strip(2.2, 22, [-11, 3, 9], [2.1, 1.85, 1.55]);
  strip(1.4, 18, [12, 4, -6], [1.3, 1.7, 2.6]);
  strip(20, 1.6, [0, 16, 3], [1.8, 1.7, 1.6]);
  const blade = pm.fromScene(s, 0.01, 0.1, 100).texture;
  pm.dispose();
  return { world, blade };
}
function addLights(scene2) {
  const hemi = new THREE.HemisphereLight(9278886, 2762790, 0.5);
  scene2.add(hemi);
  const moon = new THREE.DirectionalLight(12633550, 1.45);
  moon.position.set(-4, 20, -6);
  moon.target.position.set(0, 0, -2);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera;
  sc.left = -14;
  sc.right = 14;
  sc.top = 14;
  sc.bottom = -14;
  sc.near = 1;
  sc.far = 60;
  moon.shadow.bias = -4e-4;
  moon.shadow.normalBias = 0.02;
  scene2.add(moon, moon.target);
  const fill = new THREE.DirectionalLight(10265523, 0.36);
  fill.position.set(2, 4, 12);
  scene2.add(fill);
  const key = new THREE.SpotLight(16766636, 4.5, 16, 0.3, 0.7, 1.2);
  key.position.set(-3.8, 5.2, 6.2);
  key.target.position.set(-0.1, 1.7, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -3e-4;
  key.shadow.normalBias = 0.015;
  key.shadow.camera.near = 3;
  key.shadow.camera.far = 14;
  scene2.add(key, key.target);
  const wash = new THREE.SpotLight(15918806, 70, 40, 0.22, 0.9, 1.6);
  wash.position.set(-9, 7, 4);
  wash.target.position.set(-3.5, 4.2, -9.2);
  scene2.add(wash, wash.target);
  const lamp2 = new THREE.SpotLight(16770248, 330, 60, 0.5, 0.4, 1.6);
  lamp2.position.set(-8, 18, -6);
  lamp2.target.position.set(0.6, 9.8, -21.5);
  lamp2.castShadow = true;
  lamp2.shadow.mapSize.set(2048, 2048);
  lamp2.shadow.bias = -5e-4;
  lamp2.shadow.normalBias = 0.04;
  lamp2.shadow.radius = 1.5;
  scene2.add(lamp2, lamp2.target);
  return { hemi, moon, lamp: lamp2, fill, key, wash };
}
function buildFrontCinders(root2, n = 2600) {
  const P3 = [], N = [], v = new THREE.Vector3(), nm = new THREE.Vector3(), m3 = new THREE.Matrix3();
  const meshes = [];
  root2.updateMatrixWorld(true);
  const inVines = (o) => {
    for (let q = o; q; q = q.parent) if (q.name === "vines") return true;
    return false;
  };
  root2.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position && o.geometry.attributes.normal && o.visible && !inVines(o)) meshes.push(o);
  });
  const w = meshes.map((o) => o.geometry.attributes.position.count), tot = w.reduce((a, b) => a + b, 0);
  let seed = 7;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    let k = r() * tot, j = 0;
    while (k > w[j]) {
      k -= w[j];
      j++;
    }
    const o = meshes[j], g = o.geometry, idx = Math.floor(r() * g.attributes.position.count);
    v.fromBufferAttribute(g.attributes.position, idx).applyMatrix4(o.matrixWorld);
    nm.fromBufferAttribute(g.attributes.normal, idx).applyMatrix3(m3.getNormalMatrix(o.matrixWorld)).normalize();
    if (v.y < 0.04) {
      i--;
      continue;
    }
    P3.push(v.x, v.y, v.z);
    N.push(nm.x, nm.y, nm.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P3, 3));
  geo.setAttribute("aN", new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, r), 2));
  const U2 = { uO: { value: new THREE.Vector3() }, uK: { value: new THREE.Vector4(1, 1e3, 1, 1) }, uT: { value: 0 }, uOn: { value: 0 }, uPx: { value: 1 } };
  const mat2 = new THREE.ShaderMaterial({
    // they write depth (a round core, the rest discarded) so the portrait bokeh keeps
    // them sharp: without it they sat on background depth and were sprayed into sand
    uniforms: U2,
    transparent: true,
    depthWrite: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: `attribute vec3 aN; attribute vec2 aSeed; uniform vec3 uO; uniform vec4 uK; uniform float uT, uOn, uPx; varying float vAge, vA;
      float scanT(float D){ float D1 = uK.x * uK.y; return D < D1 ? D / uK.x : uK.y + pow((D - D1) / uK.z, 1.0 / uK.w); }
      void main(){
        float D = length(position - uO);
        float life = mix(0.3, 0.85, aSeed.x), age = uT - scanT(D) - aSeed.y * 0.12;   // short-lived: they die in the band behind the front
        vAge = age / life; vA = uOn * step(0.0, age) * step(age, life) * step(0.62, fract(aSeed.x * 7.31 + aSeed.y * 3.7));
        vec3 p = position + aN * (0.012 + 0.09 * age * (0.6 + aSeed.y)) + vec3(0.0, 0.34 * age + 0.22 * age * age, 0.0);
        p.x += sin(age * 5.0 + aSeed.x * 40.0) * 0.03 * age; p.z += cos(age * 4.1 + aSeed.y * 30.0) * 0.03 * age;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = vA > 0.0 ? uPx * mix(2.4, 1.2, vAge) * (0.7 + 0.6 * aSeed.y) * 7.0 / -mv.z : 0.0; }`,
    fragmentShader: `varying float vAge, vA;
      vec3 fire(float k){ return mix(mix(vec3(0.3, 0.025, 0.004), vec3(1.0, 0.30, 0.035), smoothstep(0.0, 0.45, k)), vec3(1.0, 0.86, 0.56), smoothstep(0.55, 1.0, k)); }
      void main(){ if (vA <= 0.0) discard; vec2 d = gl_PointCoord - 0.5; float a = exp(-dot(d, d) * 16.0); if (a < 0.3) discard;
        gl_FragColor = vec4(fire(0.8 - 0.6 * vAge) * a * (1.0 - vAge) * 6.0, 1.0); }`
  });
  const pts = new THREE.Points(geo, mat2);
  pts.frustumCulled = false;
  pts.renderOrder = 7;
  return { pts, U: U2 };
}
function initShrineConstants() {

    REF = { w: 686, h: 904, f: 1443, cx: 343, cy: 452 };
    CAM = { x: 0, y: 1.75, z: 8.6 };
    VFOV = 2 * Math.atan(REF.cy / REF.f) * 180 / Math.PI;
    TEX = {};
    loader = new THREE.ImageBitmapLoader().setCrossOrigin("anonymous").setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
    DET2 = { value: 1 };
    P = new Uint8Array(512);
    {
      const r = rng2(7);
      const p = [...Array(256).keys()];
      for (let i = 255; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [p[i], p[j]] = [p[j], p[i]];
      }
      for (let i = 0; i < 512; i++) P[i] = p[i & 255];
    }
    fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    lerp = (a, b, t) => a + (b - a) * t;

    buf = () => ({ pos: [], uv: [], sway: [], idx: [] });
    frame = (x, y, z, yaw, tilt = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(tilt));

    V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    COMMON_V = `
uniform float uWind, uGrow, uLoop, uLoopT;
attribute float aFree, aBorn;
// Once grown, the ivy keeps growing a little, in a loop: slow waves run up
// every stem, and where one passes the leaves draw in and unfurl again and the
// flowers half close and reopen. 0 where no wave is, 1 at a crest.
float loopWave(float born, float seed){ return uLoop*pow(.5+.5*sin(uLoopT*.6-born*9.+seed*4.1),3.); }
// the shrine's wind, as altar.js blows it, plus a pendulum swing for what hangs free
vec3 vineWind(vec3 wp, float free){
  float t=uWind; vec3 ph=wp*vec3(1.3,.8,1.1);
  float gust=.65+.35*sin(t*.31)*sin(t*.17+1.3);
  vec3 d=vec3(sin(t*.83+ph.y+ph.x)*.7+sin(t*1.9+ph.z*2.3)*.3, sin(t*1.21+ph.x*1.7)*.12,
              cos(t*.71+ph.z+ph.y*.7)*.6+sin(t*2.3+ph.x*3.)*.2);
  // and what hangs free swings slowly, each strand on its own phase (~5 s)
  vec3 sw=vec3(sin(t*1.25+ph.x*2.1+ph.z*1.7),0.,cos(t*1.05+ph.x*1.3))*free*free*.085;
  return d*gust*(.0022+free*free*.09)+sw;
}`;
    PROJECT_WIND = `
  vec4 mvPosition = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  vec4 vineW = modelMatrix * mvPosition;
  vineW.xyz += vineWind(vineW.xyz, aFree);
  vWP = vineW.xyz;
  mvPosition = viewMatrix * vineW;
  gl_Position = projectionMatrix * mvPosition;`;
    TRANS_F = `
uniform vec3 uGraceA, uGraceB; uniform float uGraceK, uWind;
varying vec3 vWP, vWN;
vec3 graceThrough(vec3 alb, float thin){
  vec3 ab=uGraceB-uGraceA; float h=clamp(dot(vWP-uGraceA,ab)/dot(ab,ab),0.,1.);
  vec3 L=uGraceA+ab*h-vWP; float d=length(L); L/=d;
  vec3 V=normalize(cameraPosition-vWP), N=normalize(vWN); if(dot(N,V)<0.) N=-N;
  float back=max(dot(-N,L),0.)*.8+pow(max(dot(-V,L),0.),3.)*.6;   // lit from behind
  float front=max(dot(N,L),0.)*.35;
  float fall=1./(1.+d*d*5.5)*(1.-h*.55);
  return alb*vec3(1.,.72,.38)*(back*thin+front)*fall*uGraceK;
}`;
    HINGE = 0.13;

    TAU = Math.PI * 2;
    Voxels = class {
      constructor(min, max, cell = 0.02) {
        this.min = min;
        this.cell = cell;
        this.nx = Math.ceil((max.x - min.x) / cell);
        this.ny = Math.ceil((max.y - min.y) / cell);
        this.nz = Math.ceil((max.z - min.z) / cell);
        this.g = new Uint16Array(this.nx * this.ny * this.nz);
      }
      idx(x, y, z) {
        const i = Math.floor((x - this.min.x) / this.cell), j = Math.floor((y - this.min.y) / this.cell), k = Math.floor((z - this.min.z) / this.cell);
        if (i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz) return -1;
        return (j * this.nz + k) * this.nx + i;
      }
      sphere(cx, cy, cz, r, id = 65e3) {
        const c = this.cell, rc = Math.ceil(r / c);
        const ci = Math.floor((cx - this.min.x) / c), cj = Math.floor((cy - this.min.y) / c), ck = Math.floor((cz - this.min.z) / c);
        for (let j = cj - rc; j <= cj + rc; j++) {
          if (j < 0 || j >= this.ny) continue;
          for (let k = ck - rc; k <= ck + rc; k++) {
            if (k < 0 || k >= this.nz) continue;
            for (let i = ci - rc; i <= ci + rc; i++) {
              if (i < 0 || i >= this.nx) continue;
              const x = this.min.x + (i + 0.5) * c - cx, y = this.min.y + (j + 0.5) * c - cy, z = this.min.z + (k + 0.5) * c - cz;
              if (x * x + y * y + z * z <= r * r) this.g[(j * this.nz + k) * this.nx + i] = id + 1;
            }
          }
        }
      }
      solid(x, y, z, self = -1) {
        if (y < 0) return true;
        const i = this.idx(x, y, z);
        if (i < 0) return false;
        const g = this.g[i];
        return g !== 0 && g !== self + 1;
      }
    };
    DIRS = (() => {
      const d = [], n = 14;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const z = Math.sqrt(1 - t * 0.92);
        const rr = Math.sqrt(1 - z * z);
        const a = i * 2.39996;
        d.push([Math.cos(a) * rr, Math.sin(a) * rr, z]);
      }
      return d;
    })();




    WOOD_OLD = typeof location !== "undefined" && new URLSearchParams(location.search).has("wood1");
    FONT = { x: -0.06, z: -0.05, rim: 0.64, top: 0.99 };
    SWORD = { x: -0.035, z: -0.03, tip: 0.86, guard: 3.2, top: 3.58 };
    groundZ = (py, y = 0) => CAM.z - REF.f * (CAM.y - y) / (py - REF.cy);
    STRANDS = [
      // --- trunk: rises from the ground at the left of the font, bows out, arcs into the column
      { braid: 3, pts: [[150, 800, "g", 0.07], [178, 772, 0.72, 0.082], [196, 728, 0.56, 0.088], [205, 680, 0.44, 0.088], [204, 630, 0.34, 0.086], [197, 580, 0.27, 0.082], [195, 530, 0.21, 0.08], [201, 482, 0.15, 0.076], [217, 442, 0.1, 0.072], [244, 408, 0.06, 0.068], [276, 384, 0.03, 0.064], [303, 362, 0.02, 0.06], [320, 332, 0, 0.056], [328, 292, -0.01, 0.053], [330, 252, -0.01, 0.05], [332, 218, 0, 0.044], [322, 200, 0.02, 0.03], [300, 196, 0.03, 0.02], [286, 200, 0.03, 0.012]], red: [0.62, 1] },
      { braid: 2, pts: [[240, 792, "g", 0.06], [238, 742, 0.6, 0.066], [232, 692, 0.48, 0.066], [228, 642, 0.38, 0.064], [222, 592, 0.3, 0.06], [218, 540, 0.24, 0.058], [224, 495, 0.18, 0.056], [238, 456, 0.13, 0.054], [262, 420, 0.09, 0.05], [292, 395, 0.05, 0.048], [318, 372, 0.03, 0.047], [338, 340, 0.02, 0.046], [346, 300, 0, 0.045], [343, 260, -0.02, 0.043], [341, 226, -0.02, 0.038], [350, 204, -0.01, 0.028], [372, 202, 0, 0.018], [386, 210, 0, 0.01]], red: [0.6, 1] },
      // inner loop: from the basin up to the left and back into the column
      { braid: 2, pts: [[306, 594, 0.16, 0.038], [286, 562, 0.2, 0.044], [263, 526, 0.21, 0.047], [250, 490, 0.19, 0.048], [250, 455, 0.16, 0.048], [262, 425, 0.12, 0.046], [285, 401, 0.08, 0.045], [310, 386, 0.05, 0.044], [335, 365, 0.04, 0.044], [352, 335, 0.03, 0.043], [358, 300, 0.02, 0.042], [355, 262, 0.01, 0.04], [352, 230, 0.02, 0.034], [362, 206, 0.03, 0.02]], red: [0.55, 1] },
      // right-hand strands from the rim
      { braid: 2, pts: [[424, 604, "f", 0.04], [423, 566, 0.3, 0.042], [413, 531, 0.26, 0.042], [396, 505, 0.22, 0.04], [379, 480, 0.18, 0.04], [367, 450, 0.14, 0.04], [361, 420, 0.1, 0.04], [363, 390, 0.06, 0.04], [366, 355, 0.03, 0.04], [368, 320, 0.01, 0.04], [362, 285, -0.02, 0.038], [357, 250, -0.03, 0.035], [361, 222, -0.03, 0.03], [374, 206, -0.02, 0.018]], red: [0.55, 1] },
      { braid: 1, pts: [[394, 606, 0.38, 0.03], [389, 570, 0.36, 0.03], [379, 536, 0.3, 0.03], [368, 505, 0.25, 0.028], [362, 472, 0.2, 0.027], [360, 442, 0.16, 0.026], [364, 410, 0.12, 0.026]] },
      { braid: 1, pts: [[412, 560, 0.2, 0.018], [420, 538, 0.18, 0.02], [412, 515, 0.17, 0.02], [398, 498, 0.16, 0.018]] },
      // back strands behind the blade, to fill the column mass
      { braid: 2, pts: [[262, 592, -0.34, 0.055], [272, 540, -0.34, 0.055], [290, 490, -0.3, 0.053], [308, 440, -0.26, 0.05], [322, 390, -0.22, 0.05], [333, 340, -0.18, 0.048], [339, 290, -0.14, 0.046], [337, 246, -0.1, 0.042], [331, 214, -0.06, 0.03]], red: [0.5, 1] },
      { braid: 2, pts: [[408, 590, -0.28, 0.05], [398, 545, -0.3, 0.05], [382, 500, -0.3, 0.049], [364, 455, -0.26, 0.047], [349, 405, -0.2, 0.046], [336, 356, -0.15, 0.045], [327, 311, -0.11, 0.044], [330, 264, -0.08, 0.04], [339, 228, -0.06, 0.03]], red: [0.5, 1] },
      // upper-right branch and its twigs
      { braid: 1, pts: [[352, 308, 0.02, 0.03], [370, 296, 0, 0.028], [388, 285, -0.02, 0.025], [399, 270, -0.04, 0.022], [409, 253, -0.06, 0.018], [422, 238, -0.08, 0.014], [437, 225, -0.1, 0.01], [452, 213, -0.11, 5e-3]], red: [0, 0.3] },
      { braid: 1, pts: [[392, 283, -0.03, 0.01], [397, 295, -0.03, 8e-3], [396, 307, -0.03, 5e-3], [392, 313, -0.03, 2e-3]] },
      { braid: 1, pts: [[360, 322, 0.03, 0.012], [374, 330, 0.04, 9e-3], [386, 340, 0.05, 6e-3], [394, 346, 0.05, 3e-3]] },
      { braid: 1, pts: [[410, 256, -0.06, 0.01], [418, 262, -0.06, 7e-3], [426, 266, -0.06, 3e-3]] },
      // left spur twigs off the arc
      { braid: 1, pts: [[250, 470, 0.2, 0.016], [236, 452, 0.22, 0.012], [226, 440, 0.23, 7e-3], [218, 432, 0.23, 3e-3]] },
      { braid: 1, pts: [[292, 392, 0.06, 0.014], [296, 360, 0.07, 0.011], [300, 330, 0.08, 8e-3], [306, 302, 0.08, 4e-3]] },
      // charred root crossing the rim diagonally in front of the blade
      { braid: 1, kind: 1, pts: [[176, 664, 0.82, 0.04], [196, 640, 0.74, 0.04], [220, 618, 0.64, 0.038], [246, 596, 0.55, 0.035], [272, 574, 0.46, 0.031], [295, 552, 0.38, 0.027], [312, 536, 0.32, 0.02], [324, 526, 0.28, 0.012]] },
      // dry dark twigs sticking out at the left
      { braid: 1, kind: 1, pts: [[184, 612, 0.55, 0.018], [166, 590, 0.56, 0.015], [142, 560, 0.58, 0.012], [116, 530, 0.6, 9e-3], [91, 500, 0.62, 6e-3], [66, 470, 0.64, 2e-3]] },
      { braid: 1, kind: 1, pts: [[142, 560, 0.58, 9e-3], [134, 534, 0.58, 7e-3], [128, 508, 0.58, 4e-3]] },
      { braid: 1, kind: 1, pts: [[116, 530, 0.6, 6e-3], [100, 526, 0.61, 4e-3], [84, 518, 0.62, 2e-3]] },
      { braid: 1, pts: [[186, 700, 0.8, 0.012], [174, 684, 0.82, 9e-3], [165, 668, 0.84, 6e-3], [158, 656, 0.85, 2e-3]] },
      { braid: 1, pts: [[176, 752, 0.9, 0.01], [160, 736, 0.92, 8e-3], [146, 722, 0.94, 4e-3]] },
      // root flare: fibres spreading onto the ground on the left, lit by the candles
      { braid: 2, pts: [[200, 700, 0.62, 0.05], [182, 742, 0.8, 0.05], [152, 776, "g", 0.045], [112, 796, "g", 0.03], [72, 806, "g", 0.014]] },
      { braid: 2, pts: [[216, 716, 0.6, 0.046], [202, 758, 0.84, 0.046], [176, 790, "g", 0.04], [141, 808, "g", 0.025], [102, 816, "g", 0.01]] },
      { braid: 2, pts: [[232, 740, 0.64, 0.045], [229, 776, "g", 0.045], [216, 806, "g", 0.034], [196, 826, "g", 0.018]] },
      { braid: 2, pts: [[252, 742, 0.6, 0.04], [262, 780, "g", 0.04], [270, 815, "g", 0.03], [276, 846, "g", 0.014]] },
      // dark roots spreading toward the camera in front of the font base
      { braid: 2, kind: 1, pts: [[288, 760, "f", 0.045], [306, 800, "g", 0.042], [326, 838, "g", 0.032], [340, 872, "g", 0.014]] },
      { braid: 2, kind: 1, pts: [[330, 770, "f", 0.04], [360, 806, "g", 0.036], [388, 836, "g", 0.026], [412, 860, "g", 0.01]] },
      { braid: 1, kind: 1, pts: [[262, 796, "g", 0.04], [256, 836, "g", 0.03], [250, 868, "g", 0.014]] },
      { braid: 1, kind: 1, pts: [[380, 772, "f", 0.03], [410, 800, "g", 0.028], [440, 818, "g", 0.02], [470, 830, "g", 8e-3]] },
      // dark root down the right side of the pedestal, and debris under the roses
      { braid: 2, kind: 1, pts: [[414, 602, "f", 0.03], [424, 632, "f+0.02", 0.032], [430, 668, "f+0.03", 0.032], [433, 704, 0.7, 0.03], [436, 738, "g", 0.028], [452, 760, "g", 0.02]] },
      { braid: 1, kind: 1, pts: [[440, 770, "g", 0.03], [476, 780, "g", 0.026], [520, 786, "g", 0.02], [566, 786, "g", 0.012]] },
      { braid: 1, kind: 1, pts: [[448, 748, "g", 0.026], [490, 752, "g", 0.022], [536, 760, "g", 0.016], [590, 770, "g", 8e-3]] }
    ];
    GLSL_HASH = `
  float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z); }
`;
    GLSL_CRUST = `
  vec3 crustOver(vec3 base, vec3 p, float amount){
    float big = vnoise(p * vec3(13.0, 7.0, 13.0) + 3.0), mid = vnoise(p * 34.0 + 1.7), fine = vnoise(p * 90.0);
    float c = smoothstep(0.72 - 0.32 * amount, 0.86 - 0.3 * amount, big * 0.6 + mid * 0.3 + fine * 0.15);
    vec3 red = mix(vec3(0.075, 0.02, 0.008), vec3(0.21, 0.075, 0.035), smoothstep(0.45, 0.9, mid * 0.6 + fine * 0.4));
    return mix(base, red, c); }`;
    WIND = { t: { value: 0 }, axis: { value: new THREE.Vector3() } };
    windGLSL = (amp, y0, y1, r0, r1) => `
  { vec3 wp = transformed; float t = uWind;
    float r = length(wp.xz - uWindAxis.xz);
    float k = smoothstep(${y0.toFixed(2)}, ${y1.toFixed(2)}, wp.y) * smoothstep(${r0.toFixed(2)}, ${r1.toFixed(2)}, r);
    k = k * k * (0.6 + 0.4 * k);
    vec3 ph = wp * vec3(1.3, 0.8, 1.1);
    float gust = 0.65 + 0.35 * sin(t * 0.31) * sin(t * 0.17 + 1.3);
    vec3 d = vec3(sin(t * 0.83 + ph.y + ph.x) * 0.7 + sin(t * 1.9 + ph.z * 2.3) * 0.3,
                  sin(t * 1.21 + ph.x * 1.7) * 0.2,
                  cos(t * 0.71 + ph.z + ph.y * 0.7) * 0.6 + sin(t * 2.3 + ph.x * 3.0) * 0.2);
    transformed += d * k * ${amp.toFixed(3)} * gust; }`;
    CAND = [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)];
    GLSL_CAND = `
  uniform vec4 uCand[3];
  vec3 candleBounce(vec3 wp, vec3 wn, vec3 alb){ vec3 acc = vec3(0.0);
    for (int i = 0; i < 3; i++){ vec3 L = uCand[i].xyz - wp; float d = length(L); L /= max(d, 1e-3);
      float wrap = clamp(dot(normalize(wn), L) * 0.65 + 0.35, 0.0, 1.0);
      acc += uCand[i].w * wrap / (1.0 + d * d / 0.07); }
    return alb * vec3(1.0, 0.55, 0.22) * acc; }`;
    FIT = {
      model: "altar_ehy",
      yaw: 0,
      fx: -0.075,
      fz: -0.06,
      // font axis in normalised model space (from an x-z density map of the rim band)
      lean: 0.367,
      bladeZ0: -0.106,
      // the scan's blade leans back: z = bladeZ0 - lean * (h - 0.45)
      hr: 0.23,
      hg: 0.8,
      // rim and crossguard heights (fractions of model height)
      rimY: 0.92,
      guardY: 3.26,
      top: 3.55,
      gFont: 3.37,
      gFontZ: 1.5,
      gTree: 3.7,
      blend: 0.12,
      x: -0.19,
      xTop: -0.22,
      z: 0,
      // world offsets of the font band and of the tree/blade relative to it
      pullL: -0.95,
      pullK: 0.35,
      // squeeze anything left of pullL (world x, relative to the font) back toward it
      sprawl: 0.78,
      sprawlK: 0.55,
      // compact low roots beyond this radius
      tint: [1, 1, 1]
    };
    TWIGS = [
      [[192, 604, 0.5, 0.013], [180, 592, 0.51, 0.012], [174, 578, 0.52, 0.011], [160, 570, 0.53, 9e-3], [150, 556, 0.55, 8e-3], [141, 548, 0.56, 7e-3], [132, 536, 0.57, 5e-3], [124, 532, 0.58, 4e-3], [117, 524, 0.58, 2e-3]],
      [[150, 556, 0.55, 6e-3], [146, 544, 0.55, 5e-3], [140, 538, 0.55, 4e-3], [137, 527, 0.55, 2e-3]],
      [[174, 578, 0.52, 7e-3], [168, 566, 0.52, 5e-3], [170, 553, 0.52, 4e-3], [166, 544, 0.52, 2e-3]],
      [[132, 536, 0.57, 4e-3], [122, 541, 0.57, 3e-3], [113, 540, 0.57, 2e-3]],
      [[194, 690, 0.8, 0.01], [176, 698, 0.82, 8e-3], [160, 707, 0.84, 6e-3], [146, 716, 0.85, 2e-3]],
      [[176, 740, 0.92, 9e-3], [158, 742, 0.93, 7e-3], [142, 746, 0.94, 5e-3], [130, 750, 0.95, 2e-3]],
      [[430, 700, 0.72, 0.024], [440, 682, 0.71, 0.02], [444, 662, 0.7, 0.015], [440, 645, 0.69, 9e-3], [431, 634, 0.68, 4e-3]]
    ];
    ROOTS = [
      { yaw: 262, h: 0.86, sx: 0.5, x: -0.66, z: 0.6, char: 0 },
      { yaw: 150, h: 0.46, sx: 1.6, sz: 1.3, x: 0, z: 1.4, char: 0.8 },
      { yaw: 20, h: 0.42, sx: 1.4, sz: 1.1, x: 0.85, z: 0.95, char: 1 },
      { yaw: 30, h: 1.25, sx: 0.3, sz: 0.36, x: "sword", z: "sword", y: 3.13, flip: true, char: 0, crust: 1 }
    ];
    BASE = { model: "base_hy", yaw: 0, h: 0.95, s: 1.02, sz: 1.2, x: 0.31, z: -0.1, dy: -0.1, tilt: 0.1 };
    HEAPS = [];
}

let constantsReady = false;
export async function createShrine(renderer2, opts = {}) {
  if (!constantsReady) {
    initShrineConstants();
    constantsReady = true;
  }
  renderer2.shadowMap.enabled = true;
  renderer2.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer2.shadowMap.autoUpdate = false;
  const post = createPost(renderer2);
  const scene2 = new THREE.Scene();
  const camera2 = new THREE.PerspectiveCamera(VFOV, REF.w / REF.h, 0.1, 160);
  const list = [
    ["bark_c", true],
    ["bark_n", false],
    ["bark_r", false],
    ["wall_c", true],
    ["wall_n", false],
    ["wall_r", false],
    ["frond_c", true],
    ["frond_n", false],
    ["leafb_c", true],
    ["leafb_n", false],
    ["leafm_c", true],
    ["leafm_n", false],
    ["plaster_c", true],
    ["plaster_n", false],
    ["plaster_r", false],
    ["steps2_c", true],
    ["steps2_n", false],
    ["steps2_r", false],
    ["concrete_c", true],
    ["concrete_n", false],
    ["concrete_r", false],
    ["ash_c", true],
    ["ash_n", false],
    ["ash_r", false]
  ];
  const aniso = renderer2.capabilities.getMaxAnisotropy();
  await Promise.all(list.map(async ([k, srgb]) => {
    TEX[k] = await tex("sword-shrine-assets/tex/" + k + ".webp", { srgb, aniso });
  }));
  for (const k of ["frond_c", "frond_n", "leafb_c", "leafb_n", "leafm_c", "leafm_n"]) if (TEX[k]) TEX[k].wrapS = TEX[k].wrapT = THREE.ClampToEdgeWrapping;
  const envMaps = makeEnvMap(renderer2);
  scene2.environment = envMaps.world;
  scene2.background = null;
  const lights = addLights(scene2);
  const env = { plants: [] };
  const world = { skyMat: { uniforms: { uTime: { value: 0 } } } };
  const altar = await buildAltar(scene2, envMaps.blade, { mode: "ehy", base: "hy", greatsword: opts.greatsword ?? true });
  const sx = altar.sword.position.x, sz = altar.sword.position.z, gy = altar.sword.userData.guardY ?? 3.4;
  const grace = new THREE.PointLight(16760690, 5.5, 7.5, 1.5);
  grace.position.set(sx, 1.02, sz + 0.28);
  scene2.add(grace);
  const graceHi = new THREE.PointLight(16766106, 1.6, 5, 1.7);
  graceHi.position.set(sx - 0.55, 2.3, sz + 0.75);
  scene2.add(graceHi);
  const rim = new THREE.SpotLight(12175871, 30, 22, 0.32, 0.65, 1.4);
  rim.position.set(sx + 1.6, gy + 3.6, sz - 4.8);
  rim.target.position.set(sx, gy + 0.1, sz);
  scene2.add(rim, rim.target);
  const gkey = new THREE.SpotLight(16766632, 42, 14, 0.24, 0.75, 1.3);
  gkey.position.set(sx - 2.6, gy + 2.2, sz + 4.4);
  gkey.target.position.set(sx, gy + 0.05, sz);
  scene2.add(gkey, gkey.target);
  const spill = new THREE.PointLight(16758886, 3, 16, 0.85);
  spill.position.set(sx, 0.85, sz + 2.6);
  scene2.add(spill);
  lights.lamp.intensity = 110;
  lights.wash.intensity = 22;
  lights.moon.intensity = 2.3;
  lights.moon.color.set(11846364);
  Object.assign(lights, { grace, graceHi, rim, gkey, spill });
  Object.assign(altar.vol, { k: 1.1, r: 0.6 });
  renderer2.shadowMap.needsUpdate = true;
  const LOOK = {
    exposure: 1.3,
    tm: 1,
    shoulder: 0.6,
    bloom: 0.14,
    bloomTh: 0.72,
    bloomKnee: 0.45,
    ao: 0.7,
    aoRadius: 0.35,
    aoIntensity: 1.1,
    haze: 1842981,
    hazeK: 0.012,
    hazeStart: 9,
    vignette: 0,
    grain: 0,
    sat: 0.95,
    contrast: 1,
    lift: 0,
    dof: 0.45,
    focus: 10,
    shadowTint: [0.93, 0.99, 1.1],
    highTint: [1.04, 1, 0.95],
    // the plaza melts away behind the sculpture; only the altar and its candles hold focus
    // portrait lens: in focus 1.2 m either side of the altar, then the circle of
    // confusion grows as |z - focus| / z; bright points open into discs
    dofBg: true,
    focusRange: 2.3,
    cocK: 1.7,
    bokehR: 0.02,
    // (the whole sculpture sharp, candles to the back roots)
    // at retina density the composite's edge blend only softens detail
    fxaa: (renderer2.getPixelRatio() || 1) < 1.5
  };
  const FRAMES = {
    // (framed for the two-hand grip: pulled back so pommel, candles, and embers fit beside the card)
    side: { tx: CAM.x - 0.08, ty: 2.05, tz: 0, dist: 11.0, az: 0, pol: 90.5, fovK: 1, ox: -0.2, oy: 0 },
    behind: { tx: CAM.x, ty: 2.25, tz: 0, dist: 9.2, az: 0, pol: 91, fovK: 1, ox: 0, oy: 0 }
  };
  const view = { ...FRAMES.side };
  function frame3(name, ox) {
    Object.assign(view, FRAMES[name]);
    if (ox !== void 0 && name === "side") view.ox = ox;
  }
  const sph = new THREE.Spherical(), tgt = new THREE.Vector3();
  function aim(aspect, lean = { x: 0, y: 0 }) {
    tgt.set(view.tx, view.ty, view.tz);
    sph.set(view.dist, THREE.MathUtils.degToRad(view.pol + lean.y), view.az + lean.x);
    camera2.position.setFromSpherical(sph).add(tgt);
    camera2.lookAt(tgt);
    camera2.aspect = aspect;
    camera2.fov = VFOV * view.fovK;
    if (view.ox || view.oy) camera2.setViewOffset(aspect * 1e3, 1e3, -view.ox * aspect * 1e3, view.oy * 1e3, aspect * 1e3, 1e3);
    else camera2.clearViewOffset();
    camera2.updateProjectionMatrix();
  }
  let target = null;
  const size = new THREE.Vector2();
  function resize(w, h) {
    w = Math.max(2, Math.round(w));
    h = Math.max(2, Math.round(h));
    if (target && target.width === w && target.height === h) return;
    target?.dispose();
    target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false });
    target.texture.colorSpace = THREE.NoColorSpace;
    size.set(w, h);
    altar.setPx(h / REF.h * 2.2);
  }
  function render(t, aspect, lean) {
    aim(aspect, lean);
    LOOK.focus = view.dist;
    altar.update(t, camera2);
    const br = 1 + 0.12 * Math.sin(t * 1.3) + 0.04 * Math.sin(t * 4.1);
    wire.uniforms.uBreath.value = br;
    lights.grace.intensity = 5.5 * br;
    lights.graceHi.intensity = 1.6 * br;
    LOOK.vol = altar.vol;
    {
      const S = LOOK.scan, C = cinders2.U;
      C.uOn.value = S.on && S.hide > 0.5 ? 1 : 0;
      C.uO.value.copy(S.o);
      C.uK.value.set(S.v, S.t1, S.K2, S.e2);
      C.uT.value = S.t;
      C.uPx.value = size.y / 900 * 1.6;
    }
    for (const m of env.plants || []) m.userData.time.value = t;
    world.skyMat.uniforms.uTime.value = t;
    post.render(scene2, camera2, LOOK, t, target, size);
    renderer2.setRenderTarget(null);
  }
  const cinders2 = buildFrontCinders(altar.group);
  scene2.add(cinders2.pts);
  const wire = buildWire(altar.group, { cell: 0.075, skip: (o) => o.name === "vines" || o.name === "mound" || o.isPoints });
  wire.uniforms.uGrace.value.set(sx, 1.02, sz + 0.28);
  LOOK.wire = wire;
  console.debug("scan wire:", wire.edges, "edges");
  const setGrow = (k) => altar.vines?.setGrow(k * 1.4);
  const setLoop = (k, t) => altar.vines?.setLoop?.(k, t);
  const graceAt = new THREE.Vector3(sx, 1.02, sz + 0.28);
  LOOK.scan = {
    on: false,
    o: graceAt.clone(),
    v: 1,
    t1: 1e3,
    K2: 1,
    e2: 1,
    t: 0,
    hide: 0,
    cool: 1.6,
    lens: 0,
    lensR: 0.58,
    lensUV: new THREE.Vector2(),
    sculpt: new THREE.Vector4(sx, sz, 1.9, (altar.sword.userData.top ?? 4.45) + 0.1)
  };
  const axisPoint = (ndc, out = new THREE.Vector3()) => {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera2);
    const o = ray.ray.origin, d = ray.ray.direction, a = new THREE.Vector3(sx, 0, sz), u = new THREE.Vector3(0, 1, 0);
    const w = o.clone().sub(a), b = d.dot(u), dd = d.dot(w), e = u.dot(w), den = 1 - b * b;
    const s2 = den > 1e-6 ? (e - b * dd) / den : 0;
    return out.set(sx, THREE.MathUtils.clamp(s2, 0.6, 4.2), sz);
  };
  const scanFrom = new THREE.Vector3(sx, 0.42, sz + 0.28);
  return {
    scene: scene2,
    camera: camera2,
    view,
    frame: frame3,
    FRAMES,
    LOOK,
    lights,
    altar,
    env,
    world,
    resize,
    render,
    setGrow,
    setLoop,
    post,
    grace: graceAt,
    scanFrom,
    axisPoint,
    DET2,
    get scan() {
      return LOOK.scan;
    },
    get texture() {
      return target?.texture;
    },
    get size() {
      return size;
    },
    dispose() {
      post.reset();
      target?.dispose();
      envMaps.world?.dispose();
      envMaps.blade?.dispose();
      for (const k of Object.keys(TEX)) {
        TEX[k]?.dispose?.();
        delete TEX[k];
      }
      const disposeTree = (rootObj) => {
        rootObj?.traverse?.((obj) => {
          obj.geometry?.dispose?.();
          const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
          for (const m of mats) m?.dispose?.();
        });
      };
      disposeTree(scene2);
      disposeTree(wire.scene);
    }
  };
}