import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import './TarotFlipCard.css';

const BASE_URL = import.meta.env.BASE_URL;

export default function TarotFlipCard({ domain, flipped, onFlip, cardRef }) {
  const rootRef = useRef(null);
  const sceneRef = useRef(null);
  const previousFlipRef = useRef(flipped);

  useEffect(() => {
    if (previousFlipRef.current === flipped) return undefined;
    previousFlipRef.current = flipped;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 0.01 : 0.78;
    const flipTween = gsap.to(sceneRef.current, {
      rotationY: flipped ? 180 : 0,
      duration,
      ease: 'power3.inOut',
      overwrite: 'auto'
    });
    const glowTween = gsap.fromTo(rootRef.current, {
      filter: 'drop-shadow(0 0 24px rgba(145, 226, 255, 0.9))'
    }, {
      filter: 'drop-shadow(0 0 6px rgba(91, 190, 255, 0.24))',
      duration: reducedMotion ? 0.01 : 0.7,
      ease: 'power2.out',
      overwrite: 'auto'
    });

    return () => {
      flipTween.kill();
      glowTween.kill();
    };
  }, [flipped]);

  const handlePointerMove = (event) => {
    if (event.pointerType === 'touch') return;
    const card = rootRef.current;
    const bounds = card.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    gsap.to(card, {
      rotationX: -y * 22,
      rotationY: x * 22,
      scale: 1.03,
      duration: 0.2,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  };

  const handlePointerLeave = () => {
    gsap.to(rootRef.current, {
      rotationX: 0,
      rotationY: 0,
      scale: 1,
      duration: 0.45,
      ease: 'elastic.out(1, 0.55)',
      overwrite: 'auto'
    });
  };

  return (
    <button
      ref={(element) => {
        rootRef.current = element;
        if (typeof cardRef === 'function') cardRef(element);
      }}
      className="tarot-card"
      type="button"
      aria-label={`${flipped ? 'Hide' : 'Show'} details for ${domain.title}`}
      aria-pressed={flipped}
      onClick={onFlip}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <span className="tarot-card__aura" aria-hidden="true" />
      <span className="tarot-card__scene" ref={sceneRef}>
        <span className="tarot-card__face tarot-card__face--back" aria-hidden={flipped}>
          <img src={`${BASE_URL}tarot-back.png`} alt="" draggable="false" />
        </span>
        <span className="tarot-card__face tarot-card__face--front" aria-hidden={!flipped}>
          <img src={`${BASE_URL}tarot-front.png`} alt="" draggable="false" />
          <span className="tarot-card__details">
            <span className="tarot-card__number">{domain.number}</span>
            <span className="tarot-card__title">{domain.title}</span>
            <span className="tarot-card__tagline">{domain.tagline}</span>
            {domain.domains ? (
              <span className="tarot-card__domain-list">
                {domain.domains.map((item) => (
                  <span key={item.id}><b>{item.number}</b> {item.title}</span>
                ))}
              </span>
            ) : (
              <span className="tarot-card__description">{domain.description}</span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
