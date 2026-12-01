import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail, Phone } from 'lucide-react';
import { useAudio } from '../components/AudioProvider';
import { useLanguage } from '../context/LanguageContext';
import LanguageToggle from '../components/LanguageToggle';
import StatusModal from '../components/StatusModal';
import './Landing.css';

const Landing = () => {
  const { playHoverChime, playClickPulse, playSuccessTrill } = useAudio();
  const { t } = useLanguage();
  const [contactValue, setContactValue] = useState('');
  const [status, setStatus] = useState('idle');

  const menuSections = [
    { to: '/portfolio', label: t.landing.archiveBtn },
    { to: '/photography', label: t.landing.photographyBtn },
    { to: '/marketing', label: t.landing.marketingBtn },
    { to: '/development', label: t.landing.developmentBtn },
  ];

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
          {/* Top Bar: Language Switcher (left) | EFECTO + AGENCY Subtitle (right) */}
          <header className="landing-topbar">
            <div className="landing-topbar-left">
              <LanguageToggle variant="header" showAudio />
            </div>

            <div className="landing-brand" aria-label="Efecto Agency">
              <span className="landing-brand-logo">{t.landing.brandName}</span>
              <span className="landing-brand-subtitle">{t.landing.brandSubtitle}</span>
            </div>
          </header>

          {/* Main Asymmetric Split: Left Menu | Right Quick Reach-Out */}
          <main className="landing-grid">
            {/* Left Column: SEE BEYOND Title + 4 Clean Text Glassmorphic Pills */}
            <section className="landing-menu-col" aria-labelledby="landing-menu-heading">
              <h1 id="landing-menu-heading" className="landing-menu-title">
                {t.landing.menuTitle}
              </h1>

              <nav className="landing-menu-list" aria-label="Primary sections">
                {menuSections.map((section) => (
                  <Link
                    key={section.to}
                    to={section.to}
                    className="landing-menu-item"
                    onClick={playClickPulse}
                    onMouseEnter={playHoverChime}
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

            {/* Right Column: Simplified Reach-Out Card + Direct Email/Phone Buttons */}
            <section className="landing-contact-col" aria-labelledby="landing-contact-heading">
              <div className="landing-contact-card">
                <div className="landing-contact-header">
                  <h2 id="landing-contact-heading" className="landing-contact-title">
                    {t.landing.formTitle}
                  </h2>
                  <p className="landing-contact-subtitle">{t.landing.formSubtitle}</p>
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
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary landing-contact-submit"
                    disabled={status === 'loading'}
                    onMouseEnter={playHoverChime}
                  >
                    {status === 'loading' ? t.contact.sending : t.landing.formSubmit}
                  </button>
                </form>

                <div className="landing-direct-divider" aria-hidden="true">
                  <span>{t.landing.directDivider}</span>
                </div>

                <div className="landing-direct-actions">
                  <a
                    href="mailto:info@efectoagency.com"
                    className="landing-direct-btn"
                    onClick={playClickPulse}
                    onMouseEnter={playHoverChime}
                  >
                    <Mail size={16} strokeWidth={1.8} aria-hidden="true" />
                    <span>info@efectoagency.com</span>
                  </a>

                  <a
                    href="tel:+15044534617"
                    className="landing-direct-btn"
                    onClick={playClickPulse}
                    onMouseEnter={playHoverChime}
                  >
                    <Phone size={16} strokeWidth={1.8} aria-hidden="true" />
                    <span>+1 (504) 453-4617</span>
                  </a>
                </div>
              </div>
            </section>
          </main>
        </div>
      </div>
    </>
  );
};

export default Landing;
