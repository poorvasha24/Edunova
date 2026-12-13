import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface GreatswordParams {
  tipY: number;
  guardY: number;
  wLow: number;
  wHigh: number;
  thick: number;
  bevel: number;
  fullerW: number;
  fullerD: number;
  fullerTop: number;
  fullerBot: number;
  guardSpan: number;
  guardH: number;
  guardT: number;
  droop: number;
  gripLen: number;
  gripR: number;
  pommelR: number;
  pommelT: number;
  point: number;
  nicks: number;
  wrap: "cross" | "spiral";
  hilt: "shrine" | "forged";
  seed: number;
  crisp?: boolean;
}

const GS: GreatswordParams = {
  tipY: 0.45,
  guardY: 3.52,
  wLow: 0.25,
  wHigh: 0.31,
  thick: 0.052,
  bevel: 0.05,
  fullerW: 0.036,
  fullerD: 0.014,
  fullerTop: 0.12,
  fullerBot: 0.62,
  guardSpan: 1.24,
  guardH: 0.11,
  guardT: 0.12,
  droop: 0.08,
  gripLen: 0.84,
  gripR: 0.05,
  pommelR: 0.11,
  pommelT: 0.095,
  point: 0,
  nicks: 1,
  wrap: "cross",
  hilt: "shrine",
  seed: 7,
};

const FIL = { x0: -1, x1: 1, y0: -0.34, y1: 0.24 };

const NOISE = `
float gsH(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float gsN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(gsH(i),gsH(i+vec2(1,0)),f.x),mix(gsH(i+vec2(0,1)),gsH(i+vec2(1,1)),f.x),f.y); }
float gsF(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*gsN(p); p=p*2.07+vec2(9.1,3.7); a*=.5; } return s; }
vec3 gsBump(vec3 N, vec3 pos, float h){
  vec3 dpx=dFdx(pos), dpy=dFdy(pos); float dhx=dFdx(h), dhy=dFdy(h);
  vec3 r1=cross(dpy,N), r2=cross(N,dpx); float det=dot(dpx,r1);
  vec3 g=sign(det)*(dhx*r1+dhy*r2);
  return normalize(abs(det)*N-g);
}`;

function rng(s: number) {
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function bladeGeometry(P3: GreatswordParams) {
  const r = rng(P3.seed * 7919);
  const nicks: Array<Array<{ y: number; d: number; w: number }>> = [[], []];
  for (const side of [0, 1]) {
    for (let k = 0; k < 4; k++) {
      nicks[side].push({
        y: P3.tipY + 0.35 + r() * (P3.guardY - P3.tipY - 0.9),
        d: 2e-3 + r() * 7e-3,
        w: 0.03 + r() * 0.05,
      });
    }
  }
  const nick = (side: number, y: number) => {
    let d = 0;
    for (const n of nicks[side]) {
      const t = (y - n.y) / n.w;
      if (Math.abs(t) < 1) d = Math.max(d, n.d * (1 - t * t) * (1 - t * t));
    }
    return (d + 12e-4 * Math.sin(y * 23 + side * 3)) * P3.nicks;
  };
  const SEG = 260;
  const pos: number[] = [];
  const uv: number[] = [];
  const sec: number[] = [];
  const L = P3.guardY - P3.tipY;
  const rows: Array<{ y: number; v: number; S: number[][] }> = [];
  const y0 = P3.tipY - P3.point;
  const LL = P3.guardY - y0;
  const SP = SEG + Math.round((SEG * P3.point) / L);

  for (let i = 0; i <= SP; i++) {
    const y = y0 + (i / SP) * LL;
    const v = Math.max((y - P3.tipY) / L, 0);
    const k = P3.point > 0 ? THREE.MathUtils.clamp((y - y0) / (P3.point * 1.9), 0, 1) : 1;
    const taper = 1 - Math.pow(1 - k, 2.2);
    const w = ((P3.wLow + (P3.wHigh - P3.wLow) * Math.pow(v, 0.8)) / 2) * Math.max(taper, 4e-3);
    const fromTop = 1 - v;
    const fk =
      THREE.MathUtils.smoothstep(fromTop, P3.fullerTop * 0.6, P3.fullerTop) *
      (1 - THREE.MathUtils.smoothstep(fromTop, P3.fullerBot - 0.08, P3.fullerBot));
    const tp = P3.point > 0 ? Math.max(taper, 4e-3) : 1;
    const fd = P3.fullerD * fk * tp;
    const fw = Math.min(P3.fullerW * (0.35 + 0.65 * fk), w * 0.4) * (P3.point > 0 ? Math.min(1, tp * 1.4) : 1);
    const t = (P3.thick / 2) * (0.82 + 0.18 * v) * (0.35 + 0.65 * taper);
    const hl = w - nick(0, y) * tp;
    const hr = w - nick(1, y) * tp;
    const b = Math.min(P3.bevel, w * 0.62);
    const fl = 0.014 * tp;
    const S = [
      [hr, 0, 1],
      [hr - b, t * 0.86, 0.72],
      [fw + fl, t, 0.3],
      [fw, t - fd * 0.55, 0.12],
      [fw * 0.5, t - fd, 0.04],
      [0, t - fd, 0],
      [-fw * 0.5, t - fd, 0.04],
      [-fw, t - fd * 0.55, 0.12],
      [-fw - fl, t, 0.3],
      [-(hl - b), t * 0.86, 0.72],
      [-hl, 0, 1],
      [-(hl - b), -t * 0.86, 0.72],
      [-fw - fl, -t, 0.3],
      [-fw, -(t - fd * 0.55), 0.12],
      [-fw * 0.5, -(t - fd), 0.04],
      [0, -(t - fd), 0],
      [fw * 0.5, -(t - fd), 0.04],
      [fw, -(t - fd * 0.55), 0.12],
      [fw + fl, -t, 0.3],
      [hr - b, -t * 0.86, 0.72],
    ];
    rows.push({ y, v: (y - y0) / LL, S });
  }

  const K = rows[0].S.length;
  const R2 = rows.length;
  const idx: number[] = [];
  for (let k = 0; k < K; k++) {
    const k2 = (k + 1) % K;
    const base = pos.length / 3;
    for (const row of rows) {
      for (const kk of [k, k2]) {
        const p = row.S[kk];
        pos.push(p[0], row.y, p[1]);
        uv.push(kk / K, row.v);
        sec.push(p[2], Math.sign(p[1]) || 0);
      }
    }
    for (let i = 0; i < R2 - 1; i++) {
      const a = base + i * 2;
      const c = a + 2;
      idx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aSec", new THREE.Float32BufferAttribute(sec, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function runeTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 2048;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 64, 2048);
  const r = rng(4231);
  x.strokeStyle = "#fff";
  x.lineCap = "round";
  x.lineJoin = "round";
  for (let y = 60; y < 2000; y += 96 + Math.floor(r() * 60)) {
    x.lineWidth = 3.4;
    x.beginPath();
    const cx = 32;
    const h = 34;
    x.moveTo(cx, y);
    x.lineTo(cx, y + h);
    const k = Math.floor(r() * 7);
    if (k === 0) {
      x.moveTo(cx, y + 6);
      x.lineTo(cx + 12, y);
      x.moveTo(cx, y + 16);
      x.lineTo(cx + 12, y + 10);
    }
    if (k === 1) {
      x.moveTo(cx - 12, y + 4);
      x.lineTo(cx + 12, y + 28);
    }
    if (k === 2) {
      x.moveTo(cx, y + 14);
      x.lineTo(cx + 12, y + 7);
      x.lineTo(cx + 12, y + 23);
      x.lineTo(cx, y + 30);
    }
    if (k === 3) {
      x.moveTo(cx - 12, y);
      x.lineTo(cx, y + 12);
      x.lineTo(cx + 12, y);
    }
    if (k === 4) {
      x.moveTo(cx - 11, y + h);
      x.lineTo(cx, y + 20);
      x.lineTo(cx + 11, y + h);
    }
    if (k === 5) {
      x.moveTo(cx - 12, y + 10);
      x.lineTo(cx, y + 17);
      x.lineTo(cx - 12, y + 24);
    }
    if (k === 6) {
      x.arc(cx, y + 17, 8, 0, Math.PI * 2);
    }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

function bladeMaterial(env: THREE.Texture | null, P3: GreatswordParams, U2: Record<string, THREE.IUniform>) {
  const m = new THREE.MeshStandardMaterial({
    color: 9211797,
    metalness: 1,
    roughness: 0.3,
    envMap: env,
    envMapIntensity: 0.85,
  });
  m.defines = { USE_UV: "" };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U2, {
      tRune: { value: runeTexture() },
      uTip: { value: P3.tipY },
      uGuard: { value: P3.guardY },
    });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aSec; varying vec2 vSec; varying vec3 vWP; varying float vLX;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvSec = aSec; vLX = transformed.x; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vSec; varying vec3 vWP; varying float vLX; uniform sampler2D tRune; uniform float uTip, uGuard, uTime, uGrace;\n" +
          NOISE +
          "\nfloat gsPolish=0., gsStreak=.5, gsRune=0., gsFuller=0.;"
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        { float v=vUv.y, edge=vSec.x;
          gsPolish=smoothstep(.6,.86,edge);
          gsFuller=smoothstep(.17,.06,edge);
          gsStreak=gsN(vec2(vSec.x*3.+vSec.y*7.,vWP.y*1.1))*.55+gsN(vec2(vSec.x*8.+vSec.y*13.,vWP.y*.33))*.45;
          vec3 steel=vec3(.5,.51,.54)*(.93+.1*gsStreak);
          steel=mix(steel,vec3(.20,.23,.30),gsFuller*.7);
          steel+=vec3(.10)*gsPolish;
          vec2 ruv=vec2(.5+vLX/.06,(vWP.y-uTip)/(uGuard-uTip));
          gsRune=texture2D(tRune,ruv).r*gsFuller*smoothstep(.34,.42,v)*(1.-smoothstep(.9,.95,v));
          diffuseColor.rgb=mix(steel,vec3(1.,.74,.36),gsRune); }`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor=mix(mix(.12+.06*gsStreak,.2,gsFuller),.045,gsPolish);
        { vec3 gN=normalize(vNormal); roughnessFactor=max(roughnessFactor,min(length(fwidth(gN))*1.4,.5)); }
        roughnessFactor=mix(roughnessFactor,.22,gsRune);`
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        normal=gsBump(normal,-vViewPosition,-gsRune*.0007);`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        { float breathe=.82+.18*sin(uTime*1.3)+.06*sin(uTime*4.1);
          totalEmissiveRadiance+=vec3(1.,.5,.16)*gsRune*.35*breathe*uGrace*(.35+.65*smoothstep(2.6,1.2,vWP.y));
          totalEmissiveRadiance+=vec3(1.,.62,.3)*.05*uGrace*smoothstep(1.8,.9,vWP.y)*(.4+.6*gsPolish); }`
      );
  };
  m.customProgramCacheKey = () => "gs-blade2";
  return m;
}

function guardShape(P3: GreatswordParams) {
  const s = P3.guardSpan / 2;
  const h = P3.guardH;
  const d = P3.droop;
  if (P3.crisp) {
    const sh2 = new THREE.Shape();
    const armTop = [
      [0.09, h * 1.1],
      [0.17, h * 0.72],
      [0.3, h * 0.48],
      [s * 0.55, h * 0.14 - d * 0.18],
      [s * 0.82, -d * 0.55],
      [s * 0.95, -d * 0.92],
      [s, -d * 1.16],
    ];
    const armBot = [
      [s * 0.95, -d * 1.34],
      [s * 0.8, -d * 0.98 - h * 0.3],
      [s * 0.5, -h * 0.34 - d * 0.18],
      [0.22, -h * 0.5],
      [0.16, -h * 0.85],
    ];
    const side = (sg: number) => {
      const V = (x: number, y: number) => new THREE.Vector2(sg * x, y);
      return { top: armTop.map(([x, y]) => V(x, y)), bot: armBot.map(([x, y]) => V(x, y)) };
    };
    const R2 = side(1);
    const L = side(-1);
    sh2.moveTo(0, h * 1.25);
    sh2.lineTo(0.07, h * 1.2);
    sh2.splineThru([...R2.top, ...R2.bot]);
    sh2.lineTo(0.12, -h * 1.9);
    sh2.lineTo(0.05, -h * 2.2);
    sh2.lineTo(-0.05, -h * 2.2);
    sh2.lineTo(-0.12, -h * 1.9);
    sh2.lineTo(L.bot[4].x, L.bot[4].y);
    sh2.splineThru([...L.bot.slice(0, 4).reverse(), ...L.top.slice().reverse()]);
    sh2.lineTo(-0.07, h * 1.2);
    sh2.lineTo(0, h * 1.25);
    return { shape: sh2 };
  }
  const half = [
    [0, h * 1.25],
    [0.07, h * 1.18],
    [0.12, h * 0.62],
    [0.28, h * 0.5],
    [s * 0.55, h * 0.18 - d * 0.18],
    [s * 0.82, -d * 0.55],
    [s * 0.95, -d * 0.95],
    [s, -d * 1.15],
    [s * 0.97, -d * 1.34],
    [s * 0.9, -d * 1.3],
    [s * 0.86, -d * 1.08],
    [s * 0.74, -d * 0.62 - h * 0.2],
    [s * 0.5, -h * 0.35 - d * 0.18],
    [0.25, -h * 0.55],
    [0.16, -h * 0.72],
    [0.12, -h * 1.9],
    [0.05, -h * 2.2],
    [0, -h * 2.2],
  ];
  const sh = new THREE.Shape();
  const pts = [
    ...half.map(([x, y]) => new THREE.Vector2(x, y)),
    ...half.slice(1, -1).reverse().map(([x, y]) => new THREE.Vector2(-x, y)),
  ];
  sh.moveTo(pts[0].x, pts[0].y);
  sh.splineThru(pts.slice(1).concat([pts[0]]));
  return { shape: sh };
}

function filigreeTexture(P3: GreatswordParams) {
  const LW = P3.crisp ? 2.6 : 1;
  const W = 2048;
  const H = Math.round((W * (FIL.y1 - FIL.y0)) / (FIL.x1 - FIL.x0));
  const scale = W / 4096;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  const X = (x: number) => ((x - FIL.x0) / (FIL.x1 - FIL.x0)) * W;
  const Y = (y: number) => ((FIL.y1 - y) / (FIL.y1 - FIL.y0)) * H;
  const s = P3.guardSpan / 2;
  const d = P3.droop;
  const arm = [
    [0.13, 0.015],
    [0.3, -5e-3],
    [s * 0.54, -d * 0.14],
    [s * 0.76, -d * 0.44],
    [s * 0.9, -d * 0.8],
  ];
  const curve = new THREE.CatmullRomCurve3(arm.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const side of [1, -1]) {
    const pts = curve.getSpacedPoints(160);
    g.lineWidth = 5 * LW * scale;
    g.beginPath();
    pts.forEach((p, i) => {
      const x = X(p.x * side);
      const y = Y(p.y);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.stroke();
    for (let k = 1; k <= 7; k++) {
      const t2 = k / 8.2;
      const p = curve.getPointAt(t2);
      const tan = curve.getTangentAt(t2);
      const up = k % 2 ? 1 : -1;
      const n = new THREE.Vector2(-tan.y, tan.x).multiplyScalar(up);
      const size = 0.05 * (1 - t2 * 0.55);
      g.lineWidth = 3.6 * LW * (1 - t2 * 0.4) * scale;
      g.beginPath();
      for (let j = 0; j <= 60; j++) {
        const a = j / 60;
        const ang = a * Math.PI * 2.2;
        const r = size * (1 - a * 0.82);
        const bx = p.x + n.x * size * 0.9 + tan.x * size * 0.4;
        const by = p.y + n.y * size * 0.9 + tan.y * size * 0.4;
        const q = new THREE.Vector2(Math.cos(ang), Math.sin(ang)).multiplyScalar(r);
        const x = bx - n.x * r * 0.9 * (1 - a) + (tan.x * q.x - n.x * q.y) * a;
        const y = by - n.y * r * 0.9 * (1 - a) + (tan.y * q.x - n.y * q.y) * a;
        if (j) g.lineTo(X(x * side), Y(y));
        else g.moveTo(X(p.x * side), Y(p.y));
      }
      g.stroke();
      const lt = t2 + 0.055;
      if (lt < 0.95) {
        const lp = curve.getPointAt(lt);
        const ln = n.clone().multiplyScalar(-1);
        g.lineWidth = 2.6 * LW * scale;
        g.beginPath();
        g.moveTo(X(lp.x * side), Y(lp.y));
        g.quadraticCurveTo(
          X((lp.x + ln.x * size * 0.5 + tan.x * size * 0.4) * side),
          Y(lp.y + ln.y * size * 0.5 + tan.y * size * 0.4),
          X((lp.x + ln.x * size * 0.7 + tan.x * size) * side),
          Y(lp.y + ln.y * size * 0.7 + tan.y * size)
        );
        g.stroke();
      }
    }
  }
  g.lineWidth = 3 * LW * scale;
  g.beginPath();
  g.arc(X(0), Y(P3.guardH * 0.1), (0.105 / (FIL.x1 - FIL.x0)) * W, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  return t;
}

function guardMaterial(env: THREE.Texture | null, U2: Record<string, THREE.IUniform>, P3: GreatswordParams) {
  const m = new THREE.MeshStandardMaterial({
    color: 2762532,
    metalness: 1,
    roughness: 0.34,
    envMap: env,
    envMapIntensity: 1.3,
  });
  const fil = filigreeTexture(P3);
  m.userData.fil = fil;
  m.userData.FIL = FIL;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U2, {
      tFil: { value: fil },
      uFil: { value: new THREE.Vector4(FIL.x0, FIL.y0, FIL.x1 - FIL.x0, FIL.y1 - FIL.y0) },
    });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vON; varying vec2 vShape;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vON = objectNormal; vShape = uv;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vON; varying vec2 vShape; uniform sampler2D tFil; uniform vec4 uFil; uniform float uTime, uGrace;\n" + NOISE + "\nfloat ggGold=0., ggBev=0.;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        { float face=smoothstep(.75,.95,abs(normalize(vON).z));
          float side=1.-abs(normalize(vON).z);
          ggBev=smoothstep(.1,.4,side)*smoothstep(.98,.72,side);
          vec2 fuv=(vShape-uFil.xy)/uFil.zw;
          ggGold=texture2D(tFil,fuv).r*face;
          vec3 iron=vec3(.045,.043,.041)*(.9+.2*gsF(vWP.xy*4.));
          vec3 worn=vec3(.36,.34,.32);
          diffuseColor.rgb=mix(mix(iron,worn,ggBev*.6),vec3(1.,.74,.38),ggGold); }`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor=mix(mix(.2,.3,ggBev),.13,ggGold);
        { vec3 gN=normalize(vNormal); roughnessFactor=max(roughnessFactor,min(length(fwidth(gN))*1.6,.75)); }`
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        normal=gsBump(normal,-vViewPosition,-ggGold*.0012+gsF(vWP.xy*3.)*.0012);`
      );
  };
  m.customProgramCacheKey = () => "gs-guard2";
  return m;
}

function goldMaterial(env: THREE.Texture | null) {
  return new THREE.MeshStandardMaterial({
    color: 13213786,
    metalness: 1,
    roughness: 0.3,
    envMap: env,
    envMapIntensity: 1.2,
  });
}

function gripGeometry(P3: GreatswordParams) {
  const g = new THREE.CylinderGeometry(1, 1, P3.gripLen, 64, 140, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const v = y / P3.gripLen + 0.5;
    const s1 = Math.abs(Math.sin(a * 2 + v * 34));
    const s2 = Math.abs(Math.sin(a * 2 - v * 34));
    const sp = 0.5 + 0.5 * Math.cos(a + v * Math.PI * 2 * 11);
    const wrap =
      P3.wrap === "spiral"
        ? 0.09 * Math.pow(sp, 0.35) - 0.03 * Math.pow(1 - sp, 12)
        : Math.pow(Math.max(s1, s2), 6) * 0.1 + 0.04 * Math.pow(Math.min(s1, s2), 2);
    const swell = 1 + 0.12 * Math.sin(v * Math.PI);
    const r = P3.gripR * swell * (1 + wrap);
    p.setXYZ(i, x * r, y, z * r);
  }
  g.computeVertexNormals();
  return g;
}

function leatherMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 3810840, roughness: 0.42, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;\n" + NOISE)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        { float g=gsF(vWP.xy*vec2(90.,40.)+vWP.z*60.); diffuseColor.rgb*=.65+.6*g; }`
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        normal=gsBump(normal,-vViewPosition,gsN(vWP.xy*420.+vWP.z*300.)*.0006);`
      );
  };
  m.customProgramCacheKey = () => "gs-leather";
  return m;
}

function pommelGeometry(P3: GreatswordParams) {
  const R2 = P3.pommelR;
  const T = P3.pommelT / 2;
  const prof = [
    [1e-3, -T * 1.1],
    [R2 * 0.32, -T * 1.05],
    [R2 * 0.4, -T * 0.7],
    [R2 * 0.72, -T * 0.72],
    [R2 * 0.86, -T * 1],
    [R2 * 0.98, -T * 0.8],
    [R2, 0],
    [R2 * 0.98, T * 0.8],
    [R2 * 0.86, T * 1],
    [R2 * 0.72, T * 0.72],
    [R2 * 0.4, T * 0.7],
    [R2 * 0.32, T * 1.05],
    [1e-3, T * 1.1],
  ];
  const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 72);
  g.rotateX(Math.PI / 2);
  return g;
}

export function buildGreatsword(env: THREE.Texture | null, place: { x: number; z: number }, opts: Partial<GreatswordParams> = {}) {
  const P3: GreatswordParams = { ...GS, ...opts };
  const U2 = { uTime: { value: 0 }, uGrace: { value: 1 } };
  const G = new THREE.Group();
  const blade = new THREE.Mesh(bladeGeometry(P3), bladeMaterial(env, P3, U2));
  G.add(blade);

  const gm = guardMaterial(env, U2, P3);
  const { shape } = guardShape(P3);
  let gg: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: P3.guardT,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 8,
    curveSegments: 64,
    steps: 1,
  });
  gg.translate(0, 0, -P3.guardT / 2);
  gg = toCreasedNormals(gg, Math.PI / 20);
  const guard = new THREE.Mesh(gg, gm);
  guard.position.y = P3.guardY + P3.guardH * 0.55;
  guard.castShadow = guard.receiveShadow = true;
  guard.userData.isGuard = true;
  G.add(guard);

  const gold = goldMaterial(env);
  for (const zs of [1, -1]) {
    for (const xs of [1, -1]) {
      const c = new THREE.CatmullRomCurve3(
        [
          [0.1, 0.02],
          [0.3, 0],
          [P3.guardSpan * 0.27, -P3.droop * 0.12],
          [P3.guardSpan * 0.38, -P3.droop * 0.42],
          [P3.guardSpan * 0.455, -P3.droop * 0.8],
        ].map(([x, y]) => new THREE.Vector3(x * xs, y, zs * (P3.guardT / 2 + (P3.crisp ? 0.03 : 0.019))))
      );
      const w = new THREE.Mesh(new THREE.TubeGeometry(c, 48, P3.crisp ? 0.011 : 65e-4, 8, false), gold);
      w.position.y = guard.position.y;
      G.add(w);
    }
  }

  const gem = new THREE.MeshPhysicalMaterial({
    color: 5901827,
    emissive: new THREE.Color(1, 0.34, 0.07),
    emissiveIntensity: 1.6,
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMap: env,
    envMapIntensity: 2,
    flatShading: true,
  });

  const ray = (len: number, w: number) => {
    const sh = new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0, len)]);
    return new THREE.ExtrudeGeometry(sh, {
      depth: 6e-3,
      bevelEnabled: true,
      bevelThickness: 3e-3,
      bevelSize: 2e-3,
      bevelSegments: 2,
      curveSegments: 1,
    });
  };
  const rayL = ray(0.05, 9e-3);
  const rayS = ray(0.032, 7e-3);

  for (const zs of [1, -1]) {
    const cy = guard.position.y + P3.guardH * 0.1;
    const cz = zs * (P3.guardT / 2 + 0.02);
    const disc = new THREE.Mesh(new THREE.SphereGeometry(0.06, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.32), gold);
    disc.rotation.x = (zs * Math.PI) / 2;
    disc.position.set(0, cy, cz - zs * 0.05);
    disc.scale.set(1, 0.55, 1);
    G.add(disc);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 6e-3, 12, 64), gold);
    rim.position.set(0, cy, cz);
    G.add(rim);

    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const r = new THREE.Mesh(k % 2 ? rayS : rayL, gold);
      r.position.set(Math.sin(a) * 0.066, cy + Math.cos(a) * 0.066, cz - zs * 4e-3);
      r.rotation.z = -a;
      if (zs < 0) r.rotation.y = Math.PI;
      G.add(r);
    }

    const g2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, P3.crisp ? 4 : 1), gem);
    g2.scale.set(1, 1, 0.55);
    g2.position.set(0, cy, cz + zs * 0.012);
    G.add(g2);
  }

  const gripY0 = guard.position.y + P3.guardH * 1.25;
  const grip = new THREE.Mesh(gripGeometry(P3), leatherMaterial());
  grip.position.y = gripY0 + P3.gripLen / 2;
  grip.castShadow = true;
  G.add(grip);

  const steel = new THREE.MeshStandardMaterial({
    color: 7170920,
    metalness: 1,
    roughness: 0.2,
    envMap: env,
    envMapIntensity: 1.1,
  });
  for (const [y, r] of [
    [gripY0 + 0.012, P3.gripR * 1.35],
    [gripY0 + P3.gripLen - 0.01, P3.gripR * 1.3],
  ] as Array<[number, number]>) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, 0.045, 48), steel);
    f.position.y = y;
    G.add(f);
    const t = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 6e-3, 8, 48), gold);
    t.rotation.x = Math.PI / 2;
    t.position.y = y + 0.022;
    G.add(t);
  }

  const pommel = new THREE.Mesh(pommelGeometry(P3), gm);
  pommel.position.y = gripY0 + P3.gripLen + P3.pommelR * 0.92;
  pommel.castShadow = true;
  G.add(pommel);

  for (const zs of [1, -1]) {
    const setting = new THREE.Mesh(new THREE.TorusGeometry(P3.pommelR * 0.3, 6e-3, 12, 48), gold);
    setting.position.set(0, pommel.position.y, zs * P3.pommelT * 0.5);
    G.add(setting);
    if (P3.crisp) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(P3.pommelR * 0.84, P3.pommelR * 0.09, 12, 64), gold);
      rim.position.set(0, pommel.position.y, zs * P3.pommelT * 0.5);
      G.add(rim);
    }
    const pg = new THREE.Mesh(new THREE.IcosahedronGeometry(P3.pommelR * 0.27, P3.crisp ? 4 : 1), gem);
    pg.scale.set(1, 1, 0.5);
    pg.position.set(0, pommel.position.y, zs * P3.pommelT * 0.5);
    pg.userData.pommelGem = true;
    G.add(pg);
  }

  G.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  blade.receiveShadow = false;
  G.position.set(place.x, 0, place.z);
  G.userData = {
    U: U2,
    P: P3,
    top: pommel.position.y + P3.pommelR,
    guardY: guard.position.y,
    bottom: P3.tipY - P3.point,
  };
  G.userData.update = (t: number, grace = 1) => {
    U2.uTime.value = t;
    U2.uGrace.value = grace;
  };
  return G;
}
