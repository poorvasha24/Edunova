import * as THREE from 'three';

const PALETTE = ['#0B0C14', '#1B2142', '#333D79', '#5C6BC0', '#8C9EFF'];
const GOLD_A = '#F4D06F';
const STAR = '#FFE082';

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function starTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  context.translate(64, 64);
  context.fillStyle = '#fff';
  const length = 62;
  const width = 9;
  context.beginPath();
  context.moveTo(0, -length);
  context.quadraticCurveTo(width, -width, length, 0);
  context.quadraticCurveTo(width, width, 0, length);
  context.quadraticCurveTo(-width, width, -length, 0);
  context.quadraticCurveTo(-width, -width, 0, -length);
  context.fill();
  return new THREE.CanvasTexture(canvas);
}

function haloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(0.32, 'rgba(200,215,255,0.36)');
  gradient.addColorStop(0.62, 'rgba(72,205,255,0.16)');
  gradient.addColorStop(1, 'rgba(27,222,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

const TWINKLE_VERT = /* glsl */ `
attribute vec3 aOffset;
attribute vec3 aColor;
attribute vec4 aAnim;
attribute float aBobSpeed;

uniform float uTime;

varying vec2 vUv;
varying vec3 vColor;
varying float vTwinkleOpacity;

void main() {
  vUv = uv;
  vColor = aColor;
  float wave = sin(uTime * aAnim.z + aAnim.y);
  float scaleFactor = aAnim.x * (0.65 + 0.45 * wave);
  vTwinkleOpacity = 0.6 + 0.4 * wave;

  vec3 localPos = aOffset;
  if (aAnim.w > 0.0) {
    localPos.y += aAnim.w * sin(uTime * aBobSpeed + aAnim.y);
  }

  vec4 mvCenter = modelViewMatrix * vec4(localPos, 1.0);
  float worldScale = length(vec3(modelMatrix[0]));
  mvCenter.xy += position.xy * (scaleFactor * worldScale);
  gl_Position = projectionMatrix * mvCenter;
}
`;

const TWINKLE_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uOpacity;

varying vec2 vUv;
varying vec3 vColor;
varying float vTwinkleOpacity;

void main() {
  vec4 tex = texture2D(uMap, vUv);
  float alpha = tex.a * vTwinkleOpacity * uOpacity;
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(tex.rgb * vColor, alpha);
  #include <colorspace_fragment>
}
`;

export function createGalaxyRoot(opts = {}) {
  const {
    tiltX = THREE.MathUtils.degToRad(28),
    tiltZ = THREE.MathUtils.degToRad(26),
    spinSpeed = (Math.PI * 2) / 35,
    seed = 7,
  } = opts;
  const rand = rng(seed);
  const randomBetween = (a, b) => a + (b - a) * rand();

  const root = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.set(tiltX, 0, tiltZ);
  root.add(tilt);
  const spinner = new THREE.Group();
  tilt.add(spinner);

  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), coreMat);
  root.add(core);

  const haloMat = new THREE.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(5.2);
  halo.position.z = -0.4;
  root.add(halo);

  const A = 1.05;
  const B = 0.15;
  const spiralRadius = (theta, k = 1) => A * k * Math.exp(B * theta);

  const ribbonPositions = [];
  const ribbonColors = [];
  const ribbonIndices = [];
  let ribbonVertexOffset = 0;
  const colorScratch = new THREE.Color();

  function appendRibbon({ theta0, theta1, phi, k, width, side, color, y }) {
    const segments = 40;
    colorScratch.set(color);
    const cr = colorScratch.r;
    const cg = colorScratch.g;
    const cb = colorScratch.b;

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const theta = theta0 + (theta1 - theta0) * u;
      const taper = Math.pow(Math.sin(Math.PI * u), 0.7);
      const jag = 1 + (rand() - 0.5) * 0.55;
      const radius = spiralRadius(theta, k) * (1 + side * 0.12);
      const halfWidth = Math.max(0.005, width * (0.4 + radius * 0.18) * taper * jag) / 2;
      const angle = theta + phi;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);

      ribbonPositions.push(
        (radius - halfWidth) * cosine, y, (radius - halfWidth) * sine,
        (radius + halfWidth) * cosine, y, (radius + halfWidth) * sine
      );
      ribbonColors.push(cr, cg, cb, cr, cg, cb);

      if (i < segments) {
        const index = ribbonVertexOffset + i * 2;
        ribbonIndices.push(index, index + 1, index + 2, index + 1, index + 3, index + 2);
      }
    }
    ribbonVertexOffset += (segments + 1) * 2;
  }

  const weights = [3, 4, 4, 3, 1.5];
  const pickPalette = () => {
    let target = rand() * weights.reduce((sum, weight) => sum + weight);
    let index = 0;
    while ((target -= weights[index]) > 0) index++;
    return index;
  };

  for (let n = 0; n < 46; n++) {
    const colorIndex = pickPalette();
    const theta0 = randomBetween(0, 3.2 * Math.PI);
    const options = {
      theta0,
      theta1: theta0 + randomBetween(1.2, 3.2),
      phi: randomBetween(0, Math.PI * 2),
      k: randomBetween(0.8, 1.3),
      width: randomBetween(0.25, 0.7),
      side: 0,
      color: PALETTE[colorIndex],
      y: n * 0.0035 - 0.08,
    };
    appendRibbon(options);
    if (colorIndex >= 1 && colorIndex < 4 && rand() < 0.7) {
      appendRibbon({
        ...options,
        width: options.width * 0.32,
        side: -0.5,
        color: PALETTE[colorIndex + 1],
        y: options.y + 0.0015,
      });
    }
  }

  const ribbonGeometry = new THREE.BufferGeometry();
  ribbonGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPositions, 3));
  ribbonGeometry.setAttribute('color', new THREE.Float32BufferAttribute(ribbonColors, 3));
  ribbonGeometry.setIndex(ribbonIndices);
  const ribbonMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  spinner.add(new THREE.Mesh(ribbonGeometry, ribbonMat));

  const trailDots = [];
  [
    { k: 0.9, phi: 0.4, y: 0.06 },
    { k: 1.1, phi: 2.3, y: 0.1 },
    { k: 0.75, phi: 4.0, y: 0.04 },
    { k: 1.25, phi: 5.2, y: 0.12 },
  ].forEach((trail) => {
    for (let theta = 0.4; theta < 4 * Math.PI; theta += 0.045) {
      const radius = spiralRadius(theta, trail.k);
      const angle = theta + trail.phi;
      trailDots.push(radius * Math.cos(angle), trail.y, radius * Math.sin(angle));
    }
  });
  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(trailDots, 3));
  const trailMat = new THREE.PointsMaterial({
    color: GOLD_A,
    size: 2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.55,
  });
  spinner.add(new THREE.Points(trailGeometry, trailMat));

  const starTex = starTexture();
  const twinkleCount = 70;
  const twinkleOffsets = new Float32Array(twinkleCount * 3);
  const twinkleColors = new Float32Array(twinkleCount * 3);
  const twinkleAnim = new Float32Array(twinkleCount * 4);
  const twinkleBobSpeed = new Float32Array(twinkleCount);

  for (let i = 0; i < twinkleCount; i++) {
    const theta = randomBetween(0.5, 4 * Math.PI);
    const radius = spiralRadius(theta, randomBetween(0.7, 1.4)) + randomBetween(-0.4, 0.4);
    const angle = theta + randomBetween(0, Math.PI * 2);
    const yellow = rand() < 0.7;
    const base = randomBetween(0.09, 0.26);
    const y0 = randomBetween(-0.1, 0.1);
    const phase = randomBetween(0, 6.28);
    const speed = randomBetween(1.2, 3.2);
    const amplitude = randomBetween(0.15, 0.3);
    const bobSpeed = (Math.PI * 2) / [5, 6, 10][i % 3];

    colorScratch.set(yellow ? STAR : '#ffffff');
    const i3 = i * 3;
    const i4 = i * 4;
    twinkleOffsets[i3] = radius * Math.cos(angle);
    twinkleOffsets[i3 + 1] = y0;
    twinkleOffsets[i3 + 2] = radius * Math.sin(angle);
    twinkleColors[i3] = colorScratch.r;
    twinkleColors[i3 + 1] = colorScratch.g;
    twinkleColors[i3 + 2] = colorScratch.b;
    twinkleAnim[i4] = base;
    twinkleAnim[i4 + 1] = phase;
    twinkleAnim[i4 + 2] = speed;
    twinkleAnim[i4 + 3] = yellow ? amplitude : 0;
    twinkleBobSpeed[i] = bobSpeed;
  }

  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const twinkleGeometry = new THREE.InstancedBufferGeometry();
  twinkleGeometry.index = baseQuad.index;
  twinkleGeometry.setAttribute('position', baseQuad.getAttribute('position'));
  twinkleGeometry.setAttribute('uv', baseQuad.getAttribute('uv'));
  twinkleGeometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(twinkleOffsets, 3));
  twinkleGeometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(twinkleColors, 3));
  twinkleGeometry.setAttribute('aAnim', new THREE.InstancedBufferAttribute(twinkleAnim, 4));
  twinkleGeometry.setAttribute('aBobSpeed', new THREE.InstancedBufferAttribute(twinkleBobSpeed, 1));
  twinkleGeometry.instanceCount = twinkleCount;
  baseQuad.dispose();

  const twinkleUniforms = {
    uMap: { value: starTex },
    uTime: { value: 0 },
    uOpacity: { value: 1 },
  };
  const twinkleMat = new THREE.ShaderMaterial({
    uniforms: twinkleUniforms,
    vertexShader: TWINKLE_VERT,
    fragmentShader: TWINKLE_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const twinkleMesh = new THREE.Mesh(twinkleGeometry, twinkleMat);
  twinkleMesh.frustumCulled = false;
  spinner.add(twinkleMesh);

  const dust = [];
  for (let i = 0; i < 420; i++) {
    const theta = randomBetween(0.2, 4 * Math.PI);
    const radius = spiralRadius(theta, randomBetween(0.6, 1.5)) + randomBetween(-0.6, 0.6);
    const angle = theta + randomBetween(0, Math.PI * 2);
    dust.push(radius * Math.cos(angle), randomBetween(-0.15, 0.15), radius * Math.sin(angle));
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3));
  const dustMat = new THREE.PointsMaterial({
    color: '#FFF3C4',
    size: 1.8,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.8,
  });
  spinner.add(new THREE.Points(dustGeometry, dustMat));

  const fadeTargets = [
    { material: coreMat, baseOpacity: 1, baseTransparent: false, baseDepthWrite: true },
    { material: haloMat, baseOpacity: 0.45, baseTransparent: true, baseDepthWrite: false },
    { material: ribbonMat, baseOpacity: 1, baseTransparent: false, baseDepthWrite: true },
    { material: trailMat, baseOpacity: 0.55, baseTransparent: true, baseDepthWrite: true },
    { material: dustMat, baseOpacity: 0.8, baseTransparent: true, baseDepthWrite: true },
  ];

  let lastAlpha = -1;
  let disposed = false;

  return {
    root,
    tilt,
    spinner,
    setAlpha(alpha) {
      const value = Math.max(0, Math.min(1, alpha));
      if (Math.abs(value - lastAlpha) < 0.0005) return;
      lastAlpha = value;
      root.visible = value > 0.001;
      twinkleUniforms.uOpacity.value = value;
      const fading = value < 0.999;
      for (let i = 0; i < fadeTargets.length; i++) {
        const entry = fadeTargets[i];
        const { material } = entry;
        material.opacity = value * entry.baseOpacity;
        const nextTransparent = fading || entry.baseTransparent;
        const nextDepthWrite = fading ? false : entry.baseDepthWrite;
        if (material.transparent !== nextTransparent) {
          material.transparent = nextTransparent;
          material.needsUpdate = true;
        }
        material.depthWrite = nextDepthWrite;
      }
    },
    update(delta, elapsed) {
      spinner.rotation.y += delta * spinSpeed;
      twinkleUniforms.uTime.value = elapsed;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.traverse((object) => {
        object.geometry?.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          material?.map?.dispose();
          material?.uniforms?.uMap?.value?.dispose?.();
          material?.dispose();
        }
      });
    },
  };
}

export function createGalaxy(container, opts = {}) {
  const { background = null, ...rootOptions } = opts;
  const galaxy = createGalaxyRoot(rootOptions);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: background === null });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(background || 0x000000, background ? 1 : 0);
  container.appendChild(renderer.domElement);
  Object.assign(renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });

  const scene = new THREE.Scene();
  scene.add(galaxy.root);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 9);
  const clock = new THREE.Clock();
  let animationFrame = 0;

  function frame() {
    const delta = Math.min(clock.getDelta(), 0.05);
    galaxy.update(delta, clock.elapsedTime);
    renderer.render(scene, camera);
    animationFrame = requestAnimationFrame(frame);
  }

  function resize() {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();
  frame();

  return {
    ...galaxy,
    scene,
    dispose() {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      galaxy.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
