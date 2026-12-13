import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import './Round3Sketchbook.css';

const ROUND3_SPREADS = [
  {
    id: '01',
    section: {
      eyebrow: 'THE EDUNOVA CHALLENGE',
      title: 'Three Stages. One Innovation Journey.',
      description: 'Follow the journey from choosing an SDG to presenting a technology-powered idea.'
    },
    controls: {
      previous: 'Previous spread',
      next: 'Next spread',
      edgePrevious: 'Turn to the previous spread',
      edgeNext: 'Turn to the next spread',
      navigation: 'Book navigation',
      resetLens: 'Reset lens to its dock',
      dragLens: 'Drag to magnify the page. Double-click to reset the lens.',
      goTo: 'Go to spread',
      instruction: 'Turn a page edge, swipe, or use the controls below.'
    },
    heading: 'STAGE 01: THE SDG AUCTION',
    subtitle: 'Choose the Goal. Define the Purpose.',
    footer: 'ROUND 1 // THE SDG AUCTION',
    bullets: [
      {
        label: 'EXPLORE',
        text: 'Explore all 17 United Nations Sustainable Development Goals.'
      },
      {
        label: 'BIDDING',
        text: 'Your team must strategically bid for exactly ONE SDG using the available auction credits.'
      },
      {
        label: 'FOUNDATION',
        text: 'The SDG you acquire becomes the foundation of your innovation.'
      }
    ],
    visual: {
      type: 'sdgAuction',
      title: 'A black outline United Nations emblem sits over a blended gradient of all seventeen Sustainable Development Goal colors.',
      flowLabel: 'STAGE 01: SDG AUCTION',
      flowSubtitle: 'STAGE 01 // SDG SELECTION',
      cardLabel: '17 UN SDGs → BID 1 SDG',
      card: { x: 150, y: 125, width: 320, height: 218 },
      colors: [
        '#E5243B', '#DDA63A', '#4C9F38', '#C5192D', '#FF3A21',
        '#26BDE2', '#FCC30B', '#A21942', '#FD6925', '#DD1367',
        '#FD9D24', '#BF8B2E', '#3F7E44', '#0A97D9', '#56C02B',
        '#00689D', '#19486A'
      ]
    }
  },
  {
    id: '02',
    heading: 'STAGE 02: THE TECHNOLOGY AUCTION',
    subtitle: 'Choose Your Technologies. Build Your Possibilities.',
    footer: 'ROUND 2 // THE TECHNOLOGY AUCTION',
    bullets: [
      {
        label: 'EXPLORE',
        text: 'Explore 15 technology domains spanning artificial intelligence, cybersecurity, data analytics, IoT, robotics, and more.'
      },
      {
        label: 'BIDDING',
        text: 'Bid for a minimum of TWO and a maximum of FOUR technology domains.'
      },
      {
        label: 'FOUNDATION',
        text: 'Your selected domains will become the technological foundation of your proposed solution.'
      }
    ],
    visual: {
      type: 'domainDeck',
      title: 'Four overlapping technology-domain cards fan out diagonally, with Domain 04 at the front.',
      flowLabel: 'STAGE 02: DOMAIN AUCTION',
      flowSubtitle: '15 TECHNOLOGY DOMAINS',
      caption: 'BID 2 TO 4 TECH DOMAINS',
      cardBack: '/tarot-back.png',
      cards: [
        { number: '01', x: 95, y: 140, angle: -24 },
        { number: '02', x: 165, y: 110, angle: -12 },
        { number: '03', x: 235, y: 90, angle: 4 },
        { number: '04', x: 305, y: 110, angle: 19 }
      ]
    }
  },
  {
    id: '03',
    heading: 'STAGE 03: THE INNOVATION PITCH',
    subtitle: 'Connect. Create. Convince.',
    footer: 'ROUND 3 // THE INNOVATION PITCH',
    bullets: [
      {
        label: 'FUSION',
        text: 'Combine your selected SDG and technology domains to develop an innovative solution.'
      },
      {
        label: 'PRESENT',
        text: 'Present your concept through a creative PowerPoint presentation, explaining the problem, your proposed solution, technology integration, implementation approach, and expected impact.'
      },
      {
        label: 'PROTOTYPE',
        text: 'A physical prototype is not mandatory. Your idea, creativity, technical integration, and feasibility matter.'
      }
    ],
    visual: {
      type: 'pitch',
      title: 'One colorful mystery Sustainable Development Goal and three numbered domain cards combine into an idea pitch PowerPoint.',
      flowLabel: '1 MYSTERY SDG + 2–4 MYSTERY DOMAINS',
      flowSubtitle: 'STAGE 03 // INNOVATION PITCH',
      questionMark: '?',
      plus: '+',
      outcome: ['IDEA', 'PITCH', 'PPT'],
      colors: ['#00f0ff', '#a855f7', '#f59e0b'],
      sdgCard: { x: 35, y: 125, width: 150, height: 200, label: 'MYSTERY SDG' },
      domainCards: [
        { x: 270, y: 85, number: '01' },
        { x: 270, y: 190, number: '02' },
        { x: 270, y: 295, number: '03' }
      ],
      outcomeCard: { x: 475, y: 170, width: 110, height: 110 }
    }
  }
];

const LENS_SIZE = 72;
const LENS_ROOT_SIZE = 112;
const LENS_ZOOM = 1.6;
const LENS_DOCK_OFFSET = LENS_ROOT_SIZE - LENS_SIZE / 2 + 14;

function lensBounds(size) {
  return {
    minX: LENS_SIZE / 2,
    minY: LENS_SIZE / 2,
    maxX: Math.max(LENS_SIZE / 2, size.width - LENS_DOCK_OFFSET),
    maxY: Math.max(LENS_SIZE / 2, size.height - LENS_DOCK_OFFSET)
  };
}

function lensDefaultPosition(size) {
  const bounds = lensBounds(size);
  return {
    x: clamp(size.width * 0.18, bounds.minX, bounds.maxX),
    y: clamp(size.height - LENS_DOCK_OFFSET, bounds.minY, bounds.maxY)
  };
}

function Diagram({ visual }) {
  const uid = useId().replace(/:/g, '');
  const blurId = `r3-mystery-blur-${uid}`;
  const sdgClipId = `r3-sdg-clip-${uid}`;
  const arrowId = `r3-arrow-${uid}`;

  if (visual.type === 'sdgAuction') {
    const card = visual.card;
    const centerX = card.x + card.width / 2;
    const centerY = card.y + card.height / 2;
    return (
      <svg className="r3-diagram" viewBox="0 0 620 430" role="img" aria-label={visual.title}>
        <title>{visual.title}</title>
        <defs>
          <filter id={blurId} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
          <clipPath id={sdgClipId}>
            <rect x={card.x} y={card.y} width={card.width} height={card.height} rx="20" />
          </clipPath>
        </defs>

        <text className="r3-diagram__caption" x="310" y="38" textAnchor="middle">{visual.flowLabel}</text>
        <text className="r3-diagram__subcaption" x="310" y="70" textAnchor="middle">{visual.flowSubtitle}</text>

        <g clipPath={`url(#${sdgClipId})`}>
          <g transform={`translate(${centerX} ${centerY}) scale(1.15) translate(${-centerX} ${-centerY})`} style={{ mixBlendMode: 'screen' }}>
            {visual.colors.map((color, index) => {
              const row = Math.floor(index / 5);
              const column = index % 5;
              const columnsInRow = row === 3 ? 3 : 5;
              const x = row === 3
                ? card.x + ((column + 1) * card.width) / columnsInRow
                : card.x + (column * card.width) / (columnsInRow - 1);
              const y = card.y + (row * card.height) / 3;
              return (
                <ellipse
                  key={color}
                  cx={x}
                  cy={y}
                  rx={card.width * 0.32}
                  ry={card.height * 0.46}
                  fill={color}
                  filter={`url(#${blurId})`}
                  opacity="0.88"
                />
              );
            })}
          </g>
          <rect className="r3-diagram__card r3-diagram__card--sdg" x={card.x} y={card.y} width={card.width} height={card.height} rx="20" />
        </g>

        <g className="r3-diagram__un-emblem" aria-hidden="true">
          <path d="M278 265C250 245 238 217 242 188c3-20 13-38 30-50M342 265c28-20 40-48 36-77-3-20-13-38-30-50" />
          <path d="M252 231c-12 1-19-5-22-15 12-1 20 4 25 12Zm-6-20c-11-3-16-11-15-21 11 4 17 11 17 19Zm2-21c-9-7-11-16-7-25 9 7 12 15 9 23Zm9-21c-6-9-4-18 3-25 6 10 5 18-1 25Zm11-17c-2-10 3-17 12-20 2 11-2 18-10 21ZM368 231c12 1 19-5 22-15-12-1-20 4-25 12Zm6-20c11-3 16-11 15-21-11 4-17 11-17 19Zm-2-21c9-7 11-16 7-25-9 7-12 15-9 23Zm-9-21c6-9 4-18-3-25-6 10-5 18 1 25Zm-11-17c2-10-3-17-12-20-2 11 2 18 10 21Z" />
          <circle cx={centerX} cy={211} r="42" />
          <ellipse cx={centerX} cy="211" rx="19" ry="42" />
          <ellipse cx={centerX} cy="211" rx="34" ry="42" />
          <path d="M268 211h84M274 192c22 9 50 9 72 0M274 230c22-9 50-9 72 0M282 176c17 7 39 7 56 0M282 246c17-7 39-7 56 0M278 265C294 278 326 278 342 265" />
        </g>
        <rect className="r3-diagram__sdg-label-bg" x={centerX - 126} y="299" width="252" height="30" rx="10" />
        <text className="r3-diagram__card-title r3-diagram__card-title--sdg" x={centerX} y="320" textAnchor="middle">{visual.cardLabel}</text>
      </svg>
    );
  }

  if (visual.type === 'domainDeck') {
    const cardWidth = 180;
    const cardHeight = 240;
    return (
      <svg className="r3-diagram" viewBox="0 0 620 430" role="img" aria-label={visual.title}>
        <title>{visual.title}</title>
        <defs>
          {visual.cards.map((card) => (
            <clipPath key={card.number} id={`${uid}-domain-card-${card.number}`}>
              <rect width={cardWidth} height={cardHeight} rx="13" />
            </clipPath>
          ))}
        </defs>
        <text className="r3-diagram__caption" x="310" y="38" textAnchor="middle">{visual.flowLabel}</text>
        <text className="r3-diagram__subcaption" x="310" y="70" textAnchor="middle">{visual.flowSubtitle}</text>
        <ellipse className="r3-diagram__deck-glow" cx="310" cy="230" rx="240" ry="150" />
        {visual.cards.map((card) => (
          <g
            className="r3-diagram__deck-card"
            key={card.number}
            transform={`translate(${card.x} ${card.y}) rotate(${card.angle} ${cardWidth / 2} ${cardHeight / 2})`}
          >
            <rect className="r3-diagram__deck-shadow" width={cardWidth} height={cardHeight} rx="13" />
            <image
              href={visual.cardBack}
              width={cardWidth}
              height={cardHeight}
              preserveAspectRatio="none"
              clipPath={`url(#${uid}-domain-card-${card.number})`}
            />
            <rect className="r3-diagram__deck-label" x="7" y="19" width="68" height="47" rx="7" />
            <text className="r3-diagram__deck-label-title" x="14" y="39">DOMAIN</text>
            <text className="r3-diagram__deck-label-number" x="14" y="59">{card.number}</text>
            <rect className="r3-diagram__deck-outline" width={cardWidth} height={cardHeight} rx="13" />
          </g>
        ))}
        <text className="r3-diagram__deck-caption" x="310" y="410" textAnchor="middle">{visual.caption}</text>
      </svg>
    );
  }

  const { sdgCard, domainCards, outcomeCard } = visual;
  const sdgRight = sdgCard.x + sdgCard.width;
  const domainLeft = domainCards[0].x;
  const stackCenterY = (domainCards[0].y + 37.5 + domainCards[domainCards.length - 1].y + 37.5) / 2;
  const plusCenterX = (sdgRight + domainLeft) / 2;
  const plusCenterY = (sdgCard.y + sdgCard.height / 2 + stackCenterY) / 2;
  const plusWidth = 47;
  const plusHeight = 40;
  const outcomeCenterY = outcomeCard.y + outcomeCard.height / 2;

  return (
    <svg className="r3-diagram" viewBox="0 0 620 430" role="img" aria-label={visual.title}>
      <title>{visual.title}</title>
      <defs>
        <filter id={blurId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <marker id={arrowId} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0 0 10 5 0 10z" fill="#a5f3fc" />
        </marker>
        <clipPath id={sdgClipId}>
          <rect x={sdgCard.x} y={sdgCard.y} width={sdgCard.width} height={sdgCard.height} rx="18" />
        </clipPath>
        {domainCards.map((card, index) => (
          <clipPath key={card.number} id={`${sdgClipId}-domain-${index}`}>
            <rect x={card.x} y={card.y} width="115" height="75" rx="11" />
          </clipPath>
        ))}
      </defs>

      <text className="r3-diagram__caption" x="310" y="36" textAnchor="middle">{visual.flowLabel}</text>
      <text className="r3-diagram__subcaption" x="310" y="68" textAnchor="middle">{visual.flowSubtitle}</text>

      <g className="r3-diagram__circuit r3-diagram__circuit--pitch">
        <path d={`M${sdgRight} ${plusCenterY}H${plusCenterX - plusWidth / 2}M${plusCenterX + plusWidth / 2} ${plusCenterY}H${domainLeft}`} />
        {domainCards.map((card, index) => {
          const startX = card.x + 115;
          const startY = card.y + 37.5;
          const targetY = outcomeCenterY + (index - 1) * 35;
          return (
            <path
              key={card.number}
              className="r3-diagram__pitch-arrow"
              d={`M${startX} ${startY}H${startX + 28}C${startX + 56} ${startY},${outcomeCard.x - 34} ${targetY},${outcomeCard.x} ${targetY}`}
              markerEnd={`url(#${arrowId})`}
            />
          );
        })}
      </g>

      <g clipPath={`url(#${sdgClipId})`}>
        <ellipse cx={sdgCard.x + 40} cy={sdgCard.y + 45} rx="85" ry="79" fill={visual.colors[0]} filter={`url(#${blurId})`} />
        <ellipse cx={sdgCard.x + 145} cy={sdgCard.y + 80} rx="78" ry="94" fill={visual.colors[1]} filter={`url(#${blurId})`} />
        <ellipse cx={sdgCard.x + 72} cy={sdgCard.y + sdgCard.height - 2} rx="95" ry="78" fill={visual.colors[2]} filter={`url(#${blurId})`} />
        <rect className="r3-diagram__card r3-diagram__card--mystery" x={sdgCard.x} y={sdgCard.y} width={sdgCard.width} height={sdgCard.height} rx="18" />
      </g>
      <circle className="r3-diagram__orbit" cx={sdgCard.x + sdgCard.width / 2} cy={sdgCard.y + 73} r="51" />
      <text className="r3-diagram__question" x={sdgCard.x + sdgCard.width / 2} y={sdgCard.y + 97} textAnchor="middle">{visual.questionMark}</text>
      <text className="r3-diagram__card-title" x={sdgCard.x + sdgCard.width / 2} y={sdgCard.y + 157} textAnchor="middle">{sdgCard.label}</text>

      <g className="r3-diagram__plus-badge">
        <rect x={plusCenterX - plusWidth / 2} y={plusCenterY - plusHeight / 2} width={plusWidth} height={plusHeight} rx="14" />
        <text x={plusCenterX} y={plusCenterY + 9} textAnchor="middle">{visual.plus}</text>
      </g>

      {domainCards.map((card, index) => (
        <g key={card.number}>
          <g clipPath={`url(#${sdgClipId}-domain-${index})`}>
            <ellipse cx={card.x + 23} cy={card.y + 24} rx="48" ry="35" fill={visual.colors[index % visual.colors.length]} filter={`url(#${blurId})`} />
            <ellipse cx={card.x + 100} cy={card.y + 54} rx="45" ry="35" fill={visual.colors[(index + 1) % visual.colors.length]} filter={`url(#${blurId})`} />
            <rect className="r3-diagram__card r3-diagram__card--mystery" x={card.x} y={card.y} width="115" height="75" rx="11" />
          </g>
          <text className="r3-diagram__question r3-diagram__question--small" x={card.x + 43} y={card.y + 50} textAnchor="middle">{visual.questionMark}</text>
          <text className="r3-diagram__domain-number" x={card.x + 79} y={card.y + 45} textAnchor="middle">{card.number}</text>
        </g>
      ))}

      <path
        className="r3-diagram__outcome"
        d={`M${outcomeCard.x + 15} ${outcomeCard.y}h${outcomeCard.width - 30}l15 15v${outcomeCard.height - 30}l-15 15h-${outcomeCard.width - 30}l-15-15v-${outcomeCard.height - 30}z`}
      />
      {visual.outcome.map((line, index) => (
        <text
          className="r3-diagram__outcome-text"
          key={line}
          x={outcomeCard.x + outcomeCard.width / 2}
          y={outcomeCard.y + 40 + index * 23}
          textAnchor="middle"
        >
          {line}
        </text>
      ))}
    </svg>
  );
}

function PagePanel({ spread, side, onClick }) {
  if (side === 'visual') {
    return (
      <div className="r3-book__page r3-book__page--visual" onClick={onClick}>
        <span className="r3-page__corner r3-page__corner--top" aria-hidden="true" />
        <span className="r3-page__corner r3-page__corner--bottom" aria-hidden="true" />
        <Diagram visual={spread.visual} />
        <span className="r3-page__footer">{spread.visual.flowLabel}</span>
      </div>
    );
  }

  return (
    <div className="r3-book__page r3-book__page--copy" onClick={onClick}>
      <span className="r3-page__corner r3-page__corner--top" aria-hidden="true" />
      <span className="r3-page__corner r3-page__corner--bottom" aria-hidden="true" />
      <div className="r3-page__content">
        <div className="r3-page__copy-header">
          <span className="r3-page__header-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32">
              <path d="M16 3 19 11 27 8 23 16 30 20 21 21 20 30 15 23 8 28 10 19 2 16 11 13z" />
              <circle cx="16" cy="16" r="3" />
            </svg>
          </span>
          <div className="r3-page__title-group">
            <h3>{spread.heading}</h3>
            <p className="r3-page__subtitle">{spread.subtitle}</p>
          </div>
        </div>
        <ul className="r3-page__bullets">
          {spread.bullets.map((bullet) => (
            <li key={bullet.label}>
              <span className="r3-page__bullet-label">{bullet.label}</span>
              <span>{bullet.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <span className="r3-page__footer r3-page__footer--copy">{spread.footer}</span>
    </div>
  );
}

function BookSpread({ spread, turn, turnLeafRef, lensCopy = false, edgeHandlers }) {
  const currentIndex = Number(spread.id) - 1;
  const previous = ROUND3_SPREADS[currentIndex - 1];
  const next = ROUND3_SPREADS[currentIndex + 1];
  const controlLabels = ROUND3_SPREADS[0].controls;
  const turnFrom = turn ? ROUND3_SPREADS[turn.fromIndex] : null;
  const turnTo = turn ? ROUND3_SPREADS[turn.toIndex] : null;
  const frontSide = turn?.direction === 'next' ? 'copy' : 'visual';
  const backSide = turn?.direction === 'next' ? 'visual' : 'copy';

  return (
    <div className={`r3-book__spread${lensCopy ? ' r3-book__spread--lens' : ''}`}>
      <PagePanel
        spread={spread}
        side="visual"
        onClick={!lensCopy ? (event) => edgeHandlers.onClick('previous', event) : undefined}
      />
      <PagePanel
        spread={spread}
        side="copy"
        onClick={!lensCopy ? (event) => edgeHandlers.onClick('next', event) : undefined}
      />
      {turn && !lensCopy && turnFrom && turnTo && (
        <div
          ref={turnLeafRef}
          className={`r3-book__turn-leaf r3-book__turn-leaf--${turn.direction}`}
          aria-hidden="true"
        >
          <div className="r3-book__turn-face r3-book__turn-face--front">
            <PagePanel spread={turnFrom} side={frontSide} />
          </div>
          <div className="r3-book__turn-face r3-book__turn-face--back">
            <PagePanel spread={turnTo} side={backSide} />
          </div>
        </div>
      )}
      {!lensCopy && (
        <>
          <button
            className="r3-book__edge r3-book__edge--previous"
            type="button"
            aria-label={controlLabels.edgePrevious}
            disabled={!previous || Boolean(turn)}
            onPointerDown={(event) => edgeHandlers.onPointerDown('previous', event)}
            onPointerMove={edgeHandlers.onPointerMove}
            onPointerUp={edgeHandlers.onPointerUp}
            onPointerCancel={edgeHandlers.onPointerCancel}
            onClick={(event) => edgeHandlers.onClick('previous', event)}
          />
          <button
            className="r3-book__edge r3-book__edge--next"
            type="button"
            aria-label={controlLabels.edgeNext}
            disabled={!next || Boolean(turn)}
            onPointerDown={(event) => edgeHandlers.onPointerDown('next', event)}
            onPointerMove={edgeHandlers.onPointerMove}
            onPointerUp={edgeHandlers.onPointerUp}
            onPointerCancel={edgeHandlers.onPointerCancel}
            onClick={(event) => edgeHandlers.onClick('next', event)}
          />
        </>
      )}
    </div>
  );
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export default function Round3Sketchbook() {
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [turn, setTurn] = useState(null);
  const [isStacked, setIsStacked] = useState(() => window.innerWidth < 768);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [stageOffset, setStageOffset] = useState(null);
  const [lensPosition, setLensPosition] = useState(null);
  const [lensLifted, setLensLifted] = useState(false);
  const [lensDragging, setLensDragging] = useState(false);
  const stageRef = useRef(null);
  const bookShellRef = useRef(null);
  const turnLeafRef = useRef(null);
  const turnRef = useRef(null);
  const turnLockRef = useRef(false);
  const edgeGestureRef = useRef(null);
  const suppressClickRef = useRef(false);
  const lensDragRef = useRef(false);
  const pendingTargetRef = useRef(null);

  const spread = ROUND3_SPREADS[spreadIndex];
  const { controls, section } = ROUND3_SPREADS[0];

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;

    const updateLayout = () => setIsStacked(window.innerWidth < 768);
    const measure = () => {
      const rect = stage.getBoundingClientRect();
      const shellRect = bookShellRef.current?.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      const bounds = lensBounds({ width, height });
      const defaultPosition = lensDefaultPosition({ width, height });
      setStageSize({ width, height });
      if (shellRect) {
        setStageOffset({ left: rect.left - shellRect.left, top: rect.top - shellRect.top });
      }
      setLensPosition((current) => ({
        x: clamp(current?.x ?? defaultPosition.x, bounds.minX, bounds.maxX),
        y: clamp(current?.y ?? defaultPosition.y, bounds.minY, bounds.maxY)
      }));
    };

    measure();
    window.addEventListener('resize', updateLayout);
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resizeObserver?.observe(stage);
    if (bookShellRef.current) resizeObserver?.observe(bookShellRef.current);
    window.addEventListener('resize', measure);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('resize', updateLayout);
    };
  }, []);

  useEffect(() => {
    if (!lensLifted) return undefined;
    const handleScroll = () => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) {
        setLensLifted(false);
        setLensDragging(false);
        lensDragRef.current = false;
        const bounds = lensBounds(stageSize);
        setLensPosition({ x: bounds.maxX, y: bounds.maxY });
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lensLifted, stageSize]);

  useLayoutEffect(() => {
    if (!turn || turn.mode === 'dragging') return undefined;
    const leaf = turnLeafRef.current;
    if (!leaf) return undefined;

    const directionSign = turn.direction === 'next' ? -1 : 1;
    const destinationRotation = directionSign * 180;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = prefersReducedMotion ? 0.01 : Math.max(0.24, 0.92 * (1 - (turn.progress || 0)));
    const tween = gsap.to(leaf, {
      rotationY: destinationRotation,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        const progress = Math.abs(Number(gsap.getProperty(leaf, 'rotationY'))) / 180;
        leaf.style.setProperty('--curl-progress', String(Math.sin(progress * Math.PI)));
      },
      onComplete: () => {
        const completedIndex = turn.toIndex;
        turnRef.current = null;
        turnLockRef.current = false;
        setSpreadIndex(completedIndex);
        setTurn(null);

        const target = pendingTargetRef.current;
        if (target !== null && target !== completedIndex) {
          const direction = target > completedIndex ? 'next' : 'previous';
          window.requestAnimationFrame(() => startTurn(direction, completedIndex));
        } else {
          pendingTargetRef.current = null;
        }
      }
    });
    return () => tween.kill();
  }, [turn]);

  const startTurn = (direction, fromIndex = spreadIndex) => {
    if (turnLockRef.current) return;
    const toIndex = fromIndex + (direction === 'next' ? 1 : -1);
    if (toIndex < 0 || toIndex >= ROUND3_SPREADS.length) return;

    turnLockRef.current = true;
    const nextTurn = { direction, fromIndex, toIndex, mode: 'animating', progress: 0 };
    turnRef.current = nextTurn;
    setTurn(nextTurn);
  };

  const navigateTo = (targetIndex) => {
    if (targetIndex === spreadIndex && !turnLockRef.current) return;
    pendingTargetRef.current = targetIndex;
    if (!turnLockRef.current) {
      startTurn(targetIndex > spreadIndex ? 'next' : 'previous', spreadIndex);
    }
  };

  const edgeHandlers = {
    onPointerDown: (direction, event) => {
      if (turnLockRef.current || !event.isPrimary || event.button !== 0) return;
      const toIndex = spreadIndex + (direction === 'next' ? 1 : -1);
      if (toIndex < 0 || toIndex >= ROUND3_SPREADS.length) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const gesture = { direction, fromIndex: spreadIndex, toIndex, startX: event.clientX, progress: 0, moved: false };
      edgeGestureRef.current = gesture;
      turnLockRef.current = true;
      turnRef.current = { ...gesture, mode: 'dragging' };
      setTurn(turnRef.current);
    },
    onPointerMove: (event) => {
      const gesture = edgeGestureRef.current;
      const leaf = turnLeafRef.current;
      if (!gesture || !leaf) return;
      const distance = event.clientX - gesture.startX;
      const distanceTowardTurn = gesture.direction === 'next' ? -distance : distance;
      gesture.progress = clamp(distanceTowardTurn / Math.max(stageSize.width / 2, 1), 0, 1);
      if (Math.abs(distance) > 6) gesture.moved = true;
      const rotationSign = gesture.direction === 'next' ? -1 : 1;
      gsap.set(leaf, { rotationY: rotationSign * 180 * gesture.progress });
      leaf.style.setProperty('--curl-progress', String(Math.sin(gesture.progress * Math.PI)));
    },
    onPointerUp: () => {
      const gesture = edgeGestureRef.current;
      if (!gesture) return;
      edgeGestureRef.current = null;

      if (!gesture.moved) {
        turnRef.current = null;
        turnLockRef.current = false;
        setTurn(null);
        return;
      }

      suppressClickRef.current = true;
      window.setTimeout(() => { suppressClickRef.current = false; }, 0);
      if (gesture.progress >= 0.22) {
        const nextTurn = { ...gesture, mode: 'animating' };
        turnRef.current = nextTurn;
        setTurn(nextTurn);
      } else {
        const leaf = turnLeafRef.current;
        if (!leaf) {
          turnLockRef.current = false;
          setTurn(null);
          return;
        }
        gsap.to(leaf, {
          rotationY: 0,
          duration: 0.32,
          ease: 'power2.out',
          onComplete: () => {
            turnRef.current = null;
            turnLockRef.current = false;
            setTurn(null);
          }
        });
      }
    },
    onPointerCancel: () => {
      const leaf = turnLeafRef.current;
      edgeGestureRef.current = null;
      if (!leaf) {
        turnRef.current = null;
        turnLockRef.current = false;
        setTurn(null);
        return;
      }
      gsap.to(leaf, {
        rotationY: 0,
        duration: 0.25,
        onComplete: () => {
          turnRef.current = null;
          turnLockRef.current = false;
          setTurn(null);
        }
      });
    },
    onClick: (direction, event) => {
      event.stopPropagation();
      if (suppressClickRef.current) {
        event.preventDefault();
        suppressClickRef.current = false;
        return;
      }
      startTurn(direction);
    }
  };

  const handleStageClick = (event) => {
    if (
      turnLockRef.current
      || event.target.closest('.r3-book__edge, button, a, [role="button"]')
    ) return;
    const rect = event.currentTarget.getBoundingClientRect();
    startTurn(event.clientX >= rect.left + rect.width / 2 ? 'next' : 'previous');
  };

  const handleLensPointerDown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    lensDragRef.current = true;
    setLensLifted(true);
    setLensDragging(true);
  };

  const handleLensPointerMove = (event) => {
    if (!lensDragRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const bounds = lensBounds({ width: rect.width, height: rect.height });
    setLensPosition({
      x: clamp(event.clientX - rect.left, bounds.minX, bounds.maxX),
      y: clamp(event.clientY - rect.top, bounds.minY, bounds.maxY)
    });
  };

  const handleLensPointerUp = () => {
    lensDragRef.current = false;
    setLensDragging(false);
  };

  const resetLens = () => {
    if (!stageSize.width || !stageSize.height) return;
    setLensPosition(lensDefaultPosition(stageSize));
    setLensLifted(false);
  };

  const dockBounds = stageSize.width > 0 ? lensBounds(stageSize) : null;
  const magnifiedPosition = lensLifted
    ? lensPosition
    : dockBounds
      ? { x: dockBounds.maxX, y: dockBounds.maxY }
      : lensPosition;
  const lensCopyStyle = magnifiedPosition ? {
    width: `${stageSize.width}px`,
    height: `${stageSize.height}px`,
    left: `${LENS_SIZE / 2 - magnifiedPosition.x * LENS_ZOOM}px`,
    top: `${LENS_SIZE / 2 - magnifiedPosition.y * LENS_ZOOM}px`,
    transform: `scale(${LENS_ZOOM})`
  } : undefined;
  const lensFixedStyle = lensPosition && stageOffset ? {
    left: `${stageOffset.left + lensPosition.x - LENS_ROOT_SIZE / 2}px`,
    top: `${stageOffset.top + lensPosition.y - LENS_ROOT_SIZE / 2}px`
  } : undefined;

  return (
    <section className={`round3-sketchbook${isStacked ? ' round3-sketchbook--stacked' : ''}`} id="round-3" aria-labelledby="round3-title">
      <header className="round3-sketchbook__header">
        <p className="round3-sketchbook__eyebrow">{section.eyebrow}</p>
        <h2 id="round3-title">{section.title}</h2>
        <p>{section.description}</p>
      </header>

      <div className="r3-book-shell" ref={bookShellRef}>
        <div className="r3-book-stage" ref={stageRef} onClick={handleStageClick}>
          <div className="r3-book-stage__pages">
            <BookSpread
              spread={spread}
              turn={turn}
              turnLeafRef={turnLeafRef}
              edgeHandlers={edgeHandlers}
            />
          </div>
        </div>
        {lensPosition && stageSize.width > 0 && (
          <button
            className={`r3-magnifier${lensLifted ? ' r3-magnifier--lifted' : ''}${lensDragging ? ' r3-magnifier--dragging' : ''}`}
            style={lensFixedStyle}
            type="button"
            aria-label={controls.dragLens}
            onPointerDown={handleLensPointerDown}
            onPointerMove={handleLensPointerMove}
            onPointerUp={handleLensPointerUp}
            onPointerCancel={handleLensPointerUp}
            onClick={() => setLensLifted(true)}
            onDoubleClick={resetLens}
            onKeyDown={(event) => {
              if (event.key === 'Escape') resetLens();
            }}
          >
            <span className="r3-magnifier__lens" aria-hidden="true">
              <span className="r3-magnifier__copy" style={lensCopyStyle}>
                <span className="r3-book-stage r3-book-stage--magnified">
                  <BookSpread spread={spread} lensCopy />
                </span>
              </span>
              <span className="r3-magnifier__refraction" />
            </span>
            <svg className="r3-magnifier__handle" viewBox="0 0 84 84" aria-hidden="true">
              <path className="r3-magnifier__handle-shadow" d="m28 28 32 32" />
              <path className="r3-magnifier__handle-metal" d="m28 28 32 32" />
              <path className="r3-magnifier__handle-grip" d="m34 34 20 20" />
              <path className="r3-magnifier__handle-cap" d="m58 58 5 5" />
            </svg>
            <span className="r3-magnifier__glint" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="r3-book-controls" aria-label={controls.navigation}>
        <button
          className="r3-book-controls__arrow"
          type="button"
          aria-label={controls.previous}
          disabled={spreadIndex === 0 || Boolean(turn)}
          onClick={() => startTurn('previous')}
        >
          <span aria-hidden="true">←</span> <span>{controls.previous}</span>
        </button>
        <div className="r3-book-controls__pagination">
          <span className="r3-book-controls__count">{String(spreadIndex + 1).padStart(2, '0')} / {String(ROUND3_SPREADS.length).padStart(2, '0')}</span>
          <div className="r3-book-controls__dots">
            {ROUND3_SPREADS.map((item, index) => (
              <button
                key={item.id}
                className={`r3-book-controls__dot${index === spreadIndex ? ' is-active' : ''}`}
                type="button"
                aria-label={`${controls.goTo} ${item.id}`}
                aria-current={index === spreadIndex ? 'page' : undefined}
                disabled={Boolean(turn)}
                onClick={() => navigateTo(index)}
              />
            ))}
          </div>
        </div>
        <button
          className="r3-book-controls__arrow r3-book-controls__arrow--next"
          type="button"
          aria-label={controls.next}
          disabled={spreadIndex === ROUND3_SPREADS.length - 1 || Boolean(turn)}
          onClick={() => startTurn('next')}
        >
          <span>{controls.next}</span> <span aria-hidden="true">→</span>
        </button>
        <div className="r3-book-controls__lens-dock" role="group" aria-label="Magnifier controls">
          <button
            className="r3-lens-reset"
            type="button"
            aria-label="Reset Lens"
            onClick={resetLens}
          >
            Reset Lens
          </button>
        </div>
      </nav>
      <p className="r3-book-instruction">{controls.instruction}</p>
    </section>
  );
}
