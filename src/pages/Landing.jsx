import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useAudio } from '../components/AudioProvider';
import { useLanguage } from '../context/LanguageContext';
import LanguageToggle from '../components/LanguageToggle';
import StatusModal from '../components/StatusModal';
import './Landing.css';

const Landing = () => {
  const { playHoverChime, playClickPulse, playSuccessTrill } = useAudio();
  const { t } = useLanguage();
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [status, setStatus] = useState('idle');

  const menuSections = [
    { to: '/portfolio', label: t.landing.archiveBtn, index: '01' },
    { to: '/photography', label: t.landing.photographyBtn, index: '02' },
    { to: '/marketing', label: t.landing.marketingBtn, index: '03' },
    { to: '/development', label: t.landing.developmentBtn, index: '04' },
  ];

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('loading');
    playClickPulse();

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, type: 'Home Quick Inquiry' }),
      });

      if (!response.ok) throw new Error('Failed to send message');

      setStatus('success');
      playSuccessTrill();
      setFormData({ name: '', email: '', message: '' });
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
          {/* Top Bar: Language & North America Presence (left) | EFECTO + AGENCY Subtitle (right) */}
          <header className="landing-topbar">
            <div className="landing-topbar-left">
              <LanguageToggle variant="header" />
              <span className="landing-presence" aria-label={t.landing.presenceNote}>
                {t.landing.presenceBadge}
              </span>
            </div>

            <div className="landing-brand" aria-label="Efecto Agency">
              <span className="landing-brand-logo">{t.landing.brandName}</span>
              <span className="landing-brand-subtitle">{t.landing.brandSubtitle}</span>
            </div>
          </header>

          {/* Main Asymmetric Split: Left Menu | Right Quick Contact */}
          <main className="landing-grid">
            {/* Left Column: SEE BEYOND Title + 4 Animated Glassmorphic Pills */}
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
                      <span className="landing-menu-index">{section.index}</span>
                      <span className="landing-menu-label">{section.label}</span>
                    </span>
                    <span className="landing-menu-arrow" aria-hidden="true">
                      <ArrowUpRight size={20} strokeWidth={2.2} />
                    </span>
                  </Link>
                ))}
              </nav>
            </section>

            {/* Right Column: Short Liquid Glass Contact Form below EFECTO logo */}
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
                    <label htmlFor="landing-name">{t.contact.nameLabel}</label>
                    <input
                      id="landing-name"
                      name="name"
                      type="text"
                      placeholder={t.contact.namePlaceholder}
                      value={formData.name}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="landing-field">
                    <label htmlFor="landing-email">{t.contact.emailLabel}</label>
                    <input
                      id="landing-email"
                      name="email"
                      type="email"
                      placeholder={t.contact.emailPlaceholder}
                      value={formData.email}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="landing-field">
                    <label htmlFor="landing-message">{t.contact.detailsLabel}</label>
                    <textarea
                      id="landing-message"
                      name="message"
                      rows="3"
                      placeholder={t.contact.detailsPlaceholder}
                      value={formData.message}
                      onChange={handleChange}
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
              </div>
            </section>
          </main>
        </div>
      </div>
    </>
  );
};

export default Landing;
