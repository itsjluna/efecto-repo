import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail, Phone, Send, X } from 'lucide-react';
import { useAudio } from '../components/AudioProvider';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import LanguageToggle from '../components/LanguageToggle';
import StatusModal from '../components/StatusModal';
import './Landing.css';

const emitWavePreview = (route) => {
  window.dispatchEvent(new CustomEvent('efecto:wave-preview', { detail: { route } }));
};

const Landing = () => {
  const { playHoverChime, playClickPulse, playSuccessTrill } = useAudio();
  const { lang, t } = useLanguage();
  const { sectionSettings, globalSettings } = useContent();
  const landingOverrides = sectionSettings.landing || {};

  const brandName = landingOverrides.brandName || t.landing.brandName;
  const brandSubtitle = pickLocalized(landingOverrides.brandSubtitle, lang, t.landing.brandSubtitle);
  const menuTitle = pickLocalized(landingOverrides.menuTitle, lang, t.landing.menuTitle);
  const formTitle = pickLocalized(landingOverrides.formTitle, lang, t.landing.formTitle);
  const formSubtitle = pickLocalized(landingOverrides.formSubtitle, lang, t.landing.formSubtitle);
  const contactTrigger = pickLocalized(landingOverrides.formTitle, lang, t.landing.contactTrigger);

  const [contactValue, setContactValue] = useState('');
  const [status, setStatus] = useState('idle');
  const [isContactOpen, setIsContactOpen] = useState(false);
  const menuLinkRefs = useRef([]);

  const menuSections = [
    { to: '/portfolio', label: t.landing.archiveBtn },
    { to: '/photography', label: t.landing.photographyBtn },
    { to: '/marketing', label: t.landing.marketingBtn },
    { to: '/development', label: t.landing.developmentBtn },
  ];

  // Reset wave preview on unmount
  useEffect(() => {
    return () => emitWavePreview(null);
  }, []);

  const handleMenuKeyDown = (event, index) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (index + 1) % menuSections.length;
      menuLinkRefs.current[next]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (index - 1 + menuSections.length) % menuSections.length;
      menuLinkRefs.current[prev]?.focus();
    }
  };

  // Close drawer with Escape key and lock body scroll while open
  useEffect(() => {
    if (!isContactOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsContactOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isContactOpen]);

  const toggleContactDrawer = () => {
    playClickPulse();
    setIsContactOpen((prev) => !prev);
  };

  const closeContactDrawer = () => {
    playClickPulse();
    setIsContactOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = contactValue.trim();
    if (!trimmed) return;

    setStatus('loading');
    playClickPulse();

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          contact: trimmed,
          type: 'Quick Callback Request',
        }),
      });

      if (!response.ok) throw new Error('Failed to send message');

      setStatus('success');
      playSuccessTrill();
      setContactValue('');
      setIsContactOpen(false);
      setTimeout(() => setStatus('idle'), 5000);
    } catch (error) {
      console.error(error);
      setStatus('error');
      setTimeout(() => setStatus('idle'), 5000);
    }
  };

  return (
    <>
      <StatusModal
        status={status}
        successMsg={t.contact.successMsg}
        errorMsg={t.contact.errorMsg}
      />

      <div className="landing-container">
        <div className="landing-shell">
          {/* Top Bar: Language + Sound Switcher (left) | EFECTO + AGENCY Subtitle (right) */}
          <header className="landing-topbar">
            <div className="landing-topbar-left">
              <LanguageToggle variant="glass" showAudio />
            </div>

            <div className="landing-brand" aria-label="Efecto Agency">
              <span className="landing-brand-logo">{brandName}</span>
              <span className="landing-brand-subtitle">{brandSubtitle}</span>
            </div>
          </header>

          {/* Main Menu Space: SEE BEYOND + 4 Animated Pills */}
          <main className="landing-main">
            <section className="landing-menu-col" aria-labelledby="landing-menu-heading">
              <h1 id="landing-menu-heading" className="landing-menu-title">
                {menuTitle}
              </h1>

              <nav
                className="landing-menu-list"
                aria-label="Primary sections"
                onMouseLeave={() => emitWavePreview(null)}
              >
                {menuSections.map((section, idx) => (
                  <Link
                    key={section.to}
                    ref={(el) => { menuLinkRefs.current[idx] = el; }}
                    to={section.to}
                    className="landing-menu-item"
                    onClick={() => {
                      emitWavePreview(null);
                      playClickPulse();
                    }}
                    onMouseEnter={() => {
                      playHoverChime();
                      emitWavePreview(section.to);
                    }}
                    onFocus={() => emitWavePreview(section.to)}
                    onBlur={() => emitWavePreview(null)}
                    onKeyDown={(e) => handleMenuKeyDown(e, idx)}
                  >
                    <span className="landing-menu-pill">
                      <span className="landing-menu-label">{section.label}</span>
                    </span>
                    <span className="landing-menu-arrow" aria-hidden="true">
                      <ArrowUpRight size={20} strokeWidth={2.2} />
                    </span>
                  </Link>
                ))}
              </nav>
            </section>
          </main>
        </div>

        {/* Bottom-Right Floating Contact Slide-In Trigger (zero vertical scroll impact) */}
        <button
          type="button"
          className={`landing-contact-trigger ${isContactOpen ? 'is-open' : ''}`}
          onClick={toggleContactDrawer}
          onMouseEnter={playHoverChime}
          aria-expanded={isContactOpen}
          aria-controls="landing-contact-drawer"
          tabIndex={isContactOpen ? -1 : 0}
        >
          <span className="landing-contact-trigger-icon" aria-hidden="true">
            <Send size={15} strokeWidth={2.1} />
          </span>
          <span>{contactTrigger}</span>
        </button>

        {/* Click-away scrim for smaller screens when drawer is open */}
        <div
          className={`landing-drawer-backdrop ${isContactOpen ? 'is-open' : ''}`}
          onClick={closeContactDrawer}
          aria-hidden="true"
        />

        {/* Slide-In Contact Drawer (hidden until triggered across all screen sizes) */}
        <aside
          id="landing-contact-drawer"
          className={`landing-contact-drawer ${isContactOpen ? 'is-open' : ''}`}
          aria-hidden={!isContactOpen}
          aria-labelledby="landing-contact-heading"
        >
          <div className="landing-contact-card">
            <div className="landing-contact-top">
              <div className="landing-contact-header">
                <h2 id="landing-contact-heading" className="landing-contact-title">
                  {formTitle}
                </h2>
                <p className="landing-contact-subtitle">{formSubtitle}</p>
              </div>

              <button
                type="button"
                className="landing-drawer-close"
                onClick={closeContactDrawer}
                onMouseEnter={playHoverChime}
                aria-label={t.landing.closeContact}
                title={t.landing.closeContact}
                tabIndex={isContactOpen ? 0 : -1}
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>

            <form className="landing-contact-form" onSubmit={handleSubmit}>
              <div className="landing-field">
                <label htmlFor="landing-contact-input">{t.landing.formContactLabel}</label>
                <input
                  id="landing-contact-input"
                  name="contact"
                  type="text"
                  placeholder={t.landing.formContactPlaceholder}
                  value={contactValue}
                  onChange={(e) => setContactValue(e.target.value)}
                  tabIndex={isContactOpen ? 0 : -1}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary landing-contact-submit"
                disabled={status === 'loading'}
                onMouseEnter={playHoverChime}
                tabIndex={isContactOpen ? 0 : -1}
              >
                {status === 'loading' ? t.contact.sending : t.landing.formSubmit}
              </button>
            </form>

            <div className="landing-direct-divider" aria-hidden="true">
              <span>{t.landing.directDivider}</span>
            </div>

            <div className="landing-direct-actions">
              <a
                href={`mailto:${globalSettings.email}`}
                className="landing-direct-btn"
                onClick={playClickPulse}
                onMouseEnter={playHoverChime}
                tabIndex={isContactOpen ? 0 : -1}
              >
                <Mail size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{globalSettings.email}</span>
              </a>

              <a
                href={globalSettings.phoneHref || `tel:${globalSettings.phone.replace(/[^\d+]/g, '')}`}
                className="landing-direct-btn"
                onClick={playClickPulse}
                onMouseEnter={playHoverChime}
                tabIndex={isContactOpen ? 0 : -1}
              >
                <Phone size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{globalSettings.phone}</span>
              </a>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
};

export default Landing;
