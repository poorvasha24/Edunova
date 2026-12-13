import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import LaserFlow from './LaserFlow.jsx';
import CircularGallery from './CircularGallery.jsx';
import './EventCoordinatorVenue.css';

gsap.registerPlugin(ScrollTrigger);

const COORDINATORS = [
  {
    number: '01',
    name: 'Coordinator 01',
    fullName: 'Coordinator 01',
    role: 'Event Operations',
    phone: '+91 00000 00000',
    phoneHref: 'tel:+910000000000',
    email: 'coordinator01@edunova.example',
    emailHref: 'mailto:coordinator01@edunova.example',
    image: '',
    color: '#B7DFD2'
  },
  {
    number: '02',
    name: 'Coordinator 02',
    fullName: 'Coordinator 02',
    role: 'Program & Logistics',
    phone: '+91 00000 00000',
    phoneHref: 'tel:+910000000000',
    email: 'coordinator02@edunova.example',
    emailHref: 'mailto:coordinator02@edunova.example',
    image: '',
    color: '#D8CEF0'
  },
  {
    number: '03',
    name: 'Coordinator 03',
    fullName: 'Coordinator 03',
    role: 'Student Relations',
    phone: '+91 00000 00000',
    phoneHref: 'tel:+910000000000',
    email: 'coordinator03@edunova.example',
    emailHref: 'mailto:coordinator03@edunova.example',
    image: '',
    color: '#EED3C5'
  },
  {
    number: '04',
    name: 'Coordinator 04',
    fullName: 'Coordinator 04',
    role: 'Technical Support',
    phone: '+91 00000 00000',
    phoneHref: 'tel:+910000000000',
    email: 'coordinator04@edunova.example',
    emailHref: 'mailto:coordinator04@edunova.example',
    image: '',
    color: '#F3E7B8'
  },
  {
    number: '05',
    name: 'Coordinator 05',
    fullName: 'Coordinator 05',
    role: 'Registrations',
    phone: '+91 00000 00000',
    phoneHref: 'tel:+910000000000',
    email: 'coordinator05@edunova.example',
    emailHref: 'mailto:coordinator05@edunova.example',
    image: '',
    color: '#CBE3F2'
  },
  {
    number: '06',
    name: 'Coordinator 06',
    fullName: 'Coordinator 06',
    role: 'Venue & Hospitality',
    phone: '+91 00000 00000',
    phoneHref: 'tel:+910000000000',
    email: 'coordinator06@edunova.example',
    emailHref: 'mailto:coordinator06@edunova.example',
    image: '',
    color: '#E4C5D3'
  }
];

const VENUE = {
  name: 'Sri Sairam Engineering College',
  address: 'Sai Leo Nagar, West Tambaram, Chennai, Tamil Nadu 600044',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Sri+Sairam+Engineering+College+Sai+Leo+Nagar+West+Tambaram+Chennai',
  embedUrl: 'https://www.google.com/maps?q=Sri%20Sairam%20Engineering%20College,%20Sai%20Leo%20Nagar,%20West%20Tambaram,%20Chennai,%20Tamil%20Nadu%20600044&output=embed'
};

const COORDINATOR_GALLERY_ITEMS = COORDINATORS.map((coordinator) => ({
  image: coordinator.image,
  text: coordinator.name,
  alt: `${coordinator.name}, ${coordinator.role}`
}));

export default function EventCoordinatorVenue() {
  const sectionRef = useRef(null);
  const venueBoxRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeCoordinator = COORDINATORS[activeIndex];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    const context = gsap.context(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.set(section.querySelectorAll('.coordinator-gallery-stage'), {
          autoAlpha: 1,
          y: 0,
          clipPath: 'inset(0% 0 0 0)'
        });
        return;
      }

      gsap.fromTo(section.querySelectorAll('.coordinator-gallery-stage'), {
        autoAlpha: 0,
        y: 190,
        clipPath: 'inset(100% 0 0 0)'
      }, {
        autoAlpha: 1,
        y: 0,
        clipPath: 'inset(0% 0 0 0)',
        duration: 0.9,
        stagger: 0.09,
        ease: 'power4.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 78%',
          once: true
        }
      });

      gsap.fromTo(section.querySelector('.coordinator-divider__line'), {
        scaleX: 0,
        transformOrigin: 'left center'
      }, {
        scaleX: 1,
        duration: 0.85,
        ease: 'power3.inOut',
        scrollTrigger: {
          trigger: section.querySelector('.coordinator-divider'),
          start: 'top 88%',
          once: true
        }
      });
    }, section);

    return () => context.revert();
  }, []);

  return (
    <div ref={sectionRef}>
      <section className="coordinator-section" id="coordinators" aria-labelledby="coordinator-title">
        <header className="coordinator-section__header">
          <p className="coordinator-section__eyebrow">THE PEOPLE BEHIND EDUNOVA</p>
          <h2 id="coordinator-title">Event Coordinators</h2>
          <p>Meet the six coordinators guiding the event. Select a card to explore their details.</p>
        </header>

        <div className="coordinator-gallery-stage" aria-label="Event coordinator gallery">
          <CircularGallery
            items={COORDINATOR_GALLERY_ITEMS}
            bend={3}
            textColor="#8C9EFF"
            borderRadius={0.05}
            scrollEase={0.05}
            itemAspect={0.78}
            itemSize={1}
            showTitles
            openOnClick={false}
            intro
            onItemClick={(item, index) => setActiveIndex(index)}
            onActiveChange={setActiveIndex}
          />
        </div>

        <div className="coordinator-gallery__details" aria-live="polite">
          <p>COORDINATOR {activeCoordinator.number}</p>
          <h3>{activeCoordinator.fullName}</h3>
          <a href={activeCoordinator.phoneHref}>{activeCoordinator.phone}</a>
          <a href={activeCoordinator.emailHref}>{activeCoordinator.email}</a>
        </div>
      </section>

      <div className="coordinator-divider" aria-hidden="true">
        <span className="coordinator-divider__line" />
      </div>

      <section className="venue-section" id="venue" aria-labelledby="venue-title">
        <div className="venue-flow-stage">
          <LaserFlow
            surfaceRef={venueBoxRef}
            beamPosition={0.6}
            color="#3847ff"
            intensity={1.25}
            beamWidth={0.75}
            flare={1.35}
            spread={1.5}
            spill={1}
            fog={0.12}
            dust={1.2}
            mouseInteraction
          />
          <header className="venue-section__header">
            <p className="coordinator-section__eyebrow">FIND YOUR WAY</p>
            <h2 id="venue-title">Venue &amp; Location</h2>
          </header>
          <div className="venue-box" ref={venueBoxRef}>
            <div className="venue-box__details">
              <h3>{VENUE.name}</h3>
              <p className="venue-box__address">{VENUE.address}</p>
              <a
                className="venue-box__maps-link"
                href={VENUE.mapsUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open in Maps <span aria-hidden="true">↗</span>
              </a>
            </div>

            <div className="venue-box__map">
              <iframe
                title="Google Maps view of Edunova Hackathon venue"
                src={VENUE.embedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
