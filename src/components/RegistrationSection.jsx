import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DarkSoulsHoloCard } from '../shaders/dark-souls-holo-card/DarkSoulsHoloCard';
import './RegistrationSection.css';

const GOOGLE_SHEETS_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbzQHnfzKPIB6iP8kV8NJNb5ynvngeFIbUqS8iV06XeYsrO3a2sLXZ2PGdO76F_37tLLZQ/exec';

gsap.registerPlugin(ScrollTrigger);

const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Other'];

function validate(values) {
  const errors = {};

  if (!values.name.trim()) errors.name = 'Enter the team lead name.';
  if (!YEAR_OPTIONS.includes(values.year)) errors.year = 'Select your year of study.';
  if (!values.department.trim()) errors.department = 'Enter your department.';
  if (!values.section.trim()) errors.section = 'Enter your section.';
  if (!values.college.trim()) errors.college = 'Enter your college name.';
  if (!/^\d{10}$/.test(values.phone)) errors.phone = 'Enter a valid 10-digit phone number.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  return errors;
}

function timestampDetails(value) {
  if (value === undefined || value === null || value === '') return null;

  const raw = String(value);
  const milliseconds = Number(value);
  const date = Number.isFinite(milliseconds) && milliseconds > 0
    ? new Date(milliseconds)
    : new Date(raw);

  return {
    raw,
    isMilliseconds: Number.isFinite(milliseconds) && milliseconds > 0,
    formatted: Number.isNaN(date.getTime()) ? null : date.toLocaleString()
  };
}

function RegistrationField({ id, label, error, className = '', ...inputProps }) {
  const { as, ...fieldProps } = inputProps;
  const errorId = `${id}-error`;

  return (
    <div className={`registration-field ${className}`}>
      <label htmlFor={id}>{label}<span aria-hidden="true"> *</span></label>
      {as === 'select' ? (
        <select
          {...fieldProps}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        >
          <option value="">Select year of study</option>
          {YEAR_OPTIONS.map((year) => <option key={year} value={year}>{year}</option>)}
        </select>
      ) : (
        <input
          {...fieldProps}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        />
      )}
      {error && <span className="registration-field__error" id={errorId}>{error}</span>}
    </div>
  );
}

export default function RegistrationSection() {
  const sectionRef = useRef(null);
  const formCardRef = useRef(null);
  const [values, setValues] = useState({
    name: '',
    year: '',
    department: '',
    section: '',
    college: '',
    phone: '',
    email: ''
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    const cards = section.querySelectorAll('.registration-card');
    const context = gsap.context(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.set(cards, { autoAlpha: 1, y: 0 });
        return;
      }

      gsap.fromTo(cards, { autoAlpha: 0, y: 22 }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.65,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 82%',
          once: true
        }
      });
    }, section);

    return () => context.revert();
  }, []);

  const handleRegisterCtaClick = () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    formCardRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start'
    });
    const nameInput = document.getElementById('registration-name');
    if (nameInput && status !== 'success') {
      window.setTimeout(() => {
        nameInput.focus({ preventScroll: true });
      }, prefersReducedMotion ? 0 : 420);
    }
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
    if (status === 'duplicate' || status === 'error') setStatus('idle');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!GOOGLE_SHEETS_WEBAPP_URL || GOOGLE_SHEETS_WEBAPP_URL.includes('PASTE')) {
      setStatus('error');
      return;
    }

    const payload = {
      name: values.name.trim(),
      year: values.year,
      department: values.department.trim(),
      section: values.section.trim(),
      college: values.college.trim(),
      phone: values.phone,
      email: values.email.trim()
    };

    setStatus('loading');
    let response;
    let result;
    try {
      response = await fetch(GOOGLE_SHEETS_WEBAPP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const responseText = await response.text();
      result = JSON.parse(responseText);
    } catch (error) {
      console.error('Team registration request failed.', error);
      setStatus('error');
      return;
    }

    if (!response.ok || !result || typeof result !== 'object') {
      setStatus('error');
      return;
    }
    if (result.status === 'duplicate') {
      setStatus('duplicate');
      return;
    }
    if (result.status !== 'success') {
      setStatus('error');
      return;
    }

    const returnedTimestamp = result.fcfsTimestamp
      ?? result.timestamp
      ?? result.timestampMs
      ?? result.fcfs_timestamp;
    setConfirmation({
      values: payload,
      timestamp: timestampDetails(returnedTimestamp)
    });
    setStatus('success');
  };

  return (
    <section
      className="registration-section"
      id="register"
      ref={sectionRef}
      aria-labelledby="registration-title"
    >
      <header className="registration-section__header">
        <p className="registration-section__eyebrow">YOUR NEXT STEP</p>
        <h2 id="registration-title">Register Your Team</h2>
        <p>First-Come, First-Served Registration — Only the Team Lead needs to register.</p>
      </header>

      <div className="registration-holo-showcase">
        <DarkSoulsHoloCard
          variant="ashen-one"
          onRegisterClick={handleRegisterCtaClick}
          registerLabel="Register Now"
        />
      </div>

      <div className="registration-section__grid">
        <article className="registration-card registration-rules" aria-labelledby="registration-rules-title">
          <div className="registration-card__heading">
            <span className="registration-card__kicker">BEFORE YOU BEGIN</span>
            <h3 id="registration-rules-title">Registration &amp; Fee Process</h3>
            <p>Three simple steps for your team lead.</p>
          </div>
          <ol className="registration-rules__list">
            <li>
              <span className="registration-rules__number">01</span>
              <div>
                <h4>Team Lead Only <span>(First-Come, First-Served)</span></h4>
                <p>Only one member—the Team Lead—should submit this form for the entire team. Slots are strictly allocated on a First-Come, First-Served (FCFS) basis.</p>
              </div>
            </li>
            <li>
              <span className="registration-rules__number">02</span>
              <div>
                <h4>Shortlisting &amp; Confirmation</h4>
                <p>Once your team entry is reviewed and selected, you will receive official confirmation details along with the payment QR code.</p>
              </div>
            </li>
            <li>
              <span className="registration-rules__number">03</span>
              <div>
                <h4>Registration Fee <span>(₹100 Only After Selection)</span></h4>
                <p>Selected teams complete their confirmation by paying ₹100 via the payment QR code. No upfront payment is required during website registration.</p>
              </div>
            </li>
          </ol>
          <p className="registration-rules__note"><span aria-hidden="true">✦</span> Register once per team, using the Team Lead&apos;s contact details.</p>
        </article>

        <article
          className="registration-card registration-form-card"
          ref={formCardRef}
          aria-labelledby="registration-form-title"
        >
          {status === 'success' && confirmation ? (
            <div className="registration-confirmation" role="status">
              <span className="registration-confirmation__icon" aria-hidden="true">✓</span>
              <p className="registration-card__kicker">SUBMISSION RECEIVED</p>
              <h3 id="registration-form-title">You&apos;re on the list.</h3>
              <p className="registration-confirmation__intro">Your team lead registration has been received.</p>
              <dl className="registration-confirmation__details">
                <div><dt>Team Lead</dt><dd>{confirmation.values.name}</dd></div>
                <div><dt>Year</dt><dd>{confirmation.values.year}</dd></div>
                <div><dt>Department</dt><dd>{confirmation.values.department}</dd></div>
                <div><dt>Section</dt><dd>{confirmation.values.section}</dd></div>
                <div><dt>College</dt><dd>{confirmation.values.college}</dd></div>
                <div><dt>Phone</dt><dd>{confirmation.values.phone}</dd></div>
                <div><dt>Email</dt><dd>{confirmation.values.email}</dd></div>
              </dl>
              <div className="registration-confirmation__timestamp">
                <span>FCFS timestamp</span>
                {confirmation.timestamp ? (
                  <>
                    {confirmation.timestamp.formatted && <strong>{confirmation.timestamp.formatted}</strong>}
                    <code>{confirmation.timestamp.raw}{confirmation.timestamp.isMilliseconds ? ' ms' : ''}</code>
                  </>
                ) : (
                  <strong>Timestamp was not provided by the registration service.</strong>
                )}
              </div>
              <p className="registration-confirmation__reminder">
                If selected, payment QR details and confirmation instructions will be shared via email/WhatsApp.
              </p>
            </div>
          ) : (
            <>
              <div className="registration-card__heading">
                <span className="registration-card__kicker">TEAM LEAD DETAILS</span>
                <h3 id="registration-form-title">Register your team</h3>
                <p>One form per team. All fields are required.</p>
              </div>

              {status === 'duplicate' && (
                <p className="registration-alert registration-alert--duplicate" role="alert">
                  This email or phone number is already registered for Edunova.
                </p>
              )}
              {status === 'error' && (
                <p className="registration-alert registration-alert--error" role="alert">
                  We couldn&apos;t complete your registration right now. Please try again in a moment.
                </p>
              )}

              <form className="registration-form" onSubmit={handleSubmit} noValidate>
                <RegistrationField
                  id="registration-name"
                  name="name"
                  label="Team Lead Name"
                  type="text"
                  autoComplete="name"
                  value={values.name}
                  onChange={handleChange}
                  error={errors.name}
                  required
                />
                <RegistrationField
                  id="registration-year"
                  name="year"
                  label="Year of Study"
                  as="select"
                  value={values.year}
                  onChange={handleChange}
                  error={errors.year}
                  required
                />
                <RegistrationField
                  id="registration-department"
                  name="department"
                  label="Department"
                  type="text"
                  placeholder="e.g., CSE, ECE, IT, AI&DS"
                  value={values.department}
                  onChange={handleChange}
                  error={errors.department}
                  required
                />
                <RegistrationField
                  id="registration-section"
                  name="section"
                  label="Section"
                  type="text"
                  placeholder="e.g., A, B, C"
                  value={values.section}
                  onChange={handleChange}
                  error={errors.section}
                  required
                />
                <RegistrationField
                  id="registration-college"
                  name="college"
                  label="College Name"
                  type="text"
                  autoComplete="organization"
                  value={values.college}
                  onChange={handleChange}
                  error={errors.college}
                  required
                />
                <RegistrationField
                  id="registration-phone"
                  name="phone"
                  label="Phone Number"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  placeholder="10-digit number"
                  value={values.phone}
                  onChange={handleChange}
                  error={errors.phone}
                  required
                />
                <RegistrationField
                  id="registration-email"
                  name="email"
                  label="Email Address"
                  type="email"
                  autoComplete="email"
                  className="registration-field--wide"
                  value={values.email}
                  onChange={handleChange}
                  error={errors.email}
                  required
                />
                <button className="registration-submit" type="submit" disabled={status === 'loading'}>
                  {status === 'loading' ? (
                    <>
                      <span className="registration-submit__spinner" aria-hidden="true" />
                      Registering Team...
                    </>
                  ) : (
                    <>Submit Team Registration <span aria-hidden="true">↗</span></>
                  )}
                </button>
              </form>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
