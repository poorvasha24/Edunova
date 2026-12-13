import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import "../threeui.css";
import { buildGreatsword } from "./greatsword";
import { createShrine, type ShrineInstance } from "./shrineEngine";
import { createChosenOneTypeTexture, ensureCinzelFont } from "./typeTexture";

export const DARK_SOULS_HOLO_CARD_VARIANTS = ["ashen-one", "cindermane"] as const;
export type DarkSoulsHoloCardVariant = (typeof DARK_SOULS_HOLO_CARD_VARIANTS)[number];

export type DarkSoulsHoloCardProps = {
  className?: string;
  style?: CSSProperties;
  variant?: DarkSoulsHoloCardVariant;
  onRegisterClick?: () => void;
  registerLabel?: string;
  showOverlayUI?: boolean;
};

const ASHEN_ONE_CARD_ASSETS: Record<string, string> = {
  "background.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/724ce4d45be90f45af440db3dc39cf0abb4b0247875bf9566577cc41370a8968.webp",
  "subject.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/1f051979fb92bd6fcbdfb19956750bca7cfa7ea236cf30934d8ec457e7aa37a2.webp",
  "lineart.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/5eb83db68ab955333012c4631ba5f6807f967ad80d5d7bb61f6c1d9dd652462c.webp",
  "frame.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/dc6d44ac11a162797f748a9fc3243045dc75de377b008f6a055d270a5c039e4e.webp",
  "back_clean.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/65f74b37b9bfeffecd995db8a869a381ae1f3e351a05554bd780e0a312c6f0e7.webp",
  "rose.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/b000ca36fb1ace7f7f41c8b1599550f3c4dd1a92dbbdfc9b566b2c75dee7bb8b.webp",
  "frame_aux.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/67202bbacf5729dda3c1fd8c5d071e8ad0f69165456c732c97df845e2038bebf.webp",
  "back_clean_aux.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/8e3769631a7747fb0f92c9643992204dcdb900cd426bc5a6c44d3ea062a9ee5b.webp",
  "rose_aux.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/cf7afa32dbc85610e4e2085293c4cd6d46c0dc794cb5096c67578adbc08b5cb5.webp",
  "fx.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/4b8131a7577cfbd1391338e6fbe537ee8ebea211bf4a3009d3034d1b22cea4d8.webp",
  "rays.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/e46b4fcf0d5675e7d46703872e3e5802e2e71e4ea3788bf9a515606a48971f87.webp",
  "lineart_df.webp":
    "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/b39c6871873c0c2f692c15767c2984788fc202382db2e8dd02d7d4225515b8aa.webp",
};

const CARD_W = 6.3;
const CARD_H = 9.45;
const CAM_D = 32;
const FILL = 0.78;
const STAGE = { fill: 0.62, shift: 0.04 };
const SIDE = { fill: 0.68, minFill: 0.48, margin: 0.05, gap: 0.03, reachL: 0.16, reachR: 0.21, minAspect: 1.05 };
const OCC = 5;
const WIN = { u0: 0.152, u1: 0.848, v0: 0.168, v1: 0.777 };
const BG = { C: [0.5, 0.47] as [number, number], K: 1.15, O: [0.5, 0.5125] as [number, number] };
const FIRE_BG: [number, number] = [0.309, 0.818];
const KILN_BG: [number, number] = [0.759, 0.658];
const SUB = { s: 0.663, ay: 0.1204, zHelm: 0.17, zFeet: -0.26, helmV: 0.022, feetV: 0.977, ax: 0 };
SUB.ax = 0.5 - SUB.s / 2;

const Z = {
  bgNear: -0.42,
  bgFar: -1.42,
  fogFar: -1,
  fogNear: -0.3,
  rim: -0.05,
  laminate: 3e-3,
  shadow: 6e-3,
  type: 0.012,
  mask: 1e-3,
};

const CARD = { t: 0.16, rim: 0.045, corner: 0.26 };
const SWORD_H = 4.2;
const SWORD_Y = 0.02;
const SWORD_Z = 0.22;
const ROSE = { x: (0.5 - 0.499) * CARD_W, y: (0.5 - 0.5) * CARD_H };
const PULSE = { v: 2.2, t1: 1.9, K2: 10, e2: 2.2, len: 4.4 };
const PING = { v: 2.4, t1: 1e3, K2: 1, e2: 1, len: 2.6 };

const bgToCard = ([u, v]: [number, number]): [number, number] => [
  (u - BG.O[0]) / BG.K + BG.C[0],
  (v - BG.O[1]) / BG.K + BG.C[1],
];
const cardToLocal = ([u, v]: [number, number]): [number, number] => [
  (u - 0.5) * CARD_W,
  (0.5 - v) * CARD_H,
];
const comp = (z: number) => (CAM_D - z) / CAM_D;
const FIRE_CARD = bgToCard(FIRE_BG);

const COMMON = /* glsl */ `
uniform float uTime, uFire, uGlare, uFoil, uHover;
uniform vec3 uLightDir;
uniform mat3 uRootRot;
float hash12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec2 hash22(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec2 mod289(vec2 x){return x-floor(x*(1./289.))*289.;}
vec3 permute(vec3 x){return mod289(((x*34.)+1.)*x);}
float snoise(vec2 v){
  const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);
  vec2 i=floor(v+dot(v,C.yy)); vec2 x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);
  vec4 x12=x0.xyxy+C.xxzz; x12.xy-=i1;
  i=mod289(i);
  vec3 p=permute(permute(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);
  m=m*m; m=m*m;
  vec3 x=2.*fract(p*C.www)-1.; vec3 h=abs(x)-.5; vec3 ox=floor(x+.5); vec3 a0=x-ox;
  m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
  vec3 g; g.x=a0.x*x0.x+h.x*x0.y; g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.*dot(m,g);
}
float sfbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*snoise(p);p=p*2.02+vec2(13.1,7.7);a*=.5;}return s;}
vec2 warp(vec2 p,float t){return p+.6*vec2(sfbm(p*.9+vec2(0.,t)),sfbm(p*.9+vec2(5.2,1.3-t)));}
float flameField(vec2 uv,float t,float seed){
  float y=uv.y;
  float n=sfbm(vec2(uv.x*1.5+seed,y*.95-t*1.5));
  float n2=sfbm(vec2(uv.x*3.6-seed*1.3,y*2.1-t*2.8));
  float n3=sfbm(vec2(uv.x*8.5+seed*2.1,y*4.6-t*4.6));
  float x=uv.x-n*.2*(.2+y)-n2*.06*y;
  float w=.98*pow(max(1.-y,0.),.62)+.08;
  float T=1.-pow(abs(x)/w,1.35)-y*.74;
  T+=n2*.32*(.25+y)+n3*.11*(.4+y);
  float y0=-.03+.2*uv.x*uv.x;
  T*=smoothstep(y0-.08,y0+.12,y+n3*.06);
  return max(T,0.)*1.2;
}
float flameMulti(vec2 uv,float t){
  float f=flameField(uv,t,0.);
  f=max(f,flameField(vec2((uv.x-.38)/.72,uv.y/.78),t*1.07,3.7)*.92);
  f=max(f,flameField(vec2((uv.x+.42)/.68,uv.y/.7),t*.93,7.3)*.88);
  f=max(f,flameField(vec2((uv.x-.08)/.45,(uv.y-.05)/1.08),t*1.21,11.9)*.8);
  return f;
}
vec3 flameColor(float T){
  vec3 c=vec3(.32,.015,0.)*smoothstep(0.,.18,T);
  c=mix(c,vec3(.95,.2,.015),smoothstep(.1,.42,T));
  c=mix(c,vec3(1.,.52,.07),smoothstep(.38,.68,T));
  c=mix(c,vec3(1.,.8,.32),smoothstep(.64,.9,T));
  c=mix(c,vec3(1.,.95,.8),smoothstep(.9,1.18,T));
  return c;
}
vec3 hue(float t){return clamp(abs(fract(t+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.);}
vec3 holo(float t){return mix(hue(t),vec3(.82,.95,1.),.28);}
vec3 axisT(){return normalize(uRootRot*vec3(1.,0.,0.));}
vec3 axisB(){return normalize(uRootRot*vec3(0.,-1.,0.));}
vec3 axisN(){return normalize(uRootRot*vec3(0.,0.,1.));}
// Cool cosmic studio aligned with Edunova cyan/silver-white accents while keeping warm fire contrast
vec3 studio(vec3 R){
  vec3 c=mix(vec3(.009,.015,.026),vec3(.062,.118,.195),smoothstep(-.4,.7,R.y));
  c+=vec3(1.,.46,.16)*.22*uFire*pow(max(dot(R,normalize(vec3(-.45,-.65,.6))),0.),4.);
  c+=vec3(.49,.83,.99)*.44*pow(max(dot(R,normalize(vec3(.82,.40,.42))),0.),5.);
  c+=vec3(.75,.94,1.)*.22*pow(max(dot(R,normalize(vec3(-.75,.55,.35))),0.),6.);
  float l=max(dot(R,uLightDir),0.);
  c+=vec3(.92,.97,1.)*(2.4*pow(l,48.)+.18*pow(l,8.))*uGlare;
  return c;
}
float sweepX(vec2 cardUv,vec3 V){
  vec2 v2=vec2(dot(V,axisT()),dot(V,axisB()));
  vec2 l2=vec2(dot(uLightDir,axisT()),dot(uLightDir,axisB()));
  return dot(cardUv-.5,vec2(.85,-.53))-(v2.x*1.35-v2.y*.9+l2.x*.45);
}
float sweepBand(float x,float w){ return exp(-x*x/(w*w)); }
vec3 glitter(vec2 p,vec3 N,vec3 V,vec3 T,vec3 B,float density,float power){
  vec2 id=floor(p),f=fract(p);
  float on=step(1.-density,hash12(id+7.7));
  float d=length(f-(.25+.5*hash22(id)));
  float flake=smoothstep(.32,.0,d);
  vec2 tilt=(hash22(id+3.3)-.5)*.9;
  vec3 fn=normalize(N+T*tilt.x+B*tilt.y);
  float s=pow(max(dot(fn,normalize(uLightDir+V)),0.),power);
  return holo(hash12(id+1.9))*mix(.5,1.,hash12(id))*s*flake*on;
}
`;

const SCAN = /* glsl */ `
uniform vec4 uScanC;
uniform vec4 uScanQ;
uniform vec3 uCardO;
vec3 scanP(vec3 wp){ vec3 N=normalize(uRootRot*vec3(0.,0.,1.)); return wp-N*dot(wp-uCardO,N); }
float iso(float v,float k){ float w=fwidth(v); return (1.-clamp(abs(v-k)/max(w,1e-6),0.,1.))*(1.-smoothstep(.12,.3,w))*step(1e-5,w); }
float hairC(float x){ float w=fwidth(x); float f=abs(fract(x+.5)-.5); return (1.-clamp(f/max(w,1e-6),0.,1.))*(1.-smoothstep(.09,.2,w))*step(1e-5,w); }
vec3 fireC(float k){ return mix(mix(vec3(.08,.28,.45),vec3(.22,.74,.97),smoothstep(0.,.45,k)),vec3(.88,.98,1.),smoothstep(.55,1.,k)); }
float scanAge(vec3 wp){
  float D=length(scanP(wp)-uScanC.xyz);
  D+=(vnoise(wp.xy*1.6+vec2(0.,-uTime*.8))-.5)*.12+(vnoise(wp.xy*6.+uTime*1.3)-.5)*.03;
  return uScanQ.y-pow(max(D,0.)/uScanC.w,1./uScanQ.x);
}
float scanLit(vec3 wp){ return uScanQ.w<.5 ? 1. : mix(1.,smoothstep(.1,.95,scanAge(wp)),uScanQ.z); }
vec3 scanCard(vec3 c,vec3 wp,float wire){
  if(uScanQ.w<.5) return c;
  float age=scanAge(wp);
  float D=length(scanP(wp)-uScanC.xyz), R=uScanC.w*pow(max(uScanQ.y,0.),uScanQ.x);
  D+=(vnoise(wp.xy*1.6+vec2(0.,-uTime*.8))-.5)*.12;
  float dd=D-R;
  vec3 o=c*mix(1.,smoothstep(.1,.95,age),uScanQ.z);
  float px=max(fwidth(dd),1e-5), q=dd/px, near=step(abs(dd),.12);
  o+=(fireC(1.)*exp(-q*q*1.6)*1.1+fireC(.62)*exp(-q*q*.35)*.5)*near+fireC(.32)*exp(-max(-dd,0.)*4.)*step(dd,0.)*.12;
  o+=fireC(.72)*exp(-max(-dd,0.)*14.)*step(dd,0.)*.22;
  float wv=step(0.,age)*exp(-age*1.8);
  o+=fireC(clamp(1.-pow(max(age,0.),.6)*1.15,0.,1.))*wire*wv*1.1;
  vec2 cq=wp.xy*9.+vec2(0.,-uTime*1.2); vec2 id=floor(cq); float h1=hash12(id+3.);
  float sp=step(.975,h1)*smoothstep(.3,.05,length(fract(cq)-.5-(hash22(id)-.5)*.4));
  o+=fireC(.5+.25*h1)*sp*step(0.,age)*exp(-age*2.5)*(.55+.45*sin(uTime*23.+h1*60.))*1.6;
  return o;
}
`;

const VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vWPos;
void main(){
  #ifdef GLB_UV
  vUv=uv;
  #else
  vUv=vec2(uv.x,1.-uv.y);
  #endif
  vec4 w=modelMatrix*vec4(position,1.);
  vWPos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const MASK_FRAG = /* glsl */ `
uniform sampler2D tFrame; varying vec2 vUv;
void main(){ if(texture2D(tFrame,vUv).a>.5) discard; gl_FragColor=vec4(0.); }`;

const BG_VERT = /* glsl */ `
uniform sampler2D tFx; uniform float uZNear, uZFar, uCamD;
uniform vec4 uBgMap;
varying vec2 vUv; varying vec3 vWPos; varying float vDepth;
void main(){
  vUv=uBgMap.xy+vec2(uv.x,1.-uv.y)*uBgMap.zw;
  float d=texture2D(tFx,vUv).a;
  vDepth=d;
  vec3 p=position;
  p.z=mix(uZNear,uZFar,d);
  p.xy*=(uCamD-p.z)/uCamD;
  vec4 w=modelMatrix*vec4(p,1.);
  vWPos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const BG_FRAG = /* glsl */ `
uniform sampler2D tBg, tFx, tSubject; uniform vec2 uFireBg, uKilnBg, uBgC, uBgO;
uniform float uBgK, uGround; uniform vec3 uSubRect;
varying vec2 vUv; varying float vDepth; varying vec3 vWPos;
float knightAt(vec2 cardUv,float spread){
  vec2 su=(cardUv-uSubRect.xy)/uSubRect.z;
  if(su.x<0.||su.x>1.||su.y<0.||su.y>1.) return 0.;
  float a=0.;
  for(int i=-2;i<=2;i++) a+=texture2D(tSubject,su+vec2(float(i)*spread,0.)).a;
  return a/5.;
}
void main(){
  vec2 uv=vUv;
  float up=uFireBg.y-uv.y, dx=uv.x-uFireBg.x;
  float haze=exp(-dx*dx*160.)*smoothstep(0.,.05,up)*smoothstep(.34,.08,up);
  vec2 kd=(uv-uKilnBg)*vec2(1.,1.397);
  haze+=exp(-dot(kd,kd)*300.)*.35;
  vec2 hq=uv*vec2(34.,22.)+vec2(0.,uTime*2.1);
  uv+=vec2(snoise(hq),snoise(hq+vec2(7.1,3.7)))*.0042*haze*(.6+.6*uFire);
  vec3 col=texture2D(tBg,uv).rgb;
  vec4 fx=texture2D(tFx,uv);
  vec3 fireCol=vec3(1.,.36,.07);
  vec2 df=(vUv-uFireBg)*vec2(1.,1.397);
  float fl=exp(-dot(df,df)*38.);
  col+=col*fireCol*fl*.9*uFire;
  col+=col*fireCol*fx.r*(.25+.35*uFire);
  col*=1.-fx.r*.35;
  vec2 dk=(vUv-uKilnBg)*vec2(1.,1.397);
  float kiln=.5+.5*sin(uTime*.9)+.2*vnoise(vec2(uTime*.7,3.));
  col+=vec3(.35,.80,1.)*exp(-dot(dk,dk)*260.)*(.25+.3*kiln);
  col*=mix(1.,.82,vDepth);
  // Subtle cool cosmic rim tone in deep ruins
  col+=vec3(.04,.11,.19)*smoothstep(.2,.95,vDepth)*.45;

  vec2 cuv=(vUv-uBgO)/uBgK+uBgC;
  float shy=.27, shx=.62*(.93+.12*uFire);
  float dh=(uGround-cuv.y)/shy;
  vec2 k=vec2(cuv.x-shx*dh*1.5,uGround-dh);
  float sh=dh>0. ? knightAt(k,.004+dh*.030)*exp(-dh*2.4) : 0.;
  float onFloor=1.-smoothstep(.30,.62,vDepth);
  col*=1.-sh*.66*(.72+.28*uFire)*onFloor;
  vec2 c1=(cuv-vec2(0.2764,0.5126))/vec2(0.0972,.007), c2=(cuv-vec2(0.4678,0.5126))/vec2(0.0698,.007), c3=(cuv-vec2(0.7331,0.5126))/vec2(0.0713,.007);
  col*=1.-clamp(exp(-dot(c1,c1))+exp(-dot(c2,c2))*.6+exp(-dot(c3,c3)),0.,1.)*.62;
  col=scanCard(col,vWPos,hairC(vDepth*22.+.37)*.9);
  gl_FragColor=vec4(col,1.);
}`;

const FOGF_FRAG = /* glsl */ `
varying vec2 vUv;
void main(){
  vec2 p=vUv*vec2(1.6,2.4);
  float t=uTime;
  vec2 q=warp(p+vec2(t*.028,-t*.009),t*.045);
  float f=sfbm(q)*.5+.5;
  float wisp=1.-abs(sfbm(q*1.8+vec2(3.3,t*.02)));
  gl_FragColor=vec4(mix(f,wisp,.38),0.,0.,1.);
}`;

const FOG_FRAG = /* glsl */ `
uniform float uNear; uniform vec2 uFireCard; uniform sampler2D tFogF;
varying vec2 vUv; varying vec3 vWPos;
void main(){
  float band=uNear>.5 ? smoothstep(.52,.80,vUv.y)*smoothstep(1.02,.84,vUv.y)
                      : smoothstep(.05,.35,vUv.y)*smoothstep(.95,.55,vUv.y);
  if(band<=0.) discard;
  float f=texture2D(tFogF,vUv).r;
  float a=smoothstep(.42,.85,f)*band*(uNear>.5?.52:.28);
  vec2 d=(vUv-uFireCard)*vec2(1.,1.397);
  vec3 col=mix(vec3(.18,.30,.40),vec3(.95,.45,.16),exp(-dot(d,d)*22.)*uFire);
  gl_FragColor=vec4(col,a*scanLit(vWPos));
}`;

const RIM_FRAG = /* glsl */ `
uniform sampler2D tAux; varying vec2 vUv; varying vec3 vWPos;
void main(){
  vec2 l2=vec2(dot(uLightDir,axisT()),dot(uLightDir,axisB()));
  float s=texture2D(tAux,vUv+l2*.02).a;
  gl_FragColor=vec4(0.,0.,0.,pow(s,1.4)*.80*scanLit(vWPos));
}`;

const FLAME_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vWPos;
void main(){
  vec2 p=vec2(vUv.x-.5,1.-vUv.y);
  float t=uTime;
  float T=flameMulti(vec2(p.x/.17,(p.y-.03)/.78),t)*(.8+.2*uFire);
  vec3 c=flameColor(T)*smoothstep(.03,.5,T)*(.8+.5*uFire);
  vec2 g=(p-vec2(0.,.1))*vec2(2.6,4.2);
  vec3 glow=vec3(1.,.3,.05)*exp(-dot(g,g))*.16*uFire;
  gl_FragColor=vec4((c+glow)*scanLit(vWPos),1.);
}`;

const SMOKE_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vWPos;
void main(){
  vec2 p=vec2(vUv.x-.5,1.-vUv.y);
  float t=uTime;
  float lean=p.y*.12+sfbm(vec2(p.y*1.3-t*.12,3.1))*.10*p.y;
  vec2 q=warp(vec2((p.x-lean)*3.,p.y*2.1-t*.30),t*.10);
  float d=sfbm(q)*.5+.5;
  float w=.08+p.y*.36;
  float plume=smoothstep(w,w*.15,abs(p.x-lean));
  float a=smoothstep(.42,.86,d)*plume*smoothstep(0.,.12,p.y)*smoothstep(1.,.45,p.y);
  vec3 col=mix(vec3(.55,.22,.07)*(.45+.6*uFire),vec3(.14,.20,.26),smoothstep(.0,.32,p.y));
  gl_FragColor=vec4(col,a*.38*scanLit(vWPos));
}`;

const CINDER_VERT = /* glsl */ `
attribute vec4 aSeed, aSeed2;
uniform float uMode, uPx, uCamD, uLifeA, uLifeB, uSize, uStreak;
uniform vec2 uRes;
uniform vec3 uOrigin;
varying vec2 vC; varying float vFade, vHeat, vBokeh, vAsh; varying vec3 vWPos;
vec3 firePath(float age,float kick){
  float ang=aSeed.x*6.2832;
  float sp=mix(.55,1.5,aSeed.z)*kick;
  vec3 dir=normalize(vec3(cos(ang)*.6,1.15+aSeed.w*.5,sin(ang)*.3));
  float thrown=(1.-exp(-age*2.6))/2.6*sp;
  vec3 p=uOrigin+vec3((aSeed2.x-.5)*.34,0.,(aSeed2.y-.5)*.14)+dir*thrown;
  p.y+=age*age*mix(.30,.75,aSeed2.z);
  p.x+=sin(age*3.7+aSeed.y*20.)*.11*age+sin(age*9.3+aSeed.y*7.)*.035*age;
  p.z+=cos(age*2.7+aSeed.y*13.)*.05*age;
  return p;
}
vec3 sandPath(float tt,float period){
  float ph=fract(tt/period+aSeed2.w);
  float r=mix(.45,2.95,aSeed.x)*(1.-.5*ph);
  float ang=aSeed.y*6.2832+tt*.1+ph*period*.5/(.3+r*.6);
  return uOrigin+vec3(cos(ang)*r, sin(ang)*r*.96-ph*.7, -(.02+aSeed.w*.13));
}
vec3 roomPath(float tt,float period){
  float ph=fract(tt/period+aSeed2.w);
  float y=uMode>1.5 ? mix(10.,-10.,ph) : mix(-10.,10.,ph);
  vec3 p=vec3((aSeed.x-.5)*16.,y,(aSeed.z-.5)*14.-1.2);
  p.x+=sin(tt*.35+aSeed.y*30.)*.8+sin(ph*12.+aSeed.x*9.)*.3;
  p.z+=cos(tt*.28+aSeed.y*17.)*.5;
  return p;
}
void main(){
  vFade=0.; vHeat=0.; vBokeh=0.; vAsh=0.; vC=position.xy*2.;
  bool sand=uMode>3.5;
  bool room=(uMode>.5&&uMode<2.5)||sand;
  float life=mix(uLifeA,uLifeB,aSeed2.z);
  float period=room ? life : life*1.35;
  float age=mod(uTime+aSeed2.w*period*3.17,period);
  if(!room&&age>life){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float phase=room ? fract(uTime/period+aSeed2.w) : age/life;
  float kick=uMode>2.5 ? 2.6 : 1.;
  vec3 p0,p1;
  if(sand){ p0=sandPath(uTime,period); p1=sandPath(uTime-.035,period); }
  else if(room){ p0=roomPath(uTime,period); p1=phase<.004 ? p0 : roomPath(uTime-.035,period); }
  else { p0=firePath(age,kick); p1=firePath(max(age-.035,0.),kick); }
  vec4 c0=projectionMatrix*modelViewMatrix*vec4(p0,1.);
  vec4 c1=projectionMatrix*modelViewMatrix*vec4(p1,1.);
  vec2 v=(c0.xy/c0.w-c1.xy/c1.w)*.5*uRes;
  float dist=c0.w;
  float blur=room&&!sand ? clamp(abs(dist-uCamD)/9.,0.,1.6) : 0.;
  vec2 tng=length(v)>.01 ? normalize(v) : vec2(0.,1.);
  bool ash=uMode>1.5&&uMode<2.5;
  if(ash) tng=vec2(cos(aSeed.y*6.28+uTime*1.7),sin(aSeed.y*6.28+uTime*1.7));
  vec2 nrm=vec2(-tng.y,tng.x);
  float w=uSize*uPx*mix(.6,1.25,aSeed.w)*(uCamD/dist)*(room ? 1. : mix(1.,.45,phase));
  w+=min(blur*blur,1.)*16.*uPx;
  float len=w+min(42.*uPx,length(v)*uStreak)*(1.-min(blur,1.));
  gl_Position=c0;
  gl_Position.xy+=(tng*position.x*len+nrm*position.y*w)/(.5*uRes)*c0.w;
  vWPos=(modelMatrix*vec4(p0,1.)).xyz;
  vBokeh=clamp(blur,0.,1.);
  vAsh=sand ? 2. : ash ? 1. : 0.;
  vHeat=room ? mix(.30,.80,aSeed.y) : 1.-phase;
  float env=room ? smoothstep(0.,.08,phase)*smoothstep(1.,.85,phase) : smoothstep(0.,.05,phase)*pow(1.-phase,1.4);
  vFade=env*(.45+.9*fract(aSeed.y*31.7))/(1.+blur*blur*7.);
  if(ash) vFade*=.25+.75*abs(sin(uTime*2.3+aSeed.x*20.));
  else if(sand) vFade*=(.35+.65*pow(abs(sin(uTime*1.7+aSeed.x*40.)),3.))*smoothstep(.36,.62,length(p0.xy-uOrigin.xy));
  else if(!room) vFade*=.8+.2*sin(uTime*23.+aSeed.x*60.);
}`;

const CINDER_FRAG = /* glsl */ `
uniform float uGain; uniform float uHideRoom;
varying vec2 vC; varying float vFade, vHeat, vBokeh, vAsh; varying vec3 vWPos;
void main(){
  float edge=1.-smoothstep(.16,1.,abs(vC.y));
  float tip=1.-smoothstep(.25,1.,abs(vC.x));
  float r=length(vC);
  float disc=smoothstep(1.,.80,r)*.55+smoothstep(1.,0.,r)*.35;
  float cov=mix(edge*edge*tip,disc,vBokeh);
  // Warm fire cinders inside the card, cool cyan/silver-white motes in open space
  vec3 warm=mix(vec3(.42,.036,.003),vec3(1.,.27,.025),smoothstep(0.,.75,vHeat));
  warm=mix(warm,vec3(1.,.84,.51),pow(vHeat,5.));
  vec3 cool=mix(vec3(.22,.64,.92),vec3(.88,.97,1.),smoothstep(.2,.85,vHeat));
  vec3 col=mix(cool,warm,uHideRoom);
  col=mix(col,vec3(.55,.82,.96),clamp(vAsh,0.,1.));
  if(vAsh>1.5) col=mix(vec3(.65,.88,1.),vec3(1.,.86,.6),vHeat)*1.25;
  gl_FragColor=vec4(col*cov*vFade*uGain*mix(1.,scanLit(vWPos),uHideRoom),1.);
}`;

const RAYS_FRAG = /* glsl */ `
uniform sampler2D tRays, tFrame; uniform vec2 uLight;
varying vec2 vUv; varying vec3 vWPos;
void main(){
  float win=1.-texture2D(tFrame,vUv).a;
  if(win<.01) discard;
  vec3 V=normalize(cameraPosition-vWPos);
  vec2 v2=vec2(dot(V,axisT()),dot(V,axisB()));
  vec2 L=uLight-v2*vec2(.32,.26);
  vec2 d=L-vUv;
  const int N=44;
  vec2 st=d/float(N);
  vec2 p=vUv+st*hash12(gl_FragCoord.xy+fract(uTime)*37.);
  float acc=0., w=1.;
  for(int i=0;i<N;i++){ acc+=texture2D(tRays,p).r*w; w*=.965; p+=st; }
  acc/=float(N)*.45;
  vec2 q=(vUv-L)*vec2(1.,1.397);
  float ang=atan(q.y,q.x), rad=length(q);
  float breathe=.78+.22*sfbm(vec2(ang*3.,uTime*.12));
  float streak=.55+.45*sfbm(vec2(ang*26.,rad*1.5-uTime*.05));
  acc=pow(acc,1.5);
  float dust=smoothstep(.72,.98,snoise(vUv*vec2(220.,330.)+vec2(uTime*.35,-uTime*.6)))*.9;
  float fall=smoothstep(.02,.1,rad);
  vec3 col=mix(vec3(.78,.92,1.),vec3(1.,.86,.62),.45)*acc*breathe*streak*(1.+dust*1.6)*fall;
  gl_FragColor=vec4(col*win*.62*scanLit(vWPos),1.);
}`;

const LAMINATE_FRAG = /* glsl */ `
uniform sampler2D tFrame; varying vec2 vUv; varying vec3 vWPos;
void main(){
  float win=1.-texture2D(tFrame,vUv).a;
  if(win<.01) discard;
  vec3 T=axisT(),B=axisB(),N=axisN();
  vec3 V=normalize(cameraPosition-vWPos);
  vec2 v2=vec2(dot(V,T),dot(V,B)), l2=vec2(dot(uLightDir,T),dot(uLightDir,B));
  vec2 d=(vUv-vec2(.5,0.330))*vec2(1.,1.397);
  float ang=atan(d.y,d.x), rad=length(d);
  vec2 g=vec2(cos(ang),sin(ang));
  vec2 h=v2+l2;
  float mirror=exp(-dot(h,h)*7.);
  float rays=pow(.5+.5*cos(ang*90.),2.);
  float grain=vnoise(vUv*vec2(360.,540.));
  float dust=pow(vnoise(vUv*vec2(1100.,1650.)),4.)*3.;
  vec3 c=mix(hue(dot(h,g)*2.4+rad*1.6+grain*.06),vec3(.88,.96,1.),.42);
  float amt=uFoil*(.004+.24*mirror)*(.30+.70*rays)*(.25+.75*dust+.2*grain);
  vec3 col=c*amt;
  col+=vec3(.9,.96,1.)*pow(mirror,6.)*.04*uGlare;
  float sx=sweepX(vUv,V);
  col+=hue(sx*4.2+.1)*sweepBand(sx,.11)*uFoil*.22*(.35+.65*dust+.25*rays);
  col+=glitter(vUv*vec2(150.,225.),N,V,T,B,.30,420.)*2.2*uFoil;
  gl_FragColor=vec4(col*win*scanLit(vWPos)*.52,1.);
}`;

const FRAME_FRAG = /* glsl */ `
uniform sampler2D tFrame, tAux, tFx; varying vec2 vUv; varying vec3 vWPos;
void main(){
  vec4 fr=texture2D(tFrame,vUv);
  if(fr.a<.02) discard;
  vec4 ax=texture2D(tAux,vUv);
  vec2 nxy=ax.rg*2.-1.;
  vec3 nT=vec3(nxy,sqrt(max(1.-dot(nxy,nxy),0.)));
  vec3 T=axisT(),B=axisB(),Nf=axisN();
  vec3 N=normalize(T*nT.x+B*nT.y+Nf*nT.z);
  vec3 V=normalize(cameraPosition-vWPos);
  float gold=ax.b;
  vec3 alb=fr.rgb;
  float ndl=max(dot(N,uLightDir),0.);
  vec3 R=reflect(-V,N);
  float fres=pow(1.-max(dot(N,V),0.),5.);
  vec3 goldF0=mix(min(clamp(alb*1.7,0.,1.)*vec3(1.,.82,.56),vec3(.88,.68,.42)),vec3(.78,.92,1.),.28);
  vec3 col=alb*(.50+.40*ndl);
  col+=studio(R)*mix(vec3(.04,.06,.09),goldF0,gold)*(.6+.85*fres);
  vec3 H=normalize(uLightDir+V);
  float nh=max(dot(N,H),0.);
  col+=mix(vec3(1.,.88,.66),vec3(.82,.95,1.),.42)*pow(nh,120.)*mix(.16,2.4,gold)*uGlare;
  col+=glitter(vUv*vec2(120.,180.),N,V,T,B,.40,300.)*gold*2.4;
  col+=holo(dot(V,T)*1.4+dot(V,B)*.9+vUv.y*1.6)*vec3(.86,.95,1.)*gold*pow(nh,14.)*.18*uFoil;
  float sx=sweepX(vUv,V);
  col+=mix(vec3(.74,.92,1.),hue(sx*4.2+.1),.55)*sweepBand(sx,.09)*gold*.60*uFoil;
  // Rim cool cyan sheen
  col+=vec3(.45,.82,1.)*gold*fres*.22;
  float gem=texture2D(tFx,vUv).b;
  col+=mix(vec3(1.,.36,.06),vec3(.32,.84,1.),.38)*gem*(.5+2.0*uFire);
  col=scanCard(col,vWPos,max(iso(gold,.5),iso(fr.a,.5)));
  gl_FragColor=vec4(col,smoothstep(.02,.55,fr.a));
}`;

const SHADOW_FRAG = /* glsl */ `
uniform sampler2D tSubject, tFrame; uniform vec3 uSubRect; varying vec2 vUv; varying vec3 vWPos;
void main(){
  float fa=texture2D(tFrame,vUv).a;
  if(fa<.05) discard;
  vec3 T=axisT(),B=axisB();
  vec2 l2=vec2(dot(uLightDir,T),dot(uLightDir,B));
  vec2 off=-l2*.022+vec2(.004,.010);
  vec2 su=(vUv-off-uSubRect.xy)/uSubRect.z;
  float a=0.;
  for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*.006; a+=texture2D(tSubject,su+o).a; }
  a/=9.;
  a*=step(0.,su.x)*step(su.x,1.)*step(0.,su.y)*step(su.y,1.);
  gl_FragColor=vec4(0.,0.,0.,a*.62*fa*scanLit(vWPos));
}`;

const SUBJECT_FRAG = /* glsl */ `
uniform sampler2D tSubject, tLine, tLineDF, tFx; uniform vec2 uFireSub, uTexel; uniform vec3 uSubRect;
varying vec2 vUv; varying vec3 vWPos;
void main(){
  vec4 s=texture2D(tSubject,vUv);
  if(s.a<.004) discard;
  vec3 col=s.rgb;
  vec3 T=axisT(),B=axisB();
  vec2 e=uTexel*3.;
  float aL=texture2D(tSubject,vUv-vec2(e.x,0.)).a, aR=texture2D(tSubject,vUv+vec2(e.x,0.)).a;
  float aU=texture2D(tSubject,vUv-vec2(0.,e.y)).a, aD=texture2D(tSubject,vUv+vec2(0.,e.y)).a;
  vec2 grad=vec2(aR-aL,aD-aU);
  float edge=clamp(length(grad)*1.4,0.,1.);
  vec2 n2=-grad/(length(grad)+1e-4);
  vec2 tf=(uFireSub-vUv)*vec2(1.,1.397); float fd=length(tf); tf/=fd+1e-4;
  vec3 fireCol=vec3(1.,.44,.13);
  col+=fireCol*max(dot(n2,tf),0.)*edge*uFire*1.7*exp(-fd*.9);
  col*=1.+fireCol*.20*uFire*exp(-fd*2.);
  vec2 l2=vec2(dot(uLightDir,T),dot(uLightDir,B));
  col+=vec3(.58,.88,1.)*max(dot(n2,normalize(l2+1e-4)),0.)*edge*.75*uGlare*min(length(l2)*1.6,1.);
  float em=texture2D(tFx,vUv).g;
  col+=vec3(1.,.48,.14)*em*(1.+2.4*uFire)*(.8+.2*sin(uTime*3.1+vUv.y*24.));
  vec3 V=normalize(cameraPosition-vWPos);
  float dl=texture2D(tLineDF,vUv).r*6.;
  float tpp=max(length(fwidth(vUv*vec2(1536.,2145.)))*.7071,1e-3);
  float ln=(1.-clamp(dl/tpp-.05,0.,1.))*(1.-smoothstep(1.6,3.2,tpp));
  float sx=sweepX(uSubRect.xy+vUv*uSubRect.z,V);
  float band=sweepBand(sx,.10);
  col+=mix(vec3(1.,.84,.58),vec3(.72,.94,1.),.45)*ln*sweepBand(sx,.16)*uFoil*1.35*(.12+.88*uHover);
  col+=hue(sx*4.2+.1)*band*.04*uFoil;
  col=scanCard(col,vWPos,max(ln*.9,iso(s.a,.5)));
  gl_FragColor=vec4(col,s.a);
}`;

const TYPE_FRAG = /* glsl */ `
uniform sampler2D tType; uniform vec2 uTexel; varying vec2 vUv; varying vec3 vWPos;
void main(){
  vec4 t=texture2D(tType,vUv);
  float cover=max(t.r,t.g), sh=t.a*(1.-cover)*.75;
  if(cover+sh<.003) discard;
  vec2 e=uTexel*1.5;
  float hL=texture2D(tType,vUv-vec2(e.x,0.)).b, hR=texture2D(tType,vUv+vec2(e.x,0.)).b;
  float hU=texture2D(tType,vUv-vec2(0.,e.y)).b, hD=texture2D(tType,vUv+vec2(0.,e.y)).b;
  vec3 nT=normalize(vec3((hL-hR)*7.,(hU-hD)*7.,1.));
  vec3 T=axisT(),B=axisB(),Nf=axisN();
  vec3 N=normalize(T*nT.x+B*nT.y+Nf*nT.z);
  vec3 V=normalize(cameraPosition-vWPos);
  vec3 H=normalize(uLightDir+V);
  float nh=max(dot(N,H),0.);
  vec3 silverGoldF0=mix(vec3(1.,.82,.52),vec3(.82,.94,1.),.38);
  vec3 foil=silverGoldF0*.38+studio(reflect(-V,N))*silverGoldF0*1.18;
  foil+=vec3(.92,.97,1.)*pow(nh,150.)*3.4*uGlare;
  foil+=holo(dot(V,T)*2.2+vUv.x*3.)*pow(nh,12.)*.30*uFoil;
  float sx=sweepX(vUv,V);
  foil+=mix(vec3(.78,.95,1.),hue(sx*4.2+.1),.4)*sweepBand(sx,.08)*.95*uFoil;
  vec3 ink=vec3(.04,.06,.09)*(.8+.2*max(dot(N,uLightDir),0.))+studio(reflect(-V,N))*.06*(1.+2.*pow(nh,60.))+vec3(.82,.94,1.)*pow(nh,90.)*.35*uGlare;
  vec3 col=foil*t.r+ink*t.g*(1.-t.r);
  float a=clamp(cover+sh,0.,1.);
  gl_FragColor=vec4(scanCard(col/max(a,1e-3),vWPos,iso(cover,.5)),a);
}`;

const GILT_VERT = /* glsl */ `
varying vec3 vWPos, vWN;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vWPos=w.xyz; vWN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*w; }`;

const GILT_FRAG = /* glsl */ `
uniform float uDark; varying vec3 vWPos, vWN;
void main(){
  vec3 N=normalize(vWN), V=normalize(cameraPosition-vWPos);
  vec3 metal=mix(vec3(1.,.78,.44),vec3(.78,.93,1.),.34)*mix(1.,.45,uDark);
  float fres=pow(1.-abs(dot(N,V)),4.);
  vec3 col=studio(reflect(-V,N))*metal*.95+metal*.03;
  col+=holo(dot(V,N)*3.+vWPos.y*.25)*vec3(.85,.95,1.)*(.05+.20*fres)*uFoil;
  col+=vec3(.45,.84,1.)*fres*.18;
  gl_FragColor=vec4(scanCard(col,vWPos,iso(abs(dot(N,V)),.35)),1.);
}`;

const BACK_GOLD = /* glsl */ `
vec3 backGold(vec3 alb, vec2 nxy, float gold, vec2 uv, vec3 V){
  vec3 T=-axisT(),B=axisB(),Nb=-axisN();
  vec3 N=normalize(T*nxy.x+B*nxy.y+Nb*sqrt(max(1.-dot(nxy,nxy),0.)));
  float ndl=max(dot(N,uLightDir),0.);
  vec3 H=normalize(uLightDir+V); float nh=max(dot(N,H),0.);
  vec3 goldF0=mix(clamp(alb*1.8,0.,1.)*vec3(1.,.82,.54),vec3(.78,.93,1.),.26);
  vec3 col=alb*(.55+.45*ndl);
  col+=studio(reflect(-V,N))*mix(vec3(.03,.04,.06),goldF0,gold)*.95;
  col+=mix(vec3(1.,.86,.6),vec3(.86,.96,1.),.38)*pow(nh,120.)*gold*2.4*uGlare;
  col+=holo(dot(V,T)*1.8+length(uv-.5)*3.)*vec3(.86,.95,1.)*gold*(.03+.22*pow(nh,8.))*uFoil;
  col+=glitter(uv*vec2(130.,195.),N,V,T,B,.35,300.)*gold*2.4;
  float sx=sweepX(uv,V);
  col+=mix(vec3(.76,.93,1.),hue(sx*4.2+.1),.5)*sweepBand(sx,.09)*gold*.6*uFoil;
  return col;
}
const vec2 ROSE_C=vec2(.499,.5);
float roseR(vec2 buv){ return length((buv-ROSE_C)*vec2(1.,1.397)); }
`;

const BACK_FRAG = /* glsl */ `
uniform sampler2D tBack, tBackAux; varying vec2 vUv; varying vec3 vWPos;
void main(){
  vec2 uv=vec2(1.-vUv.x,vUv.y);
  vec3 alb=texture2D(tBack,uv).rgb;
  vec4 ax=texture2D(tBackAux,uv);
  float gold=ax.b;
  vec3 V=normalize(cameraPosition-vWPos);
  vec3 col=backGold(alb,ax.rg*2.-1.,gold,uv,V);
  vec3 Nb=-axisN(); float fres=pow(1.-max(dot(Nb,V),0.),5.);
  col+=studio(reflect(-V,Nb))*(.025+.3*fres);
  gl_FragColor=vec4(scanCard(col,vWPos,iso(gold,.5)),1.);
}`;

const BACKL_VERT = /* glsl */ `
varying vec2 vBuv; varying vec3 vWPos;
uniform vec2 uCardWH;
void main(){
  vBuv=vec2(.5-position.x/uCardWH.x,.5-position.y/uCardWH.y);
  vec4 w=modelMatrix*vec4(position,1.); vWPos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const ROSE_FRAG = /* glsl */ `
uniform sampler2D tRose, tRoseAux; uniform float uPetalAng, uBeadAng;
varying vec2 vBuv; varying vec3 vWPos;
const float EXT=.49;
void main(){
  vec2 d=(vBuv-ROSE_C)*vec2(1.,1.397); float r=length(d);
  if(r>.4135) discard;
  float a=r<.3897 ? uPetalAng : (r>.3965&&r<.4043 ? uBeadAng : 0.);
  float c=cos(a), s=sin(a);
  vec2 dr=mat2(c,-s,s,c)*d;
  vec2 puv=dr/(2.*EXT)+.5;
  vec4 ax=texture2D(tRoseAux,puv);
  float gold=ax.b;
  if(gold<.01) discard;
  vec3 alb=texture2D(tRose,puv).rgb;
  vec2 nxy=mat2(c,s,-s,c)*(ax.rg*2.-1.);
  vec3 col=backGold(alb,nxy,1.,vBuv,normalize(cameraPosition-vWPos));
  gl_FragColor=vec4(scanCard(col,vWPos,iso(gold,.5)),smoothstep(.02,.35,gold));
}`;

const CLOCK_FRAG = /* glsl */ `
uniform float uAng; varying vec2 vBuv; varying vec3 vWPos;
void main(){
  vec2 d=(vBuv-ROSE_C)*vec2(1.,1.397); float r=length(d);
  float a=atan(d.x,-d.y);
  float aa=a-uAng;
  float tick=fract(aa/6.2831853*60.+.5)-.5;
  float five=step(abs(fract(aa/6.2831853*12.+.5)-.5)*5.,.5);
  float r0=.1615, r1=mix(.1695,.1745,five);
  float tk=smoothstep(.09,.0,abs(tick))*step(r0,r)*step(r,r1);
  float hand=fract((a-uTime*.42)/6.2831853);
  float trail=pow(1.-hand,6.)*step(r0-.002,r)*step(r,.1765);
  float k=floor(fract(a/6.2831853+.5/12.)*12.);
  vec2 dc=vec2(sin((k)*.5235988),-cos((k)*.5235988))*.1795;
  float dot1=smoothstep(.0038,.0024,length(d-dc));
  float lit=pow(fract(uTime*.25-k/12.),5.);
  float line=max(tk,dot1*.8);
  vec3 gold=mix(vec3(1.,.78,.42),vec3(.62,.90,1.),.35);
  vec3 col=gold*line*(.55+.9*trail)+gold*dot1*lit*1.6;
  float a0=clamp(line*1.2+dot1*lit,0.,1.);
  if(a0<.01) discard;
  gl_FragColor=vec4(scanCard(col/max(a0,.001),vWPos,.8),a0);
}`;

const EMBLEM_FRAG = /* glsl */ `
varying vec2 vBuv; varying vec3 vWPos;
void main(){
  vec2 d=(vBuv-ROSE_C)*vec2(1.,1.397); float r=length(d);
  if(r>.1565) discard;
  vec2 p=vec2(d.x,-d.y);
  float t=uTime;
  vec2 fu=vec2(p.x/.085,(p.y+.108)/.235);
  float T=flameMulti(fu,t)*(.9+.12*uFire);
  float edge=smoothstep(.1565,.14,r);
  vec3 fire=flameColor(T)*smoothstep(.02,.45,T)*(1.05+.55*uFire)*edge;
  vec2 g=(p-vec2(0.,-.05))*vec2(1.,.8);
  vec3 glow=vec3(1.,.36,.07)*exp(-dot(g,g)*95.)*(.16+.08*uFire)*edge;
  vec2 ag=vBuv*vec2(520.,780.); vec2 gi=floor(ag); float sp=hash12(gi);
  float speck=smoothstep(.34,.18,length(fract(ag)-.5-(hash22(gi)-.5)*.3));
  float bed=smoothstep(-.085,-.1,p.y)*smoothstep(.075,.035,abs(p.x)+(-.1-p.y)*.25);
  vec3 ash=flameColor(.25+.35*sp)*step(.72,sp)*speck*bed*(.5+.5*sin(t*2.3+sp*40.))*1.6;
  vec3 spk=vec3(0.);
  for(int k=0;k<2;k++){
    float fk=float(k);
    vec2 q=vec2(p.x*(70.+fk*30.)+sin(p.y*40.+t*1.3+fk)*1.2,(p.y-t*(.09+fk*.05))*(46.+fk*20.)); vec2 id=floor(q);
    float h=hash12(id+fk*7.);
    float s=step(.94,h)*smoothstep(.2,.0,length(fract(q)-.5-(hash22(id)-.5)*.5));
    float life=smoothstep(-.02,.06,p.y)*smoothstep(.15,.03,p.y);
    spk+=flameColor(.55+.4*h*life)*s*life*(.6+.4*sin(t*17.+h*50.))*2.;
  }
  float ang=atan(p.x,p.y)+t*.05;
  float ray=pow(max(cos(ang*24.),0.),60.)*smoothstep(.07,.1,r)*smoothstep(.152,.128,r)*.28;
  vec3 col=fire+glow+ash+spk+vec3(.75,.93,1.)*ray;
  float a=clamp(max(col.r,max(col.g,col.b))*1.15,0.,1.);
  if(a<.004) discard;
  gl_FragColor=vec4(scanCard(col/max(a,.05),vWPos,0.),a);
}`;

const SWSHADOW_FRAG = /* glsl */ `
uniform vec4 uSw; uniform vec3 uSw2; uniform vec2 uShOff, uCardWH; uniform float uShSoft;
varying vec2 vBuv; varying vec3 vWPos;
float sdBox(vec2 p, vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
void main(){
  vec2 c=vec2((.5-vBuv.x)*uCardWH.x,(.5-vBuv.y)*uCardWH.y)-uShOff;
  c.x-=uSw.x;
  float mid=(uSw.y+uSw.z)*.5, hl=(uSw.z-uSw.y)*.5;
  float blade=sdBox(vec2(c.x,c.y-mid),vec2(uSw2.x*mix(.8,1.,(c.y-uSw.y)/(2.*hl)),hl))-.01;
  blade=max(blade,(abs(c.x)*2.4-(c.y-uSw.y))*.35);
  float guard=sdBox(vec2(c.x,c.y-uSw.z-.02+.07*pow(abs(c.x)/uSw2.y,2.)),vec2(uSw2.y,.035))-.015;
  guard=min(guard,sdBox(vec2(c.x,c.y-uSw.z+.04),vec2(.16,.1))-.01);
  float grip=sdBox(vec2(c.x,c.y-(uSw.z+uSw.w)*.5),vec2(.042,(uSw.w-uSw.z)*.5-.04));
  float pom=length(vec2(c.x,c.y-uSw.w+uSw2.z))-uSw2.z;
  float dd=min(min(blade,guard),min(grip,pom));
  float sh=1.-smoothstep(-uShSoft,uShSoft*1.6,dd);
  vec2 c0=c+uShOff; float bl0=sdBox(vec2(c0.x,c0.y-mid),vec2(uSw2.x,hl))-.02;
  float ao=(1.-smoothstep(-.02,.22,bl0))*.55;
  float a=max(sh*.82,ao);
  if(a<.01) discard;
  gl_FragColor=vec4(0.,0.,0.,a*scanLit(vWPos));
}`;

const GOLDSW_VERT = /* glsl */ `
varying vec3 vWPos, vWN, vON; varying vec2 vUv2;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vWPos=w.xyz; vWN=normalize(mat3(modelMatrix)*normal); vON=normal; vUv2=uv;
  gl_Position=projectionMatrix*viewMatrix*w; }`;

const GOLDSW_FRAG = /* glsl */ `
uniform vec3 uTint, uFireW; uniform float uEmber, uRough, uDiel, uStreak, uFilOn; uniform sampler2D tFil; uniform vec4 uFil;
varying vec3 vWPos, vWN, vON; varying vec2 vUv2;
vec3 box(vec3 Rl, float rough){
  float s1=smoothstep(.075+rough*.3,0.,abs(Rl.x-.42+.25*Rl.y))*smoothstep(-.9,-.2,-Rl.z);
  float s2=smoothstep(.06+rough*.3,0.,abs(Rl.y-.5))*smoothstep(-.9,-.2,-Rl.z)*.8;
  float s3=smoothstep(.09+rough*.3,0.,abs(Rl.x+.55))*.5;
  float ceil=smoothstep(.3,.95,Rl.y)*.22;
  float hz=smoothstep(-.35,.55,Rl.y)*.07+smoothstep(.1,-.5,Rl.y)*.01;
  return vec3(.90,.96,1.)*(s1*2.2+s2+s3+ceil+hz)+vec3(.012,.015,.022);
}
void main(){
  vec3 N=normalize(vWN), V=normalize(cameraPosition-vWPos);
  if(!gl_FrontFacing) N=-N;
  float rough=max(uRough,min(length(fwidth(N))*1.2,.6));
  vec3 tint=uTint;
  if(uFilOn>.5){ float face=smoothstep(.75,.95,abs(normalize(vON).z));
    float g=texture2D(tFil,(vUv2-uFil.xy)/uFil.zw).r*face;
    tint=mix(tint,vec3(1.,.78,.44),g); rough=mix(rough,.08,g); }
  vec3 R=reflect(-V,N);
  vec3 up=normalize(uRootRot*vec3(0.,1.,0.)), rt=normalize(uRootRot*vec3(1.,0.,0.));
  float nv=max(dot(N,V),0.), fres=pow(1.-nv,4.);
  vec3 H=normalize(uLightDir+V); float nh=max(dot(N,H),0.);
  vec3 Rl=transpose(uRootRot)*R;
  float glr=max(dot(R,uLightDir),0.);
  vec3 env=box(Rl,rough)+vec3(.72,.90,1.)*(.02+.05*smoothstep(-.4,.8,R.y)+.12*smoothstep(-.15,.7,Rl.y)*uStreak)
    +vec3(.92,.97,1.)*(2.4*pow(glr,48.)+.16*pow(glr,8.))*uGlare*.5;
  float gs=vnoise(vec2(dot(vWPos,rt)*110.,dot(vWPos,up)*2.))*.6+vnoise(vec2(dot(vWPos,rt)*45.,dot(vWPos,up)*1.))*.4;
  env*=mix(1.,.8+.4*gs,uStreak);
  vec3 F0=tint*mix(1.,.6,rough);
  vec3 col=env*mix(F0,vec3(.82,.94,1.),fres*.45)*1.25+tint*.02;
  col+=tint*vec3(.85,.95,1.)*smoothstep(.35,.85,abs(dot(N,rt)))*.22*uStreak;
  col+=tint*vec3(.88,.96,1.)*smoothstep(.02,.12,length(fwidth(N)))*.35*uStreak;
  col+=vec3(.90,.96,1.)*(pow(nh,mix(220.,40.,rough))*2.6*(1.-rough)+pow(nh,18.)*.18)*uGlare;
  vec3 Lf=uFireW-vWPos; float df=length(Lf); Lf/=df;
  float wrap=max(dot(N,Lf)*.7+.3,0.);
  col+=vec3(1.,.42,.12)*tint*(pow(max(dot(R,Lf),0.),6.)*1.6+wrap*.1)*exp(-df*df*.9)*(.9+.6*uFire);
  vec3 ember=(vec3(1.,.5,.15)*mix(.35,4.2,pow(nv,3.))+vec3(.5,.08,.01)*(1.-nv))*(.85+.3*uFire);
  ember*=uEmber>.9 ? 1. : .45;
  col=mix(col,ember,step(.01,uEmber));
  if(uDiel>.5){ float kd=max(dot(N,uLightDir),0.)*.9+.22;
    col=tint*kd+vec3(.9,.96,1.)*pow(nh,16.)*.07*uGlare+vec3(.02,.03,.04)*(1.-nv)
      +vec3(1.,.42,.12)*tint*wrap*exp(-df*df*.9)*.6; }
  if(uStreak>.5) col=min(col,vec3(1.10,.96,1.05));
  col=scanCard(col,vWPos,max(hairC(dot(vWPos,up)*7.),iso(nv,.18)));
  gl_FragColor=vec4(col,1.);
}`;

// Transparent composite: blends the 3D candlelit sword shrine (left) + cool aura around the card (right),
// keeping empty pixels 100% transparent so #000000 and interactive floating white stars remain visible.
const BACKDROP_VERT = /* glsl */ `
varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

const BACKDROP_FRAG = /* glsl */ `
uniform vec2 uRes, uCardPx; uniform float uCardH, uShrineOn; uniform sampler2D tShrine; varying vec2 vUv;
vec3 lin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
void main(){
  vec2 p=(vUv*uRes-uCardPx)/uCardH;
  vec2 cq=abs(p)-vec2(.30,.46);
  float cd=length(max(cq,0.))+min(max(cq.x,cq.y),0.);
  float glow=exp(-max(cd,0.)*7.5)*smoothstep(.45,0.0,cd);
  float halo=exp(-max(cd,0.)*3.6)*smoothstep(.62,0.0,cd);
  vec3 auraCol=vec3(.22,.74,.97)*halo*.14 + vec3(.57,.97,1.)*glow*.10*(.88+.12*uHover);
  float auraA=clamp(halo*.24 + glow*.18, 0., .38);

  if(uShrineOn>.5){
    vec4 sw=texture2D(tShrine,vUv);
    float shrineA=clamp(sw.a, 0., 1.);
    vec3 w=lin(sw.rgb);
    w*=1.+(1.-shrineA)*1.6;
    // Soft shadow cast by the floating card onto the shrine behind it
    vec2 bq=abs(p-vec2(.035,-.05))-vec2(.30,.47);
    float bd=length(max(bq,0.))+min(max(bq.x,bq.y),0.);
    w*=1.-.28*exp(-max(bd,0.)*9.)*smoothstep(.25,-.05,bd);
    float outA=max(shrineA, auraA);
    if(outA<.002){ gl_FragColor=vec4(0.); return; }
    vec3 col=w + auraCol*auraA*(1.-shrineA*.65);
    gl_FragColor=vec4(col, outA);
    return;
  }

  if(auraA<.002){ gl_FragColor=vec4(0.); return; }
  gl_FragColor=vec4(auraCol*auraA, auraA);
}`;

const FINISH_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uExposure: { value: 0.96 },
    uPR: { value: 1 },
  },
  vertexShader:
    "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse; uniform float uTime, uExposure, uPR; varying vec2 vUv;
vec3 neutral(vec3 c){
  float x=min(c.r,min(c.g,c.b)); float off=x<.08?x-6.25*x*x:.04; c-=off;
  float peak=max(c.r,max(c.g,c.b)); const float sc=.76, dd=.24;
  if(peak<sc) return c;
  float np=1.-dd*dd/(peak+dd-sc); c*=np/peak;
  float g=1.-1./(.15*(peak-np)+1.); return mix(c,vec3(np),g);
}
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec4 tex=texture2D(tDiffuse,vUv);
  vec2 d=vUv-.5; float r=dot(d,d);
  vec2 ca=d*r*.0032/uPR;
  vec3 c=vec3(texture2D(tDiffuse,vUv-ca).r, tex.g, texture2D(tDiffuse,vUv+ca).b);
  c=neutral(max(c*uExposure,0.));
  c=srgb(clamp(c,0.,1.));
  float lum=dot(c,vec3(.2126,.7152,.0722));
  float bloomAlpha=clamp(max(c.r,max(c.g,c.b))*1.45,0.,1.);
  float outA=clamp(max(tex.a,bloomAlpha),0.,1.);
  if(outA<.002){ gl_FragColor=vec4(0.); return; }
  vec2 gp=floor(gl_FragCoord.xy/1.5)+floor(uTime*24.)*vec2(17.,31.);
  float grain=h(gp)+h(gp+vec2(3.1,7.7))-1.;
  c+=grain*.028*(.30+.70*smoothstep(0.,.30,lum)*(1.-smoothstep(.65,1.,lum)))*tex.a;
  c=clamp(c,0.,1.);
  // Premultiplied-compatible output so #000000 and interactive white particles shine transparently around the card
  gl_FragColor=vec4(min(c, vec3(outA)), outA);
}`,
};

function detectSoftwareWebGL(): boolean {
  const win = typeof window !== "undefined" ? (window as Window & { __EDUNOVA_SW_GL?: boolean }) : null;
  if (win && typeof win.__EDUNOVA_SW_GL === "boolean") return win.__EDUNOVA_SW_GL;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) {
      if (win) win.__EDUNOVA_SW_GL = true;
      return true;
    }
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const sw = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    if (win) win.__EDUNOVA_SW_GL = sw;
    return sw;
  } catch {
    if (win) win.__EDUNOVA_SW_GL = false;
    return false;
  }
}

async function sampleDepth(url: string, u: number, v: number): Promise<number> {
  const img = await new Promise<HTMLImageElement>((ok, err) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(i);
    i.onerror = err;
    i.src = url;
  });
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  return g.getImageData(Math.round(u * img.width), Math.round(v * img.height), 1, 1).data[3] / 255;
}

const fireNoise = (() => {
  const r = Array.from({ length: 256 }, () => Math.random());
  const n = (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return r[i & 255] * (1 - s) + r[(i + 1) & 255] * s;
  };
  return (t: number) => 0.82 + 0.2 * n(t * 2.3) + 0.12 * n(t * 7.9 + 11) + 0.06 * n(t * 17.3 + 5);
})();

const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
const easeInOutCubic = (t: number) => {
  const c = Math.min(Math.max(t, 0), 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};
const nearestFace = (y: number) => Math.round(y / Math.PI) * Math.PI;
const nearestFront = (y: number) => Math.round(y / (2 * Math.PI)) * 2 * Math.PI;
const isFrontFace = (y: number) => Math.abs(Math.round(y / Math.PI)) % 2 === 0;
const tickAngle = (t: number, steps: number) => {
  const f = t - Math.floor(t);
  const e = f < 0.22 ? 1 - Math.pow(1 - f / 0.22, 3) * Math.cos((f / 0.22) * 3.2) : 1;
  return (-(Math.floor(t) + Math.min(e, 1.04)) / steps) * Math.PI * 2;
};

export function DarkSoulsHoloCard({
  className = "",
  style,
  variant = "ashen-one",
  onRegisterClick,
  registerLabel = "Register Now",
  showOverlayUI = true,
}: DarkSoulsHoloCardProps) {
  const safeVariant = DARK_SOULS_HOLO_CARD_VARIANTS.includes(variant) ? variant : "ashen-one";
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const flipFnRef = useRef<(() => void) | null>(null);
  const resetFnRef = useRef<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [hintHidden, setHintHidden] = useState(false);
  const [isBackSide, setIsBackSide] = useState(false);

  const handleFlip = useCallback(() => {
    flipFnRef.current?.();
    setHintHidden(true);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const host = canvasHostRef.current;
    if (!stage || !host) return undefined;

    let disposed = false;
    let rafId = 0;
    let afterDrawTimer = 0;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = typeof window !== "undefined"
      && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 900);
    (globalThis as { __SHRINE_MSAA?: number }).__SHRINE_MSAA = (isSoftwareGl || isMobile) ? 0 : 4;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let hostVisible = true;
    let documentVisible = typeof document === "undefined" ? true : !document.hidden;

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      stencil: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    const domEl = renderer.domElement;
    domEl.style.display = "block";
    domEl.style.width = "100%";
    domEl.style.height = "100%";
    domEl.style.outline = "none";
    domEl.style.background = "transparent";
    host.appendChild(domEl);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    domEl.addEventListener("webglcontextlost", onContextLost);
    domEl.addEventListener("webglcontextrestored", onContextRestored);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(20, 1, 1, 120);
    camera.position.set(0, 0, CAM_D);
    const root = new THREE.Group();
    scene.add(root);

    const RES = { value: new THREE.Vector2(1, 1) };
    const PX = { value: 1 };

    const U: Record<string, THREE.IUniform> = {
      uTime: { value: 0 },
      uFire: { value: 1 },
      uGlare: { value: 1 },
      uFoil: { value: 0.72 },
      uHover: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.3, 0.4, 1).normalize() },
      uRootRot: { value: new THREE.Matrix3() },
      uScanC: { value: new THREE.Vector4(0, 0, 0, 1) },
      uScanQ: { value: new THREE.Vector4(1, 0, 0, 0) },
      uCardO: { value: new THREE.Vector3() },
    };

    const STENCIL_READ: Partial<THREE.ShaderMaterialParameters> = {
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.KeepStencilOp,
    };

    const mat = (
      frag: string,
      extra: Record<string, THREE.IUniform> = {},
      opts: Partial<THREE.ShaderMaterialParameters> = {},
      vert = VERT
    ) =>
      track(
        new THREE.ShaderMaterial({
          uniforms: { ...U, ...extra },
          vertexShader: vert,
          fragmentShader: COMMON + SCAN + frag,
          ...opts,
        })
      );

    const plane = (w: number, h: number, material: THREE.Material, z: number, order: number, seg = 1) => {
      const geo = track(new THREE.PlaneGeometry(w, h, seg, seg));
      const m = new THREE.Mesh(geo, material);
      m.position.z = z;
      m.renderOrder = order;
      m.frustumCulled = false;
      root.add(m);
      return m;
    };

    const fogField = {
      rt: track(new THREE.WebGLRenderTarget(256, 384, { type: THREE.HalfFloatType, depthBuffer: false })),
      scene: new THREE.Scene(),
      cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      mat: null as THREE.ShaderMaterial | null,
      init() {
        if (this.mat) return;
        this.mat = mat(FOGF_FRAG, {}, { depthTest: false, depthWrite: false }, BACKDROP_VERT);
        const q = new THREE.Mesh(track(new THREE.PlaneGeometry(2, 2)), this.mat);
        q.frustumCulled = false;
        this.scene.add(q);
      },
      draw() {
        this.init();
        const was = renderer.getRenderTarget();
        renderer.setRenderTarget(this.rt);
        renderer.render(this.scene, this.cam);
        renderer.setRenderTarget(was);
      },
    };

    const state = {
      rot: new THREE.Vector2(0, Math.PI + 1.1),
      vel: new THREE.Vector2(),
      face: 0,
      hover: 0,
      drag: false,
      inertia: false,
      last: { x: 0, y: 0, t: 0 },
      ptr: { x: 0, y: 0, t: -1e9, inside: false },
      raw: { x: -1, y: -1 },
      zoom: 1,
      time: 0,
      introT: 0,
      scanT: -1,
      lastInput: 0,
      spin: -1,
      cardCx: 0.5,
      cardCy: 0.5,
      sculpt: null as [number, number] | null,
      hs: { over: false, t: -1, lens: 0, o: null as THREE.Vector3 | null },
      touchStart: null as { x: number; y: number } | null,
    };

    const touch = () => {
      state.lastInput = state.time;
    };

    let seed = 24301;
    const rand = () => {
      seed = (seed + 1831565813) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const cinders = (
      n: number,
      set: {
        mode: number;
        life: [number, number];
        size: number;
        streak: number;
        gain: number;
        origin?: THREE.Vector3;
        order: number;
      },
      parent: THREE.Object3D,
      opts: Partial<THREE.ShaderMaterialParameters> = {}
    ) => {
      const quad = track(new THREE.PlaneGeometry(1, 1));
      const g = track(new THREE.InstancedBufferGeometry());
      g.index = quad.index;
      g.setAttribute("position", quad.getAttribute("position"));
      const a = new Float32Array(n * 4);
      const b = new Float32Array(n * 4);
      for (let i = 0; i < a.length; i++) {
        a[i] = rand();
        b[i] = rand();
      }
      g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(a, 4));
      g.setAttribute("aSeed2", new THREE.InstancedBufferAttribute(b, 4));
      g.instanceCount = n;
      const m = track(
        new THREE.ShaderMaterial({
          uniforms: {
            ...U,
            uRes: RES,
            uPx: PX,
            uCamD: { value: CAM_D },
            uMode: { value: set.mode },
            uLifeA: { value: set.life[0] },
            uLifeB: { value: set.life[1] },
            uSize: { value: set.size },
            uStreak: { value: set.streak },
            uGain: { value: set.gain },
            uOrigin: { value: set.origin || new THREE.Vector3() },
            uHideRoom: { value: set.mode === 1 || set.mode === 2 ? 0 : 1 },
          },
          vertexShader: COMMON + CINDER_VERT,
          fragmentShader: COMMON + SCAN + CINDER_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          ...opts,
        })
      );
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = set.order;
      parent.add(mesh);
      return mesh;
    };

    const rt = track(
      new THREE.WebGLRenderTarget(4, 4, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        depthBuffer: true,
        stencilBuffer: true,
      })
    );
    const composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));

    const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), isSoftwareGl ? 0.24 : 0.42, 0.38, 1.12);
    // Preserve scene alpha in readBuffer so pixels outside card & glow stay 100% transparent over #000 + Particles
    const blendMat = (bloom as unknown as { blendMaterial?: THREE.ShaderMaterial }).blendMaterial;
    if (blendMat) {
      blendMat.blending = THREE.CustomBlending;
      blendMat.blendEquation = THREE.AddEquation;
      blendMat.blendSrc = THREE.OneFactor;
      blendMat.blendDst = THREE.OneFactor;
      blendMat.blendSrcAlpha = THREE.ZeroFactor;
      blendMat.blendDstAlpha = THREE.OneFactor;
    }
    composer.addPass(bloom);

    const finish = new ShaderPass(FINISH_SHADER);
    composer.addPass(finish);

    let shrine: ShrineInstance | null = null;
    let shrineForce = false;

    const backdrop = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2, 2)),
      track(
        new THREE.ShaderMaterial({
          uniforms: {
            ...U,
            uRes: { value: new THREE.Vector2(1, 1) },
            uCardPx: { value: new THREE.Vector2() },
            uCardH: { value: 1 },
            uShrineOn: { value: 0 },
            tShrine: { value: null },
          },
          vertexShader: BACKDROP_VERT,
          fragmentShader: COMMON + BACKDROP_FRAG,
          transparent: false,
          depthTest: false,
          depthWrite: false,
        })
      )
    );
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -100;
    scene.add(backdrop);

    let backLayers: {
      G: THREE.Group;
      rose: THREE.ShaderMaterial;
      clock: THREE.ShaderMaterial;
      sword: THREE.Group;
      shadow: THREE.ShaderMaterial;
      swDims: { y0: number; yG: number; yT: number };
      fireW: { value: THREE.Vector3 };
    } | null = null;

    const cardPulse = { K: 1, e: 1 };
    const _v = new THREE.Vector3();
    const _o = new THREE.Vector3();
    const _camDir = new THREE.Vector3();
    const _normal = new THREE.Vector3();
    const _invRot = new THREE.Matrix3();
    const _lightLocal = new THREE.Vector3();
    const _autoVec = new THREE.Vector2();
    const _hovVec = new THREE.Vector2();
    const _la = new THREE.Vector3();
    const _lh = new THREE.Vector3();
    const _rayNdc = new THREE.Vector2();

    const aimCardPulse = (t0: number, t1: number) => {
      if (shrine) _v.copy(shrine.grace).project(shrine.camera);
      else _v.set(-0.7, -0.6, 0);
      const d = _v.set(_v.x, _v.y, 0.5).unproject(camera).sub(camera.position).normalize();
      const o = _o.copy(camera.position).addScaledVector(d, (-7 - camera.position.z) / d.z);
      let dmin = 1e9;
      let dmax = 0;
      const rest = new THREE.Matrix4().makeRotationY(nearestFront(state.face));
      for (let i = 0; i <= 6; i++) {
        for (let j = 0; j <= 6; j++) {
          _v.set((i / 6 - 0.5) * CARD_W, (j / 6 - 0.5) * CARD_H, 0).applyMatrix4(rest);
          const dist = _v.distanceTo(o);
          dmin = Math.min(dmin, dist);
          dmax = Math.max(dmax, dist);
        }
      }
      const a = Math.max(dmin - 0.6, 0.5);
      const b = dmax + 0.8;
      cardPulse.e = Math.log(b / a) / Math.log(t1 / t0);
      cardPulse.K = a / Math.pow(t0, cardPulse.e);
      U.uScanC.value.set(o.x, o.y, o.z, cardPulse.K);
    };

    const getRatio = () => {
      const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
      const maxDpr = isMobile ? 1.5 : 2;
      return isSoftwareGl ? 1 : Math.min(dpr, maxDpr);
    };

    const shrineScale = (pr: number) => (isSoftwareGl ? 0.6 : Math.min(1, 1.35 / Math.max(pr, 1)));

    const layout = () => {
      const rect = host.getBoundingClientRect();
      const W = Math.max(1, Math.round(rect.width));
      const H = Math.max(1, Math.round(rect.height));
      const pr = getRatio();
      if (renderer.getPixelRatio() !== pr) renderer.setPixelRatio(pr);
      renderer.setSize(W, H, false);
      composer.setPixelRatio(pr);
      composer.setSize(W, H);

      const aspect = W / H;
      const side = !!shrine && aspect >= SIDE.minAspect;
      let fill = shrine ? (side ? SIDE.fill : STAGE.fill) : FILL;
      let cardCx = 0.5;
      let sculptX = 0.5;
      if (side) {
        const k = 1.6 / aspect;
        const L = SIDE.reachL * k;
        const R2 = SIDE.reachR * k;
        for (;;) {
          const cw = ((CARD_W / CARD_H) * fill * 0.5) / aspect;
          const span = L + R2 + SIDE.gap + 2 * cw;
          const left = 0.5 - span / 2;
          sculptX = left + L;
          cardCx = sculptX + R2 + SIDE.gap + cw;
          if (left >= SIDE.margin || fill <= SIDE.minFill) break;
          fill -= 0.01;
        }
      }

      const shift = shrine && !side ? STAGE.shift : 0;
      const shiftX = side ? 0.5 - cardCx : 0;
      state.cardCx = 0.5 - shiftX;
      state.cardCy = 0.5 + shift;

      if (side) {
        const k = 1.6 / aspect;
        const cardL = cardCx - ((CARD_W / CARD_H) * fill * 0.5) / aspect;
        state.sculpt = [sculptX - SIDE.reachL * k * 0.95, Math.min(sculptX + SIDE.reachR * k * 0.8, cardL - 0.05)];
      } else {
        state.sculpt = null;
      }

      const visH = (side ? CARD_H / fill : Math.max(CARD_H / fill, CARD_W / (0.84 * aspect))) / state.zoom;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(visH / 2 / CAM_D));
      camera.aspect = aspect;
      if (shift || shiftX) camera.setViewOffset(W, H, shiftX * W, -shift * H, W, H);
      else camera.clearViewOffset();
      shrine?.frame(side ? "side" : "behind", side ? sculptX - 0.5 : 0);
      camera.updateProjectionMatrix();

      finish.uniforms.uPR.value = pr;
      PX.value = (pr * Math.max(H, 520)) / 900;
      RES.value.set(W * pr, H * pr);
      bloom.radius = THREE.MathUtils.clamp((0.38 * Math.min(W, H)) / 900, 0.16, 0.38);

      backdrop.material.uniforms.uRes.value.set(W * pr, H * pr);
      backdrop.material.uniforms.uCardPx.value.set(W * pr * (0.5 - shiftX), H * pr * (0.5 - shift));
      backdrop.material.uniforms.uCardH.value = (H * pr * CARD_H) / visH;

      const ss = shrineScale(pr);
      shrine?.resize(W * pr * ss, H * pr * ss);
      shrineForce = true;
    };

    const flip = () => {
      state.face = nearestFace(state.rot.y) + Math.PI;
      state.inertia = false;
      state.spin = -1;
      setIsBackSide(!isFrontFace(state.face));
      touch();
      setHintHidden(true);
    };

    const resetCard = () => {
      state.face = nearestFront(state.rot.y);
      state.inertia = false;
      state.zoom = 1;
      setIsBackSide(false);
      layout();
      setHintHidden(true);
    };

    flipFnRef.current = flip;
    resetFnRef.current = resetCard;

    const animateBack = (t: number) => {
      if (!backLayers) return;
      _normal.set(0, 0, 1).applyMatrix3(U.uRootRot.value);
      _camDir.copy(camera.position).sub(root.position).normalize();
      const vis = _normal.dot(_camDir) < 0.08;
      backLayers.G.visible = vis;
      if (!vis) return;
      const R2 = backLayers.rose.uniforms;
      R2.uPetalAng.value = t * 0.045;
      R2.uBeadAng.value = tickAngle(t, 192);
      backLayers.clock.uniforms.uAng.value = t * 0.02;
      const sw = backLayers.sword;
      const bob = 0.05 * Math.sin(t * 0.7 + 1.1);
      const zf = SWORD_Z + 0.05 * Math.sin(t * 0.9);
      sw.position.z = -CARD.t - zf;
      sw.position.y = ROSE.y + SWORD_Y + bob;
      sw.rotation.set(0.04 * Math.sin(t * 0.5), Math.PI + 0.16 * Math.sin(t * 0.42), 0);
      backLayers.fireW.value.set(ROSE.x, ROSE.y - 0.55, -CARD.t - 0.15).applyMatrix4(root.matrixWorld);
      _invRot.copy(U.uRootRot.value).transpose();
      _lightLocal.copy(U.uLightDir.value).applyMatrix3(_invRot);
      const lz = Math.max(-_lightLocal.z, 0.35);
      const gap = zf - 0.05;
      const S = backLayers.shadow.uniforms;
      const D = backLayers.swDims;
      S.uShOff.value.set((-_lightLocal.x / lz) * gap * 1.5, (-_lightLocal.y / lz) * gap * 1.5 - 0.05);
      S.uSw.value.set(ROSE.x, ROSE.y + SWORD_Y + bob + D.y0, ROSE.y + SWORD_Y + bob + D.yG, ROSE.y + SWORD_Y + bob + D.yT);
      S.uShSoft.value = 0.025 + gap * 0.15;
    };

    const scanStep = (dt: number) => {
      const sc = shrine?.scan;
      if (state.scanT < 0 && state.introT > 0.05) {
        state.scanT = 0;
        aimCardPulse(1.1, 2.05);
      }
      if (state.scanT >= 0 && state.scanT < 99) state.scanT += dt;
      const t = state.scanT;
      const intro = !reduced && t < PULSE.len;
      U.uScanQ.value.set(cardPulse.e, Math.max(t, 0), 1, intro ? 1 : 0);

      shrine?.setGrow?.(reduced ? 1 : THREE.MathUtils.clamp((t - 1.5) / 2.6, 0, 1));
      shrine?.setLoop?.(reduced ? 0 : THREE.MathUtils.clamp((t - 4.2) / 2, 0, 1), state.time);

      const S = state.sculpt;
      const r = state.raw;
      const hs = state.hs;
      const introDone = reduced || t >= PULSE.len;
      const over = !!S && introDone && !state.drag && r.x >= S[0] && r.x <= S[1] && r.y > 0.06 && r.y < 0.96;
      if (over && !hs.over && (hs.t < 0 || hs.t > 1.6) && !reduced && shrine) {
        hs.t = 0;
        _rayNdc.set(r.x * 2 - 1, r.y * 2 - 1);
        shrine.axisPoint(_rayNdc, (hs.o ||= new THREE.Vector3()));
      }
      hs.over = over;
      if (hs.t >= 0) {
        hs.t += dt;
        if (hs.t > PING.len) hs.t = -1;
      }
      hs.lens += ((over ? 1 : 0) - hs.lens) * (1 - Math.exp(-dt * (over ? 6 : 3)));
      if (!sc || !shrine) return;
      if (intro) {
        Object.assign(sc, { on: true, t: Math.max(t, 0), v: PULSE.v, t1: PULSE.t1, K2: PULSE.K2, e2: PULSE.e2, hide: 1, cool: 1.5 });
        sc.o.copy(shrine.scanFrom);
      } else if (hs.t >= 0 && hs.o) {
        Object.assign(sc, { on: true, t: hs.t, v: PING.v, t1: PING.t1, K2: PING.K2, e2: PING.e2, hide: 0, cool: 2.6 });
        sc.o.copy(hs.o);
      } else {
        sc.on = false;
      }
      sc.lens = hs.lens > 2e-3 ? hs.lens : 0;
      sc.lensUV.set(r.x, r.y);
      if (!sc.on) sc.t = state.time;
    };

    const step = (dt: number, time: number) => {
      state.time = time;
      const t = time;
      const since = state.time - state.ptr.t;
      const wantHover = state.ptr.inside && since < 2.6 && !state.drag;
      state.hover += ((wantHover ? 1 : 0) - state.hover) * (1 - Math.exp(-dt * (wantHover ? 5 : 1.4)));
      const sway = reduced ? 0 : 1;
      _autoVec.set(0.1 * Math.sin(t * 0.53 + 0.6) * sway, 0.36 * Math.sin(t * 0.37) * sway);
      _hovVec.set(-state.ptr.y * 0.36, state.ptr.x * 0.52);
      const idle = state.time - state.lastInput;
      const busy = state.drag || state.inertia;

      if (!busy && !reduced && idle > 7 && !isFrontFace(state.face) && state.spin < 0) {
        state.face += Math.PI;
        setIsBackSide(false);
      }
      if (!busy && !reduced && idle > 16 && isFrontFace(state.face) && state.spin < 0 && state.introT > 3) {
        state.spin = 0;
      }

      let spinOff = 0;
      if (state.spin >= 0) {
        state.spin += dt / 6;
        spinOff = easeInOutCubic(state.spin) * Math.PI * 2;
        if (state.spin >= 1) {
          state.face += Math.PI * 2;
          spinOff = 0;
          state.spin = -1;
          touch();
        }
      }

      const face = state.face + spinOff;
      const tx = THREE.MathUtils.lerp(_autoVec.x, _hovVec.x, state.hover);
      const ty = face + THREE.MathUtils.lerp(_autoVec.y, _hovVec.y, state.hover);

      if (state.drag) {
        // user dragging directly updates rot
      } else if (state.inertia) {
        state.rot.x += state.vel.x * dt;
        state.rot.y += state.vel.y * dt;
        state.rot.x = THREE.MathUtils.clamp(state.rot.x, -0.95, 0.95);
        state.vel.multiplyScalar(Math.exp(-dt * 2.6));
        if (state.vel.length() < 0.9) {
          state.inertia = false;
          state.face = nearestFace(state.rot.y);
          setIsBackSide(!isFrontFace(state.face));
        }
      } else {
        const k = state.introT < 2.2 ? 16 : 34;
        const c = 2 * Math.sqrt(k) * 0.72;
        const ax = k * (tx - state.rot.x) - c * state.vel.x;
        const ay = k * (ty - state.rot.y) - c * state.vel.y;
        state.vel.x += ax * dt;
        state.vel.y += ay * dt;
        state.rot.x += state.vel.x * dt;
        state.rot.y += state.vel.y * dt;
      }

      state.introT += dt;
      const rise = easeOutCubic(state.introT / 1.7);
      root.position.y = THREE.MathUtils.lerp(-2.2, 0, rise) + (reduced ? 0 : Math.sin(t * 0.8) * 0.07);
      root.scale.setScalar(THREE.MathUtils.lerp(0.88, 1, rise));
      root.rotation.set(state.rot.x, state.rot.y, reduced ? 0 : Math.sin(t * 0.31) * 0.012);
      root.updateMatrixWorld(true);
      U.uRootRot.value.setFromMatrix4(root.matrixWorld);
      U.uCardO.value.setFromMatrixPosition(root.matrixWorld);

      _la.set(Math.sin(t * 0.29) * 0.75, 0.42 + 0.3 * Math.sin(t * 0.21 + 1.2), 1);
      _lh.set(state.ptr.x * 1.15, 0.48 + state.ptr.y * 0.85, 0.9);
      U.uLightDir.value.copy(_la.lerp(_lh, state.hover)).normalize();
      U.uTime.value = t;
      U.uFire.value = reduced ? 1 : fireNoise(t);
      U.uGlare.value = 1;
      U.uHover.value = state.hover;
      finish.uniforms.uTime.value = t;
      animateBack(t);
      scanStep(dt);
    };

    const renderAll = (force = false) => {
      if (shrine && (force || shrineForce || !reduced)) {
        shrineForce = false;
        const rect = host.getBoundingClientRect();
        const aspect = Math.max(1, rect.width) / Math.max(1, rect.height);
        const lean = {
          x: -state.ptr.x * 0.045 * state.hover - Math.sin(state.rot.y) * 0.02,
          y: state.ptr.y * 1.4 * state.hover,
        };
        shrine.render(state.time, aspect, lean);
        backdrop.material.uniforms.tShrine.value = shrine.texture ?? null;
      }
      fogField.draw();
      composer.render();
    };

    const toNorm = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / Math.max(rect.width, 1);
      const ry = (e.clientY - rect.top) / Math.max(rect.height, 1);
      return {
        x: THREE.MathUtils.clamp((rx - state.cardCx) / 0.45, -1.3, 1.3),
        y: THREE.MathUtils.clamp(-(ry - state.cardCy) / 0.5, -1.3, 1.3),
        rx,
        ry,
      };
    };

    const onStagePointerMove = (e: PointerEvent) => {
      const n = toNorm(e);
      if (state.drag) {
        const dx = e.clientX - state.last.x;
        const dy = e.clientY - state.last.y;
        const now = performance.now();
        const dt = Math.max((now - state.last.t) / 1e3, 1 / 120);
        state.rot.y += dx * 85e-4;
        state.rot.x = THREE.MathUtils.clamp(state.rot.x + dy * 65e-4, -0.95, 0.95);
        state.vel.x = THREE.MathUtils.clamp((state.vel.x * 0.55 + (dy * 65e-4) / dt * 0.45), -3, 3);
        state.vel.y = THREE.MathUtils.clamp((state.vel.y * 0.55 + (dx * 85e-4) / dt * 0.45), -7.5, 7.5);
        state.last = { x: e.clientX, y: e.clientY, t: now };
        setHintHidden(true);
      }
      state.ptr = { x: n.x, y: n.y, t: state.time, inside: true };
      state.raw = { x: n.rx, y: 1 - n.ry };
      if (state.spin >= 0) {
        state.face = nearestFace(state.rot.y);
        state.spin = -1;
      }
      touch();
    };

    const onStagePointerLeave = () => {
      state.ptr.inside = false;
      state.raw.x = -1;
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      state.drag = true;
      state.inertia = false;
      state.spin = -1;
      touch();
      state.last = { x: e.clientX, y: e.clientY, t: performance.now() };
      state.touchStart = e.pointerType === "touch" ? { x: e.clientX, y: e.clientY } : null;
      state.vel.set(0, 0);
      try {
        domEl.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      stage.classList.add("is-dragging");
    };

    const onCanvasPointerUp = () => {
      if (!state.drag) return;
      state.drag = false;
      state.inertia = true;
      state.touchStart = null;
      if (performance.now() - state.last.t > 90) state.vel.set(0, 0);
      stage.classList.remove("is-dragging");
      touch();
    };

    const onCanvasDblClick = () => {
      flip();
    };

    const onCanvasWheel = (e: WheelEvent) => {
      // Allow normal vertical page scrolling unless user explicitly holds Ctrl/Cmd for zoom
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      state.zoom = THREE.MathUtils.clamp(state.zoom * Math.exp(-e.deltaY * 12e-4), 0.85, 1.3);
      layout();
      touch();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!hostVisible) return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable)
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "f") {
        flip();
        return;
      }
      if (k === "r") {
        resetCard();
        return;
      }
      if (k === "arrowleft") state.vel.y -= 2.2;
      else if (k === "arrowright") state.vel.y += 2.2;
      else if (k === "arrowup") state.vel.x -= 1.6;
      else if (k === "arrowdown") state.vel.x += 1.6;
      else return;
      e.preventDefault();
      state.inertia = true;
      touch();
      setHintHidden(true);
    };

    stage.addEventListener("pointermove", onStagePointerMove, { passive: true });
    stage.addEventListener("pointerleave", onStagePointerLeave);
    domEl.addEventListener("pointerdown", onCanvasPointerDown);
    domEl.addEventListener("pointerup", onCanvasPointerUp);
    domEl.addEventListener("pointercancel", onCanvasPointerUp);
    domEl.addEventListener("lostpointercapture", onCanvasPointerUp);
    domEl.addEventListener("dblclick", onCanvasDblClick);
    domEl.addEventListener("wheel", onCanvasWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    const resizeObserver = new ResizeObserver(() => {
      layout();
    });
    resizeObserver.observe(host);

    let lastNow = 0;
    let isLoaded = false;
    let hasEntered = typeof IntersectionObserver === "undefined";
    hostVisible = hasEntered;

    const wake = () => {
      if (!disposed && !rafId && isLoaded && hasEntered && hostVisible && documentVisible) {
        lastNow = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const triggerObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              if (!entry?.isIntersecting || hasEntered) return;
              hasEntered = true;
              hostVisible = true;
              triggerObserver?.disconnect();
              if (isLoaded) {
                setReady(true);
                wake();
              }
            },
            { threshold: 0.1, rootMargin: "0px" }
          )
        : null;
    triggerObserver?.observe(host);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              hostVisible = entry?.isIntersecting ?? true;
              if (hostVisible) wake();
            },
            { rootMargin: "120px" }
          )
        : null;
    intersectionObserver?.observe(stage);

    const onVisibilityChange = () => {
      documentVisible = !document.hidden;
      if (documentVisible) wake();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            afterDrawTimer = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            afterDrawTimer = window.setTimeout(cb, 80);
          }
        };
        afterDrawTimer = window.setTimeout(poll, 5);
      } else {
        afterDrawTimer = window.setTimeout(cb, 80);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed || !hasEntered || !hostVisible || !documentVisible || !isLoaded) {
        lastNow = 0;
        return;
      }
      const dt = lastNow ? Math.min((now - lastNow) / 1000, 1 / 20) : 0;
      lastNow = now;
      step(dt, state.time + dt);
      renderAll();
      if (isSoftwareGl) afterDraw(() => { if (!disposed && hasEntered && hostVisible && documentVisible) rafId = requestAnimationFrame(tick); });
      else rafId = requestAnimationFrame(tick);
    };

    const cardBody = (frontMat: THREE.Material, backMat: THREE.Material, edgeMat: THREE.Material) => {
      const W = CARD_W;
      const H = CARD_H;
      const r = CARD.corner;
      const SEG = 14;
      const outline: Array<[number, number, number, number]> = [];
      for (const [cx, cy, a0] of [
        [W / 2 - r, H / 2 - r, 0],
        [-W / 2 + r, H / 2 - r, 90],
        [-W / 2 + r, -H / 2 + r, 180],
        [W / 2 - r, -H / 2 + r, 270],
      ]) {
        for (let i = 0; i <= SEG; i++) {
          const a = THREE.MathUtils.degToRad(a0 + (i * 90) / SEG);
          outline.push([cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]);
        }
      }
      const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
      const cap = (z: number, flipCap: boolean) => {
        const g = track(new THREE.ShapeGeometry(shape));
        const p = g.attributes.position;
        const uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          uv.setXY(i, p.getX(i) / W + 0.5, 0.5 - p.getY(i) / H);
          p.setZ(i, z);
        }
        if (flipCap && g.index) {
          const ix = g.index.array as Uint16Array | Uint32Array;
          for (let i = 0; i < ix.length; i += 3) {
            const tmp = ix[i + 1];
            ix[i + 1] = ix[i + 2];
            ix[i + 2] = tmp;
          }
        }
        g.computeVertexNormals();
        return g;
      };

      const T = CARD.t;
      const b = CARD.rim;
      const prof: Array<[number, number, number, number]> = [];
      const Q = 8;
      for (let i = 0; i <= Q; i++) {
        const a = ((i / Q) * Math.PI) / 2;
        prof.push([b * Math.sin(a), -b + b * Math.cos(a), Math.sin(a), Math.cos(a)]);
      }
      for (let i = 1; i <= Q; i++) {
        const a = ((i / Q) * Math.PI) / 2;
        prof.push([b * Math.cos(a), -T + b - b * Math.sin(a), Math.cos(a), -Math.sin(a)]);
      }
      const pos: number[] = [];
      const nor: number[] = [];
      const idx: number[] = [];
      const N = outline.length;
      const M = prof.length;
      for (const [x, y, nx, ny] of outline) {
        for (const [o, z, pn, pz] of prof) {
          pos.push(x + nx * o, y + ny * o, z);
          nor.push(nx * pn, ny * pn, pz);
        }
      }
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < M - 1; j++) {
          const a = i * M + j;
          const bb = ((i + 1) % N) * M + j;
          idx.push(a, a + 1, bb, bb, a + 1, bb + 1);
        }
      }
      const edge = track(new THREE.BufferGeometry());
      edge.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      edge.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      edge.setIndex(idx);

      const mk = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => {
        const o = new THREE.Mesh(g, m);
        o.renderOrder = order;
        o.frustumCulled = false;
        root.add(o);
        return o;
      };
      return {
        front: mk(cap(0, false), frontMat, 20),
        back: mk(cap(-T, true), backMat, 0),
        edge: mk(edge, edgeMat, 0),
      };
    };

    const buildBack = (tRose: THREE.Texture, tRoseAux: THREE.Texture) => {
      const G = new THREE.Group();
      root.add(G);
      const Dback = CAM_D - CARD.t;
      const layer = (frag: string, extra: Record<string, THREE.IUniform>, depth: number, order: number) => {
        const m = track(
          new THREE.ShaderMaterial({
            uniforms: { ...U, uCardWH: { value: new THREE.Vector2(CARD_W, CARD_H) }, ...extra },
            vertexShader: BACKL_VERT,
            fragmentShader: COMMON + SCAN + BACK_GOLD + frag,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
          })
        );
        const k = (Dback - depth) / Dback;
        const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(CARD_W, CARD_H)), m);
        mesh.scale.setScalar(k);
        mesh.position.set(ROSE.x * (1 - k), ROSE.y * (1 - k), -CARD.t - depth);
        mesh.renderOrder = order;
        mesh.frustumCulled = false;
        G.add(mesh);
        return m;
      };

      const rose = layer(
        ROSE_FRAG,
        {
          tRose: { value: tRose },
          tRoseAux: { value: tRoseAux },
          uPetalAng: { value: 0 },
          uBeadAng: { value: 0 },
        },
        0.03,
        30
      );
      const clock = layer(CLOCK_FRAG, { uAng: { value: 0 } }, 0.042, 33);
      layer(EMBLEM_FRAG, {}, 0.07, 34);
      const shadow = layer(
        SWSHADOW_FRAG,
        {
          uSw: { value: new THREE.Vector4() },
          uSw2: { value: new THREE.Vector3() },
          uShOff: { value: new THREE.Vector2() },
          uShSoft: { value: 0.06 },
        },
        0.075,
        34.5
      );

      const sword = buildGreatsword(null, { x: 0, z: 0 }, {
        guardSpan: 1.12,
        guardH: 0.068,
        guardT: 0.085,
        droop: 0.08,
        gripLen: 0.8,
        gripR: 0.04,
        pommelR: 0.092,
        pommelT: 0.06,
        point: 0.42,
        nicks: 0,
        crisp: true,
      });
      const P3 = sword.userData.P;
      const bot = sword.userData.bottom;
      const h = sword.userData.top - bot;
      const sc = SWORD_H / h;
      const fireW = { value: new THREE.Vector3() };

      const gold = (
        tint: [number, number, number],
        rough: number,
        ember = 0,
        diel = 0,
        streak = 0,
        fil: { tex: THREE.Texture; F: { x0: number; y0: number; x1: number; y1: number } } | null = null
      ) =>
        track(
          new THREE.ShaderMaterial({
            uniforms: {
              ...U,
              uTint: { value: new THREE.Vector3(...tint) },
              uEmber: { value: ember },
              uRough: { value: rough },
              uDiel: { value: diel },
              uStreak: { value: streak },
              uFireW: fireW,
              uFilOn: { value: fil ? 1 : 0 },
              tFil: { value: fil?.tex ?? null },
              uFil: {
                value: new THREE.Vector4(
                  ...(fil ? [fil.F.x0, fil.F.y0, fil.F.x1 - fil.F.x0, fil.F.y1 - fil.F.y0] : [0, 0, 1, 1])
                ),
              },
            },
            vertexShader: GOLDSW_VERT,
            fragmentShader: COMMON + SCAN + GOLDSW_FRAG,
          })
        );

      let guardFil: { tex: THREE.Texture; F: { x0: number; y0: number; x1: number; y1: number } } | null = null;
      sword.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          track((o as THREE.Mesh).geometry);
          const m = (o as THREE.Mesh).material as THREE.Material;
          if (o.userData.isGuard) {
            guardFil = { tex: m.userData.fil, F: m.userData.FIL };
            track(m.userData.fil);
          }
        }
      });

      const mBlade = gold([0.92, 0.78, 0.56], 0.05, 0, 0, 1);
      const mGold = gold([1, 0.78, 0.46], 0.08);
      const mDeep = gold([0.3, 0.22, 0.14], 0.28);
      const mGuard = gold([0.3, 0.22, 0.14], 0.24, 0, 0, 0, guardFil);
      const mGrip = gold([0.16, 0.09, 0.05], 0.9, 0, 1);
      const mGem = gold([1, 0.5, 0.2], 0, 1);
      const mGemDim = gold([1, 0.5, 0.2], 0, 0.55);

      const oldMats = new Set<THREE.Material>();
      sword.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return;
        const mesh = o as THREE.Mesh;
        const was = mesh.material as THREE.Material;
        oldMats.add(was);
        const key = was.customProgramCacheKey?.();
        mesh.material = (was as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial
          ? o.userData.pommelGem
            ? mGemDim
            : mGem
          : key === "gs-blade2"
          ? mBlade
          : key === "gs-leather"
          ? mGrip
          : key === "gs-guard2"
          ? o.userData.isGuard
            ? mGuard
            : mDeep
          : mGold;
        mesh.castShadow = mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        mesh.renderOrder = 35;
      });
      oldMats.forEach((m) => m.dispose());

      const holder = new THREE.Group();
      holder.add(sword);
      sword.scale.setScalar(sc);
      sword.position.y = -(bot + h / 2) * sc;
      holder.position.set(ROSE.x, ROSE.y + SWORD_Y, -CARD.t - SWORD_Z);
      holder.rotation.y = Math.PI;
      G.add(holder);

      const y0 = (-h / 2) * sc;
      const yG = (sword.userData.guardY - bot - h / 2) * sc;
      const yT = (h / 2) * sc;
      shadow.uniforms.uSw2.value.set((P3.wHigh / 2) * sc, (P3.guardSpan / 2) * sc, P3.pommelR * sc);
      const swDims = { y0, yG, yT };

      const emberAsh = new THREE.Vector3(ROSE.x, ROSE.y - 0.108 * CARD_W, -CARD.t - 0.085);
      cinders(260, { mode: 0, life: [1.3, 3], size: 2.9, streak: 1.2, gain: 17, origin: emberAsh, order: 34.8 }, G);
      cinders(50, { mode: 3, life: [0.45, 1], size: 1.9, streak: 2.4, gain: 24, origin: emberAsh, order: 34.8 }, G);
      cinders(
        600,
        {
          mode: 4,
          life: [16, 28],
          size: 1.35,
          streak: 0.7,
          gain: 1.1,
          origin: new THREE.Vector3(ROSE.x, ROSE.y, -CARD.t),
          order: 36,
        },
        G
      );

      return { G, rose, clock, sword: holder, shadow, swDims, fireW };
    };

    const frontCinders = (n = 750) => {
      let fSeed = 3;
      const r = () => ((fSeed = (fSeed * 16807) % 2147483647) / 2147483647);
      const P3: number[] = [];
      const S: number[] = [];
      for (let i = 0; i < n; i++) {
        const inWin = r() < 0.35;
        const u = inWin ? WIN.u0 + r() * (WIN.u1 - WIN.u0) : r();
        const v = inWin ? WIN.v0 + r() * (WIN.v1 - WIN.v0) : r();
        const [x, y] = cardToLocal([u, v]);
        P3.push(x, y, inWin ? -0.3 - r() * 0.6 : 0.03);
        S.push(r(), r());
      }
      const g = track(new THREE.BufferGeometry());
      g.setAttribute("position", new THREE.Float32BufferAttribute(P3, 3));
      g.setAttribute("aSeed", new THREE.Float32BufferAttribute(S, 2));
      const m = track(
        new THREE.ShaderMaterial({
          uniforms: { ...U, uPx: PX },
          transparent: true,
          depthWrite: false,
          depthTest: true,
          blending: THREE.AdditiveBlending,
          vertexShader: `attribute vec2 aSeed; uniform vec4 uScanC, uScanQ; uniform vec3 uCardO; uniform float uPx, uTime; uniform mat3 uRootRot; varying float vAge, vA;
            void main(){
              vec3 w = (modelMatrix * vec4(position, 1.)).xyz;
              vec3 Nc = normalize(uRootRot * vec3(0., 0., 1.)), wf = w - Nc * dot(w - uCardO, Nc);
              float D = length(wf - uScanC.xyz), life = mix(.6, 1.6, aSeed.x);
              float age = uScanQ.y - pow(D / uScanC.w, 1. / uScanQ.x) - aSeed.y * .2;
              vAge = age / life; vA = uScanQ.w * step(0., age) * step(age, life) * step(.45, fract(aSeed.x * 5.3 + aSeed.y * 2.1));
              vec3 N = normalize(uRootRot * vec3(0., 0., 1.));
              vec3 p = w + N * (.05 + .5 * age * (.5 + aSeed.y)) + vec3(0., 1.2 * age + .9 * age * age, 0.);
              p.x += sin(age * 5. + aSeed.x * 40.) * .12 * age;
              vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
              gl_PointSize = vA > 0. ? uPx * mix(3., 1.4, vAge) * (.7 + .6 * aSeed.y) : 0.; }`,
          fragmentShader: `varying float vAge, vA;
            vec3 glow(float k){ return mix(mix(vec3(.08,.30,.52),vec3(.22,.74,.97),smoothstep(0.,.45,k)),vec3(.88,.98,1.),smoothstep(.55,1.,k)); }
            void main(){ if (vA <= 0.) discard; vec2 d = gl_PointCoord - .5; float a = exp(-dot(d, d) * 16.);
              gl_FragColor = vec4(glow(.78 - .6 * vAge) * a * (1. - vAge) * 2.8, 1.); }`,
        })
      );
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      pts.renderOrder = 27;
      root.add(pts);
    };

    const loadTex = async (loader: THREE.ImageBitmapLoader, url: string, color: boolean) => {
      const bmp = await loader.loadAsync(url);
      const t = track(new THREE.Texture(bmp));
      t.flipY = false;
      t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
      return t;
    };

    const init = async () => {
      const loader = new THREE.ImageBitmapLoader();
      loader.setCrossOrigin("anonymous");
      loader.setOptions({ imageOrientation: "from-image", premultiplyAlpha: "none", colorSpaceConversion: "none" });
      const at = (n: string) => ASHEN_ONE_CARD_ASSETS[n];

      const [
        tBg,
        tSubject,
        tLine,
        tFrame,
        tAux,
        tFx,
        tBack,
        tBackAux,
        tRays,
        tRose,
        tRoseAux,
        tLineDF,
        tType,
        fireDepth,
        _,
        loadedShrine,
      ] = await Promise.all([
        loadTex(loader, at("background.webp"), true),
        loadTex(loader, at("subject.webp"), true),
        loadTex(loader, at("lineart.webp"), false),
        loadTex(loader, at("frame.webp"), true),
        loadTex(loader, at("frame_aux.webp"), false),
        loadTex(loader, at("fx.webp"), false),
        loadTex(loader, at("back_clean.webp"), true),
        loadTex(loader, at("back_clean_aux.webp"), false),
        loadTex(loader, at("rays.webp"), false),
        loadTex(loader, at("rose.webp"), true),
        loadTex(loader, at("rose_aux.webp"), false),
        loadTex(loader, at("lineart_df.webp"), false),
        createChosenOneTypeTexture(renderer.capabilities.getMaxAnisotropy()),
        sampleDepth(at("fx.webp"), FIRE_BG[0], FIRE_BG[1]).catch(() => 0.45),
        ensureCinzelFont(),
        createShrine(renderer).catch((err) => {
          console.warn("Sword shrine unavailable, falling back to holographic card only:", err);
          return null;
        }),
      ]);

      if (disposed) {
        tType.dispose();
        loadedShrine?.dispose?.();
        return;
      }
      track(tType);

      for (const t of [tBg, tFx]) {
        t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
        t.needsUpdate = true;
      }

      const glb = { defines: { GLB_UV: "" } };
      const frameMat = mat(
        FRAME_FRAG,
        { tFrame: { value: tFrame }, tAux: { value: tAux }, tFx: { value: tFx } },
        { ...glb, transparent: true, depthWrite: true }
      );
      const backMat = mat(BACK_GOLD + BACK_FRAG, { tBack: { value: tBack }, tBackAux: { value: tBackAux } }, glb);
      const edgeMat = mat(GILT_FRAG, { uDark: { value: 0.12 } }, {}, GILT_VERT);

      const cardMeshes = cardBody(frameMat, backMat, edgeMat);
      backLayers = buildBack(tRose, tRoseAux);

      if (loadedShrine) {
        shrine = loadedShrine;
        const occMat = track(
          new THREE.ShaderMaterial({
            vertexShader: "void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vec4(p.xy, -p.w, p.w); }",
            fragmentShader: "void main(){ gl_FragColor = vec4(0.0); }",
            colorWrite: false,
            depthWrite: true,
            depthFunc: THREE.AlwaysDepth,
            side: THREE.DoubleSide,
          })
        );
        for (const m of Object.values(cardMeshes)) {
          m.layers.enable(OCC);
        }
        shrine.LOOK.occlude = () => {
          const s0 = root.scale.x;
          const mask = camera.layers.mask;
          const ov = scene.overrideMaterial;
          root.scale.setScalar(s0 * 0.985);
          camera.layers.set(OCC);
          scene.overrideMaterial = occMat;
          renderer.render(scene, camera);
          root.scale.setScalar(s0);
          camera.layers.mask = mask;
          scene.overrideMaterial = ov;
          root.updateMatrixWorld(true);
        };
        backdrop.material.uniforms.uShrineOn.value = 1;
      }

      const winMask = mat(
        MASK_FRAG,
        { tFrame: { value: tFrame } },
        {
          colorWrite: false,
          depthWrite: false,
          stencilWrite: true,
          stencilRef: 1,
          stencilFunc: THREE.AlwaysStencilFunc,
          stencilZPass: THREE.ReplaceStencilOp,
        }
      );
      plane(CARD_W, CARD_H, winMask, Z.mask, -50);

      const bu0 = -0.3;
      const bu1 = 1.3;
      const bv0 = -0.25;
      const bv1 = 1.25;
      const [x0, y0] = cardToLocal(bgToCard([bu0, bv0]));
      const [x1, y1] = cardToLocal(bgToCard([bu1, bv1]));
      const subRect = new THREE.Vector3(SUB.ax, SUB.ay, SUB.s);

      const bgMat = mat(
        BG_FRAG,
        {
          tBg: { value: tBg },
          tFx: { value: tFx },
          tSubject: { value: tSubject },
          uSubRect: { value: subRect },
          uBgC: { value: new THREE.Vector2(...BG.C) },
          uBgO: { value: new THREE.Vector2(...BG.O) },
          uBgK: { value: BG.K },
          uGround: { value: 0.5166 },
          uFireBg: { value: new THREE.Vector2(...FIRE_BG) },
          uKilnBg: { value: new THREE.Vector2(...KILN_BG) },
          uZNear: { value: Z.bgNear },
          uZFar: { value: Z.bgFar },
          uCamD: { value: CAM_D },
          uBgMap: { value: new THREE.Vector4(bu0, bv0, bu1 - bu0, bv1 - bv0) },
        },
        { ...STENCIL_READ },
        BG_VERT
      );
      const bg = plane(x1 - x0, y0 - y1, bgMat, 0, -40, 1);
      bg.geometry.dispose();
      bg.geometry = track(new THREE.PlaneGeometry(x1 - x0, y0 - y1, 140, 200));
      bg.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);

      plane(
        CARD_W * 1.25 * comp(Z.fogFar),
        CARD_H * 1.1 * comp(Z.fogFar),
        mat(
          FOG_FRAG,
          { uNear: { value: 0 }, uFireCard: { value: new THREE.Vector2(...FIRE_CARD) }, tFogF: { value: fogField.rt.texture } },
          { ...STENCIL_READ, transparent: true, depthWrite: false }
        ),
        Z.fogFar,
        2
      );

      const zFire = THREE.MathUtils.lerp(Z.bgNear, Z.bgFar, fireDepth) + 0.02;
      const [fx_, fy_] = cardToLocal(FIRE_CARD);
      const FLAME = { w: 0.95, h: 1.05, base: fy_ - 0.12 };
      const flame = plane(
        FLAME.w * comp(zFire),
        FLAME.h * comp(zFire),
        mat(FLAME_FRAG, {}, { ...STENCIL_READ, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
        zFire,
        3
      );
      flame.position.set((fx_ - 0.1) * comp(zFire), (FLAME.base + FLAME.h / 2) * comp(zFire), zFire);

      const SMOKE = { w: 1.9, h: 3.4, base: FLAME.base + 0.55 };
      const smoke = plane(
        SMOKE.w * comp(zFire - 0.06),
        SMOKE.h * comp(zFire - 0.06),
        mat(SMOKE_FRAG, {}, { ...STENCIL_READ, transparent: true, depthWrite: false }),
        zFire - 0.06,
        2.5
      );
      smoke.position.set((fx_ + 0.12) * comp(zFire - 0.06), (SMOKE.base + SMOKE.h / 2) * comp(zFire - 0.06), zFire - 0.06);

      const ash = new THREE.Vector3(fx_ * comp(zFire), FLAME.base * comp(zFire) + 0.06, zFire);
      cinders(200, { mode: 0, life: [1.4, 3.4], size: 2.3, streak: 1, gain: 6.5, origin: ash, order: 4 }, root, STENCIL_READ);
      cinders(40, { mode: 3, life: [0.45, 1], size: 1.5, streak: 2.2, gain: 11, origin: ash, order: 4 }, root, STENCIL_READ);

      plane(
        CARD_W * 1.2 * comp(Z.fogNear),
        CARD_H * comp(Z.fogNear),
        mat(
          FOG_FRAG,
          { uNear: { value: 1 }, uFireCard: { value: new THREE.Vector2(...FIRE_CARD) }, tFogF: { value: fogField.rt.texture } },
          { ...STENCIL_READ, transparent: true, depthWrite: false }
        ),
        Z.fogNear,
        5
      );

      plane(
        CARD_W * comp(-0.14),
        CARD_H * comp(-0.14),
        mat(
          RAYS_FRAG,
          { tRays: { value: tRays }, tFrame: { value: tFrame }, uLight: { value: new THREE.Vector2(0.3, 0.185) } },
          { ...STENCIL_READ, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }
        ),
        -0.14,
        5.5
      );

      plane(
        CARD_W * comp(Z.rim),
        CARD_H * comp(Z.rim),
        mat(RIM_FRAG, { tAux: { value: tAux } }, { ...STENCIL_READ, transparent: true, depthWrite: false }),
        Z.rim,
        6
      );

      plane(
        CARD_W,
        CARD_H,
        mat(
          LAMINATE_FRAG,
          { tFrame: { value: tFrame } },
          { ...STENCIL_READ, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }
        ),
        Z.laminate,
        8
      );

      plane(
        CARD_W,
        CARD_H,
        mat(SHADOW_FRAG, { tSubject: { value: tSubject }, tFrame: { value: tFrame }, uSubRect: { value: subRect } }, { transparent: true, depthWrite: false }),
        Z.shadow,
        22
      );

      const yHelm = (0.5 - (SUB.ay + SUB.helmV * SUB.s)) * CARD_H;
      const yFeet = (0.5 - (SUB.ay + SUB.feetV * SUB.s)) * CARD_H;
      const lean = (SUB.zHelm - SUB.zFeet) / (yHelm - yFeet);
      const yC = (0.5 - (SUB.ay + SUB.s / 2)) * CARD_H;
      const zC = SUB.zFeet + lean * (yC - yFeet);
      const fireSub = new THREE.Vector2((FIRE_CARD[0] - SUB.ax) / SUB.s, (FIRE_CARD[1] - SUB.ay) / SUB.s);

      const subject = plane(
        SUB.s * CARD_W * comp(zC),
        SUB.s * CARD_H * comp(zC),
        mat(
          SUBJECT_FRAG,
          {
            tSubject: { value: tSubject },
            tLine: { value: tLine },
            tLineDF: { value: tLineDF },
            tFx: { value: tFx },
            uFireSub: { value: fireSub },
            uTexel: { value: new THREE.Vector2(1 / 1536, 1 / 2145) },
            uSubRect: { value: subRect },
          },
          { transparent: true, depthWrite: true }
        ),
        zC,
        24
      );
      subject.position.y = yC * comp(zC);
      subject.rotation.x = Math.atan(lean);

      plane(
        CARD_W,
        CARD_H,
        mat(TYPE_FRAG, { tType: { value: tType }, uTexel: { value: new THREE.Vector2(1 / 2048, 1 / 3072) } }, { transparent: true, depthWrite: false }),
        Z.type,
        26
      );

      frontCinders();
      // Subtle ambient cyan/silver floating sparks & dust framing the card on transparent background
      cinders(95, { mode: 1, life: [9, 18], size: 1.5, streak: 1.0, gain: 1.85, order: 40 }, scene);
      cinders(50, { mode: 2, life: [14, 26], size: 2.0, streak: 0, gain: 0.75, order: 40 }, scene);

      layout();

      if (reduced) {
        state.rot.set(0.02, 0);
        state.introT = 99;
        state.scanT = 99;
      } else {
        state.scanT = 0;
        aimCardPulse(1.1, 2.05);
      }

      isLoaded = true;
      step(0, 0);
      if (backLayers) {
        backLayers.G.visible = true;
        renderer.compile(scene, camera);
        animateBack(0);
      } else {
        renderer.compile(scene, camera);
      }
      renderAll(true);
      if (hasEntered) {
        setReady(true);
        wake();
      }
    };

    init().catch((err) => {
      if (!disposed) {
        console.error("Failed to initialize DarkSoulsHoloCard:", err);
      }
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(afterDrawTimer);
      flipFnRef.current = null;
      resetFnRef.current = null;

      stage.removeEventListener("pointermove", onStagePointerMove);
      stage.removeEventListener("pointerleave", onStagePointerLeave);
      domEl.removeEventListener("pointerdown", onCanvasPointerDown);
      domEl.removeEventListener("pointerup", onCanvasPointerUp);
      domEl.removeEventListener("pointercancel", onCanvasPointerUp);
      domEl.removeEventListener("lostpointercapture", onCanvasPointerUp);
      domEl.removeEventListener("dblclick", onCanvasDblClick);
      domEl.removeEventListener("wheel", onCanvasWheel);
      domEl.removeEventListener("webglcontextlost", onContextLost);
      domEl.removeEventListener("webglcontextrestored", onContextRestored);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resizeObserver.disconnect();
      triggerObserver?.disconnect();
      intersectionObserver?.disconnect();

      shrine?.dispose?.();
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      });
      bloom.dispose();
      finish.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
      if (domEl.parentNode === host) {
        host.removeChild(domEl);
      }
      setReady(false);
    };
  }, [safeVariant]);

  return (
    <div
      ref={stageRef}
      className={`threeui-background dark-souls-holo-card holo-card-stage${className ? ` ${className}` : ""}`}
      role="region"
      aria-label="The Chosen One — Edunova Team Lead Holographic Card"
      data-state={ready ? "ready" : "initializing"}
      style={{
        position: "relative",
        overflow: "visible",
        background: "transparent",
        pointerEvents: "auto",
        ...style,
      }}
    >
      {showOverlayUI && (
        <div className="holo-card-stage__lore" aria-hidden="true">
          <span className="holo-card-stage__lore-title">THE CHOSEN ONE</span>
          <span className="holo-card-stage__lore-sub">Hackathon Pass · 001 / 001</span>
        </div>
      )}

      <div
        ref={canvasHostRef}
        className={`holo-card-stage__canvas${ready ? " is-ready" : ""}`}
        role="img"
        aria-label="Interactive 3D holographic card for The Chosen One. Hover to tilt, drag to rotate, double-click or press F to flip."
      />

      {contextLost && (
        <div className="holo-card-stage__fallback" role="status">
          <span>THE CHOSEN ONE</span>
          <small>Edunova 2026 · Team Lead Pass</small>
        </div>
      )}

      {showOverlayUI && (
        <div className="holo-card-stage__actions">
          <div className={`holo-card-stage__controls${hintHidden ? " is-subtle" : ""}`}>
            <span className="holo-card-stage__hint">
              Hover to tilt · Drag to rotate · Double-click to flip
            </span>
            <button
              type="button"
              className="holo-card-stage__flip-btn"
              onClick={handleFlip}
              aria-label={isBackSide ? "Flip card to front" : "Flip card to back"}
            >
              {isBackSide ? "View Front" : "Flip Card"}
            </button>
          </div>

          {onRegisterClick && (
            <button
              type="button"
              className="holo-card-stage__register-btn"
              onClick={onRegisterClick}
            >
              <span>{registerLabel}</span>
              <span aria-hidden="true">↓</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
