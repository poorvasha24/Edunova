import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Particles from './components/Particles.jsx';
import RippleGrid from './components/RippleGrid.jsx';
import TarotFlipCard from './components/TarotFlipCard.jsx';
import Round3Sketchbook from './components/Round3Sketchbook.jsx';
import RegistrationSection from './components/RegistrationSection.jsx';
import EventCoordinatorVenue from './components/EventCoordinatorVenue.jsx';
import { createGalaxyRoot } from './components/spiral-galaxy.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

function detectSoftwareWebGLCached() {
  if (typeof window === 'undefined') return false;
  if (typeof window.__EDUNOVA_SW_GL === 'boolean') return window.__EDUNOVA_SW_GL;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      window.__EDUNOVA_SW_GL = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const sw = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    window.__EDUNOVA_SW_GL = sw;
    return sw;
  } catch {
    window.__EDUNOVA_SW_GL = false;
    return false;
  }
}

function isMobileViewport() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 900;
}

const LOGO_URL = `${import.meta.env.BASE_URL}edunova-logo.png`;

const sdgGoals = [
  {
    id: 1, title: 'No Poverty', color: '#E5243B',
    description: 'End poverty in all its forms everywhere, and ensure people can access the resources and support they need.',
    iconPaths: ['M16 62V43c0-8 13-8 13 0v19M22.5 34v-8m-8 36h17M43 40V29c0-8 12-8 12 0v33M49 21v-6m-8 47h17M31 62V49c0-6 11-6 11 0v13']
  },
  {
    id: 2, title: 'Zero Hunger', color: '#DDA63A',
    description: 'End hunger, achieve food security and improved nutrition, and promote sustainable agriculture.',
    iconPaths: ['M13 40h54l-7 20H20z', 'M25 32c-7-8 7-11 0-19M40 32c-7-8 7-11 0-19M55 32c-7-8 7-11 0-19M20 66h40']
  },
  {
    id: 3, title: 'Good Health and Well-Being', color: '#4C9F38',
    description: 'Ensure healthy lives and promote well-being for everyone at every age.',
    iconPaths: ['M9 42h15l8-15 10 30 9-18h20', 'M52 17c-5-7-16-2-12 6l12 11 12-11c4-8-7-13-12-6z']
  },
  {
    id: 4, title: 'Quality Education', color: '#C5192D',
    description: 'Ensure inclusive and equitable quality education and promote lifelong learning opportunities for all.',
    iconPaths: ['M10 23l24 8v34l-24-8zM70 23l-24 8v34l24-8zM40 31v34M18 29l16 5M62 29l-16 5']
  },
  {
    id: 5, title: 'Gender Equality', color: '#FF3A21',
    description: 'Achieve gender equality and empower all women and girls.',
    iconPaths: ['M40 15a18 18 0 1 0 0 36a18 18 0 1 0 0-36zM40 51v17M31 60h18M53 22l13-13M56 9h10v10']
  },
  {
    id: 6, title: 'Clean Water and Sanitation', color: '#26BDE2',
    description: 'Ensure availability and sustainable management of water and sanitation for all.',
    iconPaths: ['M40 12C33 24 22 36 22 48a18 18 0 0 0 36 0c0-12-11-24-18-36zM29 51c2 6 6 9 12 9M12 68h56']
  },
  {
    id: 7, title: 'Affordable and Clean Energy', color: '#FCC30B',
    description: 'Ensure access to affordable, reliable, sustainable and modern energy for everyone.',
    iconPaths: ['M40 22v-9M40 67v-9M22 40h-9M67 40h-9M27 27l-6-6M59 59l-6-6M53 27l6-6M21 59l6-6M40 29a11 11 0 1 0 0 22a11 11 0 1 0 0-22zM40 34v8l6 4']
  },
  {
    id: 8, title: 'Decent Work and Economic Growth', color: '#A21942',
    description: 'Promote sustained, inclusive and sustainable economic growth, productive employment and decent work for all.',
    iconPaths: ['M13 66V50h13v16M34 66V39h13v27M55 66V25h13v41M12 39l18-15 12 8 24-20M56 12h10v10']
  },
  {
    id: 9, title: 'Industry, Innovation and Infrastructure', color: '#FD6925',
    description: 'Build resilient infrastructure, promote inclusive and sustainable industrialization, and foster innovation.',
    iconPaths: ['M40 13l17 10-17 10-17-10zM23 33l17 10-17 10-17-10zM57 33l17 10-17 10-17-10zM40 53l17 10-17 10-17-10zM40 33v10M23 53v10M57 53v10']
  },
  {
    id: 10, title: 'Reduced Inequalities', color: '#DD1367',
    description: 'Reduce inequality within and among countries.',
    iconPaths: ['M40 13a27 27 0 1 0 0 54a27 27 0 1 0 0-54zM27 32h26M27 48h26']
  },
  {
    id: 11, title: 'Sustainable Cities and Communities', color: '#FD9D24',
    description: 'Make cities and human settlements inclusive, safe, resilient and sustainable.',
    iconPaths: ['M12 67V37h17v30M34 67V18h18v49M57 67V31h12v36M18 44v5M24 44v5M18 55v5M40 27h6M40 37h6M40 47h6M40 57h6M61 40v6M61 52v6M9 67h62']
  },
  {
    id: 12, title: 'Responsible Consumption and Production', color: '#BF8B2E',
    description: 'Ensure sustainable consumption and production patterns.',
    iconPaths: ['M40 40c-8-14-27-17-27-3 0 11 14 16 27 3zM40 40c8-14 27-17 27-3 0 11-14 16-27 3zM40 40c-8 14-27 17-27 3M40 40c8 14 27 17 27 3']
  },
  {
    id: 13, title: 'Climate Action', color: '#3F7E44',
    description: 'Take urgent action to combat climate change and its impacts.',
    iconPaths: ['M40 13a27 27 0 1 0 0 54a27 27 0 1 0 0-54zM13 40h54M40 13c-8 8-12 17-12 27s4 19 12 27M40 13c8 8 12 17 12 27s-4 19-12 27M19 25h42M19 55h42']
  },
  {
    id: 14, title: 'Life Below Water', color: '#0A97D9',
    description: 'Conserve and sustainably use the oceans, seas and marine resources.',
    iconPaths: ['M10 51c8-14 19-21 32-21 10 0 18 5 28 15-10 12-19 18-30 18-12 0-21-5-30-12zM12 26c6 4 12 4 18 0M18 19c6 4 12 4 18 0M47 45h1']
  },
  {
    id: 15, title: 'Life on Land', color: '#56C02B',
    description: 'Protect, restore and promote sustainable use of terrestrial ecosystems and halt biodiversity loss.',
    iconPaths: ['M40 67V37M40 49C24 48 18 38 18 25c15 0 24 7 22 24zM40 43c0-16 9-25 24-25 0 14-7 24-24 25zM26 67h28']
  },
  {
    id: 16, title: 'Peace, Justice and Strong Institutions', color: '#00689D',
    description: 'Promote peaceful and inclusive societies, provide access to justice for all and build effective institutions.',
    iconPaths: ['M40 18v44M22 28h36M18 68h44M22 28L12 49h20zM58 28L48 49h20zM28 62h24M34 18h12']
  },
  {
    id: 17, title: 'Partnerships for the Goals', color: '#19486A',
    description: 'Strengthen the means of implementation and revitalize the global partnership for sustainable development.',
    iconPaths: ['M40 40C29 27 15 27 15 40s14 13 25 0zM40 40c11-13 25-13 25 0S51 53 40 40zM40 40c-13 11-13 25 0 25s13-14 0-25zM40 40c-13-11-13-25 0-25s13 14 0 25z']
  }
];

const eventDetails = [
  { key: 'date', label: 'Date', value: 'To be announced', note: 'The event date is coming soon.' },
  { key: 'time', label: 'Time', value: 'To be announced', note: 'Schedule details will follow.' },
  { key: 'venue', label: 'Venue', value: 'To be announced', note: 'We will share the location soon.' },
  { key: 'fee', label: 'Registration fee', value: '₹100', note: 'Registration fee for selected teams.' },
  { key: 'team-size', label: 'Team size', value: 'To be announced', note: 'Team member details are coming soon.' }
];

const ROUND2_DOMAINS = [
  { id: 1, number: '01', title: 'Domain 01 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 2, number: '02', title: 'Domain 02 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 3, number: '03', title: 'Domain 03 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 4, number: '04', title: 'Domain 04 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 5, number: '05', title: 'Domain 05 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 6, number: '06', title: 'Domain 06 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 7, number: '07', title: 'Domain 07 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 8, number: '08', title: 'Domain 08 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 9, number: '09', title: 'Domain 09 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 10, number: '10', title: 'Domain 10 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 11, number: '11', title: 'Domain 11 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 12, number: '12', title: 'Domain 12 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 13, number: '13', title: 'Domain 13 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 14, number: '14', title: 'Domain 14 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 15, number: '15', title: 'Domain 15 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 16, number: '16', title: 'Domain 16 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 17, number: '17', title: 'Domain 17 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' },
  { id: 18, number: '18', title: 'Domain 18 Title', tagline: 'Short subtitle or track focus', description: 'Placeholder for detailed problem domain description to be added later.' }
];
const ROUND2_DISPLAY_DOMAINS = [
  { id: 1, number: '01', title: 'Domains 01–06', tagline: 'Six focused problem domains', domains: ROUND2_DOMAINS.slice(0, 6) },
  { id: 2, number: '02', title: 'Domains 07–12', tagline: 'Six focused problem domains', domains: ROUND2_DOMAINS.slice(6, 12) },
  { id: 3, number: '03', title: 'Domains 13–18', tagline: 'Six focused problem domains', domains: ROUND2_DOMAINS.slice(12, 18) }
];

function makeStarAnchor(rect) {
  const size = 84;
  return {
    left: rect.left + rect.width / 2 - size / 2,
    top: rect.top + rect.height / 2 - size / 2,
    width: size,
    height: size
  };
}

function GoalIcon({ goal }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      {goal.iconPaths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

function FairyDust({ apiRef }) {
  const particleCount = 84;
  const pointsRef = useRef(null);
  const particles = useMemo(
    () => Array.from({ length: particleCount }, () => ({ age: 2, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })),
    []
  );
  const positions = useMemo(() => new Float32Array(particleCount * 3), []);
  const colors = useMemo(() => new Float32Array(particleCount * 3), []);
  const previous = useRef({ x: 0, y: 0 });
  const lastSpawn = useRef(0);
  const wasEnabled = useRef(false);
  const wasActive = useRef(false);

  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const api = apiRef.current;
    const group = api.group;
    if (!group) return;

    const now = clock.getElapsedTime();
    if (api.trailEnabled && !wasEnabled.current) {
      previous.current.x = group.position.x;
      previous.current.y = group.position.y;
    }

    if (api.trailEnabled && now >= lastSpawn.current) {
      let freeIndex = -1;
      let oldestIndex = 0;
      let oldestRatio = -1;
      for (let i = 0; i < particleCount; i += 1) {
        const item = particles[i];
        if (item.age >= item.life) {
          freeIndex = i;
          break;
        }
        const ratio = item.age / item.life;
        if (ratio > oldestRatio) {
          oldestRatio = ratio;
          oldestIndex = i;
        }
      }
      const particle = particles[freeIndex >= 0 ? freeIndex : oldestIndex];
      const dx = group.position.x - previous.current.x;
      const dy = group.position.y - previous.current.y;
      particle.age = 0;
      particle.life = 0.55 + Math.random() * 0.55;
      particle.x = group.position.x - dx * 1.5 + (Math.random() - 0.5) * 0.18;
      particle.y = group.position.y - dy * 1.5 + (Math.random() - 0.5) * 0.18;
      particle.z = (Math.random() - 0.5) * 0.2;
      particle.vx = (Math.random() - 0.5) * 0.16;
      particle.vy = (Math.random() - 0.5) * 0.16;
      particle.vz = (Math.random() - 0.5) * 0.12;
      lastSpawn.current = now + 0.025;
    }

    previous.current.x = group.position.x;
    previous.current.y = group.position.y;
    wasEnabled.current = api.trailEnabled;

    let hasActive = false;
    for (let index = 0; index < particleCount; index += 1) {
      const particle = particles[index];
      const offset = index * 3;
      if (particle.age < particle.life) {
        hasActive = true;
        particle.age += delta;
        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;
        particle.z += particle.vz * delta;
        const brightness = Math.max(0, 1 - particle.age / particle.life);
        positions[offset] = particle.x;
        positions[offset + 1] = particle.y;
        positions[offset + 2] = particle.z;
        colors[offset] = brightness * 0.35;
        colors[offset + 1] = brightness * 0.8;
        colors[offset + 2] = brightness;
      } else if (wasActive.current) {
        positions[offset] = 0;
        positions[offset + 1] = -1000;
        positions[offset + 2] = 0;
        colors[offset] = 0;
        colors[offset + 1] = 0;
        colors[offset + 2] = 0;
      }
    }

    if (hasActive || wasActive.current) {
      const geometry = pointsRef.current?.geometry;
      if (geometry) {
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
      }
    }
    wasActive.current = hasActive;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        vertexColors
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

class NovaStarErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.warn('NovaStar fallback activated:', error);
    this.props.onFallback?.();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function NovaStar({ onReady }) {
  const groupRef = useRef(null);
  const apiRef = useRef({});
  const initializedRef = useRef(false);
  const metricsRef = useRef({
    coverScale: 1,
    sizeWidth: 1,
    sizeHeight: 1,
    viewportWidth: 1,
    viewportHeight: 1,
    viewportDistance: 10,
    modelSpan: 4,
    modelSizeZ: 4
  });
  const [galaxy, setGalaxy] = useState(null);
  const { size, viewport, gl } = useThree();

  useEffect(() => {
    const nextGalaxy = createGalaxyRoot({ spinSpeed: (Math.PI * 2) / 35 });
    setGalaxy(nextGalaxy);
    return () => nextGalaxy.dispose();
  }, []);

  const model = galaxy?.root ?? null;
  const bounds = useMemo(() => (model ? new THREE.Box3().setFromObject(model) : null), [model]);
  const modelSize = useMemo(
    () => (bounds ? bounds.getSize(new THREE.Vector3()) : new THREE.Vector3(4, 4, 4)),
    [bounds]
  );
  const modelSpan = Math.max(modelSize.x, modelSize.y);
  const coverScale = Math.max(
    viewport.width / Math.max(modelSize.x, 0.001),
    viewport.height / Math.max(modelSize.y, 0.001)
  );

  metricsRef.current = {
    coverScale,
    sizeWidth: Math.max(size.width, 1),
    sizeHeight: Math.max(size.height, 1),
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    viewportDistance: viewport.distance,
    modelSpan,
    modelSizeZ: modelSize.z
  };
  apiRef.current.coverScale = coverScale;

  useEffect(() => {
    const group = groupRef.current;
    if (!group || !model || !galaxy || !onReady) return undefined;
    if (!initializedRef.current) {
      group.scale.setScalar(metricsRef.current.coverScale * 1.45);
      initializedRef.current = true;
    }

    const api = apiRef.current;
    api.group = group;
    api.canvas = gl.domElement;
    api.coverScale = metricsRef.current.coverScale;
    api.trailEnabled = api.trailEnabled || false;
    api.alpha = api.alpha ?? 1;
    api.setAlpha = (alpha) => {
      const value = Math.max(0, Math.min(1, alpha));
      api.alpha = value;
      galaxy.setAlpha(value);
      group.visible = value > 0.001;
    };
    api.setAlpha(api.alpha);
    api.targetForRect = (rect, sizeMultiplier = 1.7) => {
      const m = metricsRef.current;
      const x = ((rect.left + rect.width / 2) / m.sizeWidth - 0.5) * m.viewportWidth;
      const y = (0.5 - (rect.top + rect.height / 2) / m.sizeHeight) * m.viewportHeight;
      const targetDiameter = Math.min(rect.width, rect.height) * 1.05;
      const targetWorldDiameter = (targetDiameter / m.sizeHeight) * m.viewportHeight;
      const scale = (targetWorldDiameter * m.viewportDistance)
        / (m.modelSpan * m.viewportDistance + targetWorldDiameter * m.modelSizeZ * 0.5);
      return { x, y, scale: scale * sizeMultiplier, jump: (28 / m.sizeHeight) * m.viewportHeight };
    };
    api.snapToRect = (rect, sizeMultiplier = 1.7) => {
      const target = api.targetForRect(rect, sizeMultiplier);
      gsap.killTweensOf(group.position);
      gsap.killTweensOf(group.scale);
      group.position.set(target.x, target.y, 0);
      group.scale.setScalar(target.scale);
    };
    api.moveTo = (rect, duration = 1.2, sizeMultiplier = 1.7) => {
      if (duration <= 0) {
        api.snapToRect(rect, sizeMultiplier);
        return;
      }
      const target = api.targetForRect(rect, sizeMultiplier);
      gsap.to(group.position, { x: target.x, y: target.y, duration, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.to(group.scale, { x: target.scale, y: target.scale, z: target.scale, duration, ease: 'power3.inOut', overwrite: 'auto' });
    };
    onReady(api);
  }, [galaxy, gl, model, onReady]);

  useFrame(({ clock }, rawDelta) => {
    galaxy?.update(Math.min(rawDelta, 0.05), clock.elapsedTime);
  });

  if (!model) return null;

  return (
    <>
      <group ref={groupRef}>
        <primitive object={model} />
      </group>
      <FairyDust apiRef={apiRef} />
    </>
  );
}

function DetailCard({ detail, cardRef }) {
  return (
    <article
      className={`detail-card detail-card--${detail.key}`}
      data-card-animate="true"
      ref={cardRef}
    >
      <span className="detail-card__index">{detail.key === 'team-size' ? '05' : `0${eventDetails.indexOf(detail) + 1}`}</span>
      <div className="detail-card__content">
        <p className="detail-card__label">{detail.label}</p>
        <h3>{detail.value}</h3>
        <p className="detail-card__note">{detail.note}</p>
      </div>
      <span className="detail-card__spark" aria-hidden="true">✳</span>
    </article>
  );
}

export default function App() {
  const [starApi, setStarApi] = useState(null);
  const [logoReady, setLogoReady] = useState(false);
  const [logoSrc, setLogoSrc] = useState('');
  const [logoError, setLogoError] = useState('');
  const [docked, setDocked] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sdgInteractive, setSdgInteractive] = useState(false);
  const [expandedGoals, setExpandedGoals] = useState({});
  const [flippedDomains, setFlippedDomains] = useState(() => new Set());
  const [starCanvasActive, setStarCanvasActive] = useState(true);
  const [roadmapNearViewport, setRoadmapNearViewport] = useState(false);
  const [rippleRegion, setRippleRegion] = useState({
    card: null,
    left: -1000,
    top: -1000,
    width: 1,
    height: 1,
    active: false
  });
  const isSoftwareGl = useMemo(() => detectSoftwareWebGLCached(), []);
  const starDpr = useMemo(() => (isSoftwareGl ? 1 : (isMobileViewport() ? [1, 1.5] : [1, 2])), [isSoftwareGl]);
  const logoRef = useRef(null);
  const logoAnchorRef = useRef(null);
  const heroSectionRef = useRef(null);
  const starStageRef = useRef(null);
  const blurRef = useRef(null);
  const headerRef = useRef(null);
  const contentRef = useRef(null);
  const descriptionRef = useRef(null);
  const registerRef = useRef(null);
  const cardRefs = useRef([]);
  const startedRef = useRef(false);
  const roadmapRef = useRef(null);
  const sdgCardRefs = useRef([]);
  const round2Ref = useRef(null);
  const round2CardRefs = useRef([]);
  const revealedGoalsRef = useRef(new Set());
  const sdgCardsRevealedRef = useRef(false);
  const introCompleteRef = useRef(false);
  const hasRevealedRef = useRef(false);
  const heroTransformRef = useRef(null);
  const starModeRef = useRef('hero');
  const starApiRef = useRef(null);
  const hammerCursorRef = useRef(null);
  const rippleHideTimeoutRef = useRef(null);
  const trailTimeoutRef = useRef(null);
  const hammerSparkRef = useRef(null);

  const handleStarReady = useCallback((api) => {
    starApiRef.current = api;
    setStarApi(api);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!headerRef.current?.contains(event.target)) setMobileNavOpen(false);
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    return () => document.removeEventListener('pointerdown', handleOutsideClick);
  }, [mobileNavOpen]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) {
        setLogoError('The Edunova logo canvas could not be created.');
        return;
      }
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      for (let index = 0; index < pixels.data.length; index += 4) {
        if (
          pixels.data[index] < 25
          && pixels.data[index + 1] < 25
          && pixels.data[index + 2] < 25
        ) {
          pixels.data[index + 3] = 0;
        }
      }
      context.putImageData(pixels, 0, 0);
      setLogoSrc(canvas.toDataURL('image/png'));
      setLogoReady(true);
    };
    image.onerror = () => setLogoError('The Edunova logo could not be loaded. Check public/edunova-logo.png.');
    image.src = LOGO_URL;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, []);

  const getLogoRect = useCallback(() => logoAnchorRef.current?.getBoundingClientRect() ?? null, []);
  const getStarRect = useCallback(() => starStageRef.current?.getBoundingClientRect() ?? null, []);
  const updateRippleRegion = useCallback((card, active) => {
    const rect = card.getBoundingClientRect();
    setRippleRegion((current) => {
      if (
        current.card === card
        && current.active === active
        && current.left === rect.left
        && current.top === rect.top
        && current.width === rect.width
        && current.height === rect.height
      ) return current;
      return {
        card,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        active
      };
    });
  }, []);
  const scheduleRippleRegionClear = useCallback(() => {
    window.clearTimeout(rippleHideTimeoutRef.current);
    rippleHideTimeoutRef.current = window.setTimeout(() => {
      setRippleRegion({
        card: null,
        left: -1000,
        top: -1000,
        width: 1,
        height: 1,
        active: false
      });
    }, 850);
  }, []);

  useEffect(() => {
    if (!starApi || !logoReady || startedRef.current) return undefined;
    startedRef.current = true;

    const logo = logoRef.current;
    const group = starApi.group;
    const logoRect = getLogoRect();
    const starRect = getStarRect();
    if (!logo || !logoRect || !starRect) return undefined;

    const moveToHero = () => {
      const nextLogoRect = getLogoRect();
      const nextStarRect = getStarRect();
      if (!nextLogoRect || !nextStarRect) return;
      const target = starApi.targetForRect(nextStarRect);
      heroTransformRef.current = {
        position: { x: target.x, y: target.y, z: 0 },
        scale: { x: target.scale, y: target.scale, z: target.scale },
        rotation: { x: group.rotation.x, y: group.rotation.y, z: group.rotation.z }
      };
      gsap.to(logo, {
        left: nextLogoRect.left,
        top: nextLogoRect.top,
        width: nextLogoRect.width,
        height: nextLogoRect.height,
        xPercent: 0,
        yPercent: 0,
        x: 0,
        y: 0,
        scale: 1,
        duration: 1.25,
        ease: 'power3.inOut',
        overwrite: 'auto'
      });
      group.visible = true;
      starApi.setAlpha?.(1);
      starApi.moveTo(nextStarRect, 1.25);
    };

    const revealImmediately = () => {
      const nextLogoRect = getLogoRect();
      const nextStarRect = getStarRect();
      if (!nextLogoRect || !nextStarRect) return;
      const target = starApi.targetForRect(nextStarRect);
      heroTransformRef.current = {
        position: { x: target.x, y: target.y, z: 0 },
        scale: { x: target.scale, y: target.scale, z: target.scale },
        rotation: { x: group.rotation.x, y: group.rotation.y, z: group.rotation.z }
      };
      gsap.set(logo, {
        visibility: 'visible',
        left: nextLogoRect.left,
        top: nextLogoRect.top,
        width: nextLogoRect.width,
        height: nextLogoRect.height,
        xPercent: 0,
        yPercent: 0,
        x: 0,
        y: 0,
        scale: 1
      });
      gsap.set(group.scale, { x: starApi.coverScale, y: starApi.coverScale, z: starApi.coverScale });
      starApi.moveTo(nextStarRect, 0);
      starApi.setAlpha?.(1);
      gsap.set([headerRef.current, contentRef.current, descriptionRef.current, registerRef.current, ...cardRefs.current], {
        autoAlpha: 1,
        y: 0
      });
      gsap.set(blurRef.current, { autoAlpha: 0 });
      setDocked(true);
      introCompleteRef.current = true;
      return true;
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      revealImmediately();
      return undefined;
    }

    const startLeft = (window.innerWidth - logoRect.width) / 2;
    const startTop = (window.innerHeight - logoRect.height) / 2;
    gsap.set(logo, {
      visibility: 'hidden',
      left: startLeft,
      top: startTop,
      width: logoRect.width,
      height: logoRect.height,
      xPercent: 0,
      yPercent: 0,
      x: 0,
      y: 0,
      scale: 0.78
    });
    gsap.set(blurRef.current, { autoAlpha: 0 });
    gsap.set(headerRef.current, { autoAlpha: 0 });
    gsap.set(contentRef.current, { autoAlpha: 0 });
    gsap.set([descriptionRef.current, registerRef.current, ...cardRefs.current], {
      autoAlpha: 0,
      y: 22
    });
    gsap.set(group.position, { x: 0, y: 0, z: 0 });
    gsap.set(group.scale, {
      x: starApi.coverScale * 1.45,
      y: starApi.coverScale * 1.45,
      z: starApi.coverScale * 1.45
    });

    const timeline = gsap.timeline({
      onComplete: () => {
        startedRef.current = true;
        introCompleteRef.current = true;
        starApi.setAlpha?.(1);
      }
    });
    timeline
      .to(group.scale, {
        x: starApi.coverScale * 1.04,
        y: starApi.coverScale * 1.04,
        z: starApi.coverScale * 1.04,
        duration: 2,
        ease: 'power3.out'
      })
      .to(blurRef.current, { autoAlpha: 1, duration: 0.4, ease: 'power1.inOut' }, 1.8)
      .set(logo, {
        visibility: 'visible',
        clipPath: 'inset(0 100% 0 0)'
      }, 2.05)
      .to(logo, {
        clipPath: 'inset(0 0% 0 0)',
        duration: 1.35,
        ease: 'power2.inOut'
      }, 2.05)
      .to(logo, { scale: 1, duration: 0.8, ease: 'back.out(1.45)' }, 2.05)
      .to(blurRef.current, { autoAlpha: 0, duration: 0.65, ease: 'power2.out' }, 3.45)
      .set(group, { visible: true }, 3.55)
      .to([headerRef.current, contentRef.current], { autoAlpha: 1, duration: 0.75, ease: 'power2.out' }, 3.55)
      .call(moveToHero, [], 3.55)
      .call(() => {
        introCompleteRef.current = true;
        starApi.setAlpha?.(1);
        setDocked(true);
      }, [], 4.8)
      .to(descriptionRef.current, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power3.out' }, 4.55)
      .to(cardRefs.current, {
        autoAlpha: 1,
        y: 0,
        duration: 0.55,
        stagger: 0.14,
        ease: 'power3.out'
      }, 5.05)
      .to(registerRef.current, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power3.out' }, 5.9);

    return () => {
      timeline.kill();
      startedRef.current = false;
    };
  }, [getLogoRect, getStarRect, logoReady, starApi]);

  useEffect(() => {
    const heroEl = heroSectionRef.current;
    const roadmapEl = roadmapRef.current;
    if (!heroEl && !roadmapEl) return undefined;

    const visibleMap = new WeakMap();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visibleMap.set(entry.target, entry.isIntersecting);
        });
        const heroNear = heroEl ? Boolean(visibleMap.get(heroEl)) : false;
        const roadmapNear = roadmapEl ? Boolean(visibleMap.get(roadmapEl)) : false;
        setRoadmapNearViewport(roadmapNear);
        setStarCanvasActive(heroNear || roadmapNear);
      },
      { rootMargin: '1000px 0px' }
    );

    if (heroEl) observer.observe(heroEl);
    if (roadmapEl) observer.observe(roadmapEl);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!docked) return undefined;
    const snapImmediate = () => {
      const logoRect = getLogoRect();
      const starRect = getStarRect();
      if (logoRect && logoRef.current) {
        gsap.killTweensOf(logoRef.current);
        gsap.set(logoRef.current, {
          left: logoRect.left,
          top: logoRect.top,
          width: logoRect.width,
          height: logoRect.height,
          y: 0,
          clearProps: 'y'
        });
      }
      if (starModeRef.current === 'hero' && starRect) {
        starApi?.snapToRect(starRect);
        if (introCompleteRef.current) {
          starApi?.setAlpha?.(1);
        }
      }
    };
    const reposition = (duration = 0.35) => {
      const logoRect = getLogoRect();
      const starRect = getStarRect();
      if (logoRect && logoRef.current) {
        gsap.to(logoRef.current, {
          left: logoRect.left,
          top: logoRect.top,
          width: logoRect.width,
          height: logoRect.height,
          y: 0,
          clearProps: 'y',
          duration,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      }
      if (starModeRef.current === 'hero' && starRect) {
        starApi?.moveTo(starRect, duration);
      }
    };
    let resizeFrame = 0;
    let scrollFrame = 0;
    const handleResize = () => {
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0;
          reposition(0.35);
        });
      });
    };
    const handleScroll = () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        snapImmediate();
      });
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [docked, getLogoRect, getStarRect, starApi]);

  useEffect(() => {
    if (!rippleRegion.card) return undefined;
    const syncRippleRegion = () => updateRippleRegion(rippleRegion.card, rippleRegion.active);
    window.addEventListener('resize', syncRippleRegion);
    window.addEventListener('scroll', syncRippleRegion, { passive: true });
    return () => {
      window.removeEventListener('resize', syncRippleRegion);
      window.removeEventListener('scroll', syncRippleRegion);
    };
  }, [rippleRegion.active, rippleRegion.card, updateRippleRegion]);

  useEffect(() => () => {
    window.clearTimeout(rippleHideTimeoutRef.current);
    window.clearTimeout(trailTimeoutRef.current);
  }, []);

  useEffect(() => {
    const section = round2Ref.current;
    const cards = round2CardRefs.current.filter(Boolean);
    if (!section || cards.length !== ROUND2_DISPLAY_DOMAINS.length) return undefined;

    const entrance = gsap.fromTo(cards, {
      autoAlpha: 0,
      y: 30,
      scale: 0.94
    }, {
      autoAlpha: 1,
      y: 0,
      scale: 1,
      duration: 0.68,
      stagger: 0.065,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: section,
        start: 'top 82%',
        once: true
      }
    });

    return () => {
      entrance.scrollTrigger?.kill();
      entrance.kill();
    };
  }, []);

  useEffect(() => {
    if (!docked || !starApi || !roadmapRef.current) return undefined;
    if (hasRevealedRef.current) {
      const rect = getStarRect();
      if (rect) {
        const hero = starApi.targetForRect(rect);
        const group = starApi.group;
        group.position.set(hero.x, hero.y, 0);
        group.scale.setScalar(hero.scale);
        starApi.setAlpha?.(1);
      }
      return undefined;
    }

    const group = starApi.group;
    const cards = sdgCardRefs.current.filter(Boolean);
    if (!group || cards.length !== sdgGoals.length) return undefined;

    if (sdgCardsRevealedRef.current) {
      gsap.set(cards, {
        autoAlpha: 1,
        scale: 1,
        visibility: 'visible',
        clearProps: 'filter',
        transformOrigin: '50% 50%'
      });
    } else {
      gsap.set(cards, {
        autoAlpha: 0,
        scale: 0.7,
        visibility: 'hidden',
        transformOrigin: '50% 50%'
      });
      revealedGoalsRef.current = new Set();
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const reducedMotionTrigger = ScrollTrigger.create({
        trigger: roadmapRef.current,
        start: 'top 65%',
        once: true,
        onEnter: () => {
          gsap.set(cards, { autoAlpha: 1, scale: 1, clearProps: 'filter' });
          sdgCardsRevealedRef.current = true;
          setSdgInteractive(true);
        }
      });
      return () => reducedMotionTrigger.kill();
    }

    const targetForHero = () => {
      const rect = getStarRect();
      if (rect) {
        return {
          ...starApi.targetForRect(rect),
          rotation: {
            x: heroTransformRef.current?.rotation?.x ?? 0,
            y: heroTransformRef.current?.rotation?.y ?? 0,
            z: heroTransformRef.current?.rotation?.z ?? 0
          }
        };
      }
      const saved = heroTransformRef.current;
      if (!saved) return null;
      return {
        x: saved.position.x,
        y: saved.position.y,
        scale: saved.scale.x,
        rotation: saved.rotation,
        jump: 0
      };
    };
    let cardDocs = [];
    const measureCards = () => {
      const sx = window.scrollX;
      const sy = window.scrollY;
      cardDocs = sdgCardRefs.current.map((card) => {
        if (!card) return null;
        const r = card.getBoundingClientRect();
        return { left: r.left + sx, top: r.top + sy, width: r.width, height: r.height };
      });
    };
    measureCards();
    ScrollTrigger.addEventListener('refresh', measureCards);

    const targetForCard = (index) => {
      const doc = cardDocs[index];
      if (!doc) return null;
      return starApi.targetForRect(makeStarAnchor({
        left: doc.left - window.scrollX,
        top: doc.top - window.scrollY,
        width: doc.width,
        height: doc.height
      }), 0.62);
    };
    const setStar = (x, y, scale) => {
      group.position.set(x, y, 0);
      group.scale.setScalar(scale);
    };
    const setStarAlpha = (alpha) => starApi.setAlpha?.(alpha);
    const resetStarToHero = () => {
      const hero = targetForHero();
      if (!hero) return;
      group.position.set(hero.x, hero.y, 0);
      group.scale.setScalar(hero.scale);
      group.rotation.set(
        hero.rotation?.x ?? 0,
        hero.rotation?.y ?? 0,
        hero.rotation?.z ?? 0
      );
      setStarAlpha(1);
      starApi.trailEnabled = false;
      starModeRef.current = 'hero';
    };
    const heroTarget = targetForHero();
    if (!heroTarget) {
      ScrollTrigger.removeEventListener('refresh', measureCards);
      return undefined;
    }

    const descent = { progress: 0 };
    const hops = { progress: 0 };
    const returnFlight = { progress: 0 };
    let lastProgress = 0;
    let lastInteractive = false;
    let timeline;

    const touchTrail = () => {
      starApi.trailEnabled = true;
      window.clearTimeout(trailTimeoutRef.current);
      trailTimeoutRef.current = window.setTimeout(() => {
        starApi.trailEnabled = false;
      }, 180);
    };

    timeline = gsap.timeline({
      onUpdate: () => {
        if (!timeline) return;
        const st = timeline.scrollTrigger;
        const progress = timeline.progress();
        if (!st || (!st.isActive && progress <= 0.001)) {
          starModeRef.current = 'hero';
          return;
        }
        starModeRef.current = progress > 0 && progress < 1 ? 'roadmap-animating' : 'hero';

        for (let index = 0; index < cards.length; index += 1) {
          const revealAt = index === 0 ? 0.12 : 0.12 + (index / 16) * 0.76;
          if (progress >= revealAt && !revealedGoalsRef.current.has(index)) {
            revealedGoalsRef.current.add(index);
            gsap.fromTo(cards[index], {
              autoAlpha: 0,
              scale: 0.7,
              filter: 'brightness(1.8)'
            }, {
              autoAlpha: 1,
              scale: 1,
              filter: 'brightness(1)',
              duration: 0.28,
              ease: 'back.out(1.5)',
              overwrite: 'auto'
            });
          }

          if (progress >= 0.88 && !sdgCardsRevealedRef.current) {
            sdgCardsRevealedRef.current = true;
            hasRevealedRef.current = true;
            gsap.set(cards, {
              autoAlpha: 1,
              scale: 1,
              visibility: 'visible',
              clearProps: 'filter'
            });
          }
        }

        if (progress >= 0.12 && !lastInteractive) {
          lastInteractive = true;
          setSdgInteractive(true);
        }

        if (progress >= 0.999 && hasRevealedRef.current) {
          resetStarToHero();
        }

        if (Math.abs(progress - lastProgress) > 0.0001) {
          lastProgress = progress;
          touchTrail();
        }
      },
      scrollTrigger: {
        trigger: roadmapRef.current,
        start: 'top 65%',
        end: 'bottom 35%',
        scrub: true,
        invalidateOnRefresh: true,
        onEnter: () => {
          if (!introCompleteRef.current || window.scrollY <= 80 || hasRevealedRef.current) {
            resetStarToHero();
            return;
          }
          starModeRef.current = 'roadmap-animating';
        },
        onEnterBack: () => {
          if (!introCompleteRef.current || window.scrollY <= 80 || hasRevealedRef.current) {
            resetStarToHero();
            return;
          }
          starModeRef.current = 'roadmap-animating';
        },
        onLeave: () => {
          if (hasRevealedRef.current) resetStarToHero();
          else {
            setStarAlpha(0);
            starModeRef.current = 'hero';
          }
        },
        onLeaveBack: () => {
          resetStarToHero();
        }
      }
    });

    timeline.to(descent, {
      progress: 1,
      duration: 0.12,
      ease: 'none',
      onUpdate: () => {
        const st = timeline.scrollTrigger;
        if (!st?.isActive || hasRevealedRef.current || descent.progress <= 0.001) return;
        const hero = targetForHero();
        if (!hero) return;
        const remain = 1 - descent.progress;
        setStar(hero.x, hero.y, hero.scale * remain);
        setStarAlpha(remain);
      }
    }, 0);

    timeline.to(hops, {
      progress: 1,
      duration: 0.76,
      ease: 'none',
      onUpdate: () => {
        const st = timeline.scrollTrigger;
        if (!st?.isActive || hasRevealedRef.current || hops.progress <= 0) return;
        const scaledProgress = Math.min(15.999999, hops.progress * 16);
        const fromIndex = Math.floor(scaledProgress);
        const p = scaledProgress - fromIndex;
        const from = targetForCard(fromIndex);
        const to = targetForCard(fromIndex + 1);
        if (!from || !to) return;
        const pop = Math.min(1, hops.progress / 0.05);
        const scale = (from.scale + (to.scale - from.scale) * p) * pop;
        setStar(
          from.x + (to.x - from.x) * p,
          from.y + (to.y - from.y) * p + Math.sin(p * Math.PI) * to.jump,
          scale * (1 + Math.sin(p * Math.PI) * 0.035)
        );
        setStarAlpha(pop);
      }
    }, 0.12);

    timeline.to(returnFlight, {
      progress: 1,
      duration: 0.12,
      ease: 'none',
      onUpdate: () => {
        const st = timeline.scrollTrigger;
        if (!st?.isActive) return;
        const lastCard = targetForCard(sdgGoals.length - 1);
        const hero = targetForHero();
        if (!lastCard || !hero) return;
        const p = returnFlight.progress;
        setStar(
          lastCard.x + (hero.x - lastCard.x) * p,
          lastCard.y + (hero.y - lastCard.y) * p,
          lastCard.scale + (hero.scale - lastCard.scale) * p
        );
        setStarAlpha(1);
      }
    }, 0.88);

    const heroResetTrigger = ScrollTrigger.create({
      trigger: starStageRef.current,
      start: 'top bottom',
      end: 'bottom top',
      onEnter: () => {
        if (introCompleteRef.current && starModeRef.current !== 'roadmap-animating') resetStarToHero();
      },
      onLeaveBack: () => {
        if (introCompleteRef.current && starModeRef.current !== 'roadmap-animating') resetStarToHero();
      },
      onEnterBack: () => {
        if (introCompleteRef.current && starModeRef.current !== 'roadmap-animating') resetStarToHero();
      }
    });

    const completeRevealTrigger = ScrollTrigger.create({
      trigger: roadmapRef.current,
      start: 'top 65%',
      end: 'bottom 35%',
      onLeave: () => {
        if (!hasRevealedRef.current) return;
        timeline.scrollTrigger?.kill();
        timeline.kill();
        resetStarToHero();
      },
      onLeaveBack: () => {
        if (!hasRevealedRef.current) return;
        timeline.scrollTrigger?.kill();
        timeline.kill();
        resetStarToHero();
      }
    });

    return () => {
      ScrollTrigger.removeEventListener('refresh', measureCards);
      heroResetTrigger.kill();
      completeRevealTrigger.kill();
      timeline.scrollTrigger?.kill();
      timeline.kill();
      window.clearTimeout(trailTimeoutRef.current);
      starApi.trailEnabled = false;
      starModeRef.current = 'hero';
    };
  }, [docked, getStarRect, starApi]);

  useEffect(() => {
    if (!sdgInteractive) return undefined;
    const cursor = hammerCursorRef.current;
    const handleMove = (event) => {
      const onGrid = event.pointerType !== 'touch'
        && event.target instanceof Element
        && event.target.closest('.sdg-card');
      gsap.to(cursor, {
        autoAlpha: onGrid ? 1 : 0,
        x: event.clientX,
        y: event.clientY,
        duration: 0.12,
        overwrite: 'auto'
      });
    };
    const handleDown = (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('.sdg-card')) return;
      gsap.timeline({ overwrite: 'auto' })
        .fromTo(cursor, { rotation: -35 }, {
          rotation: 15,
          duration: 0.17,
          transformOrigin: '25% 80%',
          ease: 'power2.in'
        })
        .to(cursor, { rotation: 0, duration: 0.15, ease: 'power2.out' });
      gsap.fromTo(hammerSparkRef.current, { autoAlpha: 0, scale: 0.2 }, {
        autoAlpha: 1,
        scale: 1,
        duration: 0.18,
        yoyo: true,
        repeat: 1,
        transformOrigin: '50% 50%',
        ease: 'power2.out'
      });
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerdown', handleDown);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerdown', handleDown);
      gsap.set(cursor, { autoAlpha: 0 });
    };
  }, [sdgInteractive]);

  const toggleGoalDescription = (event, goalId) => {
    const card = event.currentTarget;
    window.clearTimeout(rippleHideTimeoutRef.current);
    updateRippleRegion(card, true);
    setExpandedGoals((current) => ({ ...current, [goalId]: !current[goalId] }));
  };

  const toggleDomain = (domainId) => {
    setFlippedDomains((current) => {
      const next = new Set(current);
      if (next.has(domainId)) next.delete(domainId);
      else next.add(domainId);
      return next;
    });
  };

  const toggleAllDomains = () => {
    setFlippedDomains((current) => (
      current.size === ROUND2_DISPLAY_DOMAINS.length
        ? new Set()
        : new Set(ROUND2_DISPLAY_DOMAINS.map((domain) => domain.id))
    ));
  };

  return (
    <>
      <Particles
        className="particle-backdrop"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          zIndex: 0,
          background: '#000000',
          overflow: 'hidden',
          pointerEvents: 'auto'
        }}
        particleColors={['#ffffff']}
        particleCount={200}
        particleSpread={10}
        speed={0.1}
        particleBaseSize={100}
        glow={0.5}
        twinkle={0.3}
        moveParticlesOnHover
        hoverEffect="parallax"
      />

      <div className="intro-blur" ref={blurRef} aria-hidden="true" />

      <Canvas
        className="nova-canvas"
        frameloop={starCanvasActive ? 'always' : 'demand'}
        camera={{ position: [0, 0, 10], fov: 50, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: !isSoftwareGl, powerPreference: 'high-performance' }}
        dpr={starDpr}
        onCreated={({ gl, scene }) => {
          gl.setClearColor(0x000000, 0);
          scene.background = null;
          const canvas = gl.domElement;
          canvas.addEventListener('webglcontextlost', (event) => {
            event.preventDefault();
          });
          canvas.addEventListener('webglcontextrestored', () => {
            gl.setClearColor(0x000000, 0);
            if (starModeRef.current === 'hero' && introCompleteRef.current) {
              const rect = getStarRect();
              if (rect) starApiRef.current?.snapToRect?.(rect);
              starApiRef.current?.setAlpha?.(1);
            }
          });
        }}
      >
        <NovaStarErrorBoundary>
          <Suspense fallback={null}>
            <NovaStar onReady={handleStarReady} />
          </Suspense>
        </NovaStarErrorBoundary>
      </Canvas>

      {((sdgInteractive && roadmapNearViewport) || rippleRegion.card) && (
        <RippleGrid
          color="#ffffff"
          cellSize={48}
          rippleStrength={1}
          autoRipple="none"
          paused={!rippleRegion.card}
          clickRipple={rippleRegion.active}
          mouseInteraction={rippleRegion.active}
          intro={false}
          opacity={0.82}
          fade={0.62}
          className="sdg-ripple-grid"
          style={{
            left: `${rippleRegion.left}px`,
            top: `${rippleRegion.top}px`,
            width: `${rippleRegion.width}px`,
            height: `${rippleRegion.height}px`,
            visibility: rippleRegion.card ? 'visible' : 'hidden'
          }}
        />
      )}

      <img
        ref={logoRef}
        className="event-title-art"
        src={logoSrc || undefined}
        alt=""
        aria-hidden="true"
        draggable="false"
      />
      {logoError && <p className="asset-error" role="alert">{logoError}</p>}

      <div className="launch-shell">
        <header className="launch-header" ref={headerRef}>
          <a className="launch-brand" href="#top">
            <span className="launch-brand__dot" aria-hidden="true" />
            Edunova <span>/</span> Hackathon
          </a>
          <button
            className="launch-menu-button"
            type="button"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((current) => !current)}
          >
            <span />
            <span />
            <span />
          </button>
          <nav className={`launch-nav${mobileNavOpen ? ' is-open' : ''}`} aria-label="Main navigation">
            <a href="#about" onClick={() => setMobileNavOpen(false)}>THE IDEA</a>
            <a href="#details" onClick={() => setMobileNavOpen(false)}>EVENT DETAILS</a>
            <a href="#roadmap" onClick={() => setMobileNavOpen(false)}>ROUND 1</a>
            <a href="#round-2" onClick={() => setMobileNavOpen(false)}>ROUND 2</a>
            <a href="#round-3" onClick={() => setMobileNavOpen(false)}>ROUND 3</a>
            <a href="#coordinators" onClick={() => setMobileNavOpen(false)}>COORDINATORS</a>
            <a href="#venue" onClick={() => setMobileNavOpen(false)}>VENUE</a>
            <a href="#register" onClick={() => setMobileNavOpen(false)}>REGISTER <span aria-hidden="true">↗</span></a>
          </nav>
        </header>

        <main className="launch-content" id="top" ref={contentRef}>
          <section className="launch-hero" ref={heroSectionRef}>
            <div className="launch-hero__grid">
              <div className="launch-copy">
                <p className="launch-eyebrow"><span /> A new generation of ideas</p>
                <h1 className="launch-title">
                  <span className="logo-anchor" ref={logoAnchorRef} aria-hidden="true" />
                  <span className="sr-only">Edunova</span>
                </h1>
              </div>
              <div className="hero-star-stage" ref={starStageRef} aria-label="Rotating Edunova Nova star" />
            </div>
          </section>

          <section className="description-zone" id="about" aria-labelledby="description-title">
            <div className="description-zone__heading">
              <p className="launch-eyebrow"><span /> Event description</p>
              <h2 id="description-title">Ideas become<br />better together.</h2>
            </div>
            <p className="launch-description" ref={descriptionRef}>
              An ideas-first hackathon for curious minds ready to learn, collaborate, and build
              what comes next. Bring your perspective, find your people, and make something that matters.
            </p>
          </section>

          <section className="event-details" id="details" aria-labelledby="details-title">
            <div className="event-details__heading">
              <div>
                <p className="launch-eyebrow"><span /> The essentials</p>
                <h2 id="details-title">Make your next move.</h2>
              </div>
              <p>Save the details. We&apos;ll share the rest soon.</p>
            </div>
            <div className="detail-grid">
              {eventDetails.map((detail, index) => (
                <DetailCard
                  key={detail.key}
                  detail={detail}
                  cardRef={(element) => { cardRefs.current[index] = element; }}
                />
              ))}
            </div>
            <div className="register-row" ref={registerRef}>
              <p>Ready to make something new?</p>
              <a className="register-button" href="#register">Register now <span aria-hidden="true">↗</span></a>
            </div>
          </section>

          <section className="sdg-roadmap" id="roadmap" ref={roadmapRef} aria-labelledby="roadmap-title">
            <header className="sdg-roadmap__header">
              <p className="launch-eyebrow"><span /> Edunova challenge tracks</p>
              <h2 id="roadmap-title">Event Roadmap</h2>
              <p className="sdg-round-label">Round 1</p>
              <p className="sdg-round-description">
                Explore the 17 Sustainable Development Goals and choose a challenge worth solving.
                These editable tracks are a starting point for your team&apos;s Round 1 idea.
              </p>
            </header>
            <div className="sdg-grid-wrap">
              <p className="sdg-grid-hint" aria-live="polite">
                {sdgInteractive ? 'Select a goal to reveal its description.' : 'Scroll through Round 1 to reveal the goals.'}
              </p>
              <div className={`sdg-grid${sdgInteractive ? ' sdg-grid--interactive' : ''}`}>
                {sdgGoals.map((goal, index) => (
                  <button
                    className={`sdg-card${expandedGoals[goal.id] ? ' sdg-card--expanded' : ''}`}
                    key={goal.id}
                    ref={(element) => { sdgCardRefs.current[index] = element; }}
                    style={{ '--sdg-color': goal.color }}
                    type="button"
                    aria-label={`Goal ${String(goal.id).padStart(2, '0')}: ${goal.title}. Toggle description`}
                    aria-pressed={Boolean(expandedGoals[goal.id])}
                    onPointerEnter={(event) => {
                      window.clearTimeout(rippleHideTimeoutRef.current);
                      updateRippleRegion(event.currentTarget, true);
                    }}
                    onPointerLeave={() => {
                      updateRippleRegion(sdgCardRefs.current[index], false);
                      scheduleRippleRegionClear();
                    }}
                    onClick={(event) => toggleGoalDescription(event, goal.id)}
                  >
                    <span className="sdg-card__front" aria-hidden={Boolean(expandedGoals[goal.id])}>
                      <span className="sdg-card__topline">
                        <span className="sdg-card__number">{String(goal.id).padStart(2, '0')}</span>
                        <GoalIcon goal={goal} />
                      </span>
                      <span className="sdg-card__title">{goal.title}</span>
                      <span className="sdg-card__action">Click to read more</span>
                    </span>
                    <span className="sdg-card__description" aria-hidden={!expandedGoals[goal.id]}>
                      {goal.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
          <div className="sdg-scroll-runway" aria-hidden="true" />

          <section className="round2-section" id="round-2" ref={round2Ref} aria-labelledby="round2-title">
            <header className="round2-header">
              <p className="launch-eyebrow"><span /> Edunova challenge tracks</p>
              <h2 id="round2-title">Round 2: Problem Domains</h2>
              <p className="round2-header__description">
                Turn your Round 1 ideas into focused solutions. Flip a card to explore its domain.
              </p>
              <button
                className="round2-toggle"
                type="button"
                onClick={toggleAllDomains}
                aria-label={flippedDomains.size === ROUND2_DISPLAY_DOMAINS.length ? 'Reset all domain cards' : 'Flip all domain cards'}
              >
                {flippedDomains.size === ROUND2_DISPLAY_DOMAINS.length ? 'Reset all' : 'Flip all'}
                <span aria-hidden="true">{flippedDomains.size === ROUND2_DISPLAY_DOMAINS.length ? '↺' : '✦'}</span>
              </button>
            </header>
            <div className="tarot-grid">
              {ROUND2_DISPLAY_DOMAINS.map((domain, index) => (
                <TarotFlipCard
                  key={domain.id}
                  domain={domain}
                  flipped={flippedDomains.has(domain.id)}
                  onFlip={() => toggleDomain(domain.id)}
                  cardRef={(element) => { round2CardRefs.current[index] = element; }}
                />
              ))}
            </div>
          </section>

          <Round3Sketchbook />
          <RegistrationSection />
          <EventCoordinatorVenue />

          <footer className="launch-footer">
            <span>Edunova <span className="footer-spark">✳</span> Ideas into orbit.</span>
            <a href="#top">Back to top ↑</a>
          </footer>
        </main>
      </div>

      <div className="hammer-cursor" ref={hammerCursorRef} aria-hidden="true">
        <svg viewBox="0 0 48 48" focusable="false">
          <defs>
            <linearGradient id="mjolnir-metal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f4fbff" />
              <stop offset="0.42" stopColor="#8599a8" />
              <stop offset="0.72" stopColor="#334451" />
              <stop offset="1" stopColor="#cbd9e1" />
            </linearGradient>
            <linearGradient id="mjolnir-leather" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#bd8051" />
              <stop offset="1" stopColor="#5f321e" />
            </linearGradient>
          </defs>
          <path className="hammer-handle" d="M20 24 11 38l4 4 11-15" />
          <path className="hammer-wrap" d="m14 34 5 3m-8 0 5 3m4-8 5 3" />
          <path className="hammer-head" d="m10 8 4-4h22l5 5v12l-5 5H14l-4-5z" />
          <path className="hammer-lightning" d="m10 8 4-4h22l5 5v12l-5 5H14l-4-5z" />
          <path className="hammer-bevel" d="m14 4 4 4h18l5-3M14 26l4-5m18 5-4-5M18 8v13h18V8" />
          <path className="hammer-engraving" d="m20 11 4 4-4 4m9-8-4 4 4 4" />
          <path className="hammer-strap" d="m11 38-2 5m2-3-4 1m5 1-3 3" />
        </svg>
        <svg ref={hammerSparkRef} className="hammer-spark" viewBox="0 0 32 32" focusable="false" aria-hidden="true">
          <path d="m16 1 2.2 10.1L27 5l-5.8 8.8L31 16l-9.8 2.2L27 27l-8.8-5.8L16 31l-2.2-9.8L5 27l5.8-8.8L1 16l9.8-2.2L5 5l8.8 6.1z" />
        </svg>
      </div>

    </>
  );
}
