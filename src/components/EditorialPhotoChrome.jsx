import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SUPPORTED_LANGS } from '../i18n/translations';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import './EditorialPhotoChrome.css';

export const EditorialPhotoHeader = () => {
  const { lang, setLang, t } = useLanguage();
  const location = useLocation();
  const isGallery = location.pathname === '/photography/gallery';

  useEffect(() => {
    const prevHtmlBg = document.documentElement.style.backgroundColor;
    const prevBodyBg = document.body.style.backgroundColor;
    document.documentElement.style.backgroundColor = '#ffffff';
    document.body.style.backgroundColor = '#ffffff';
    document.body.classList.add('editorial-photo-mode');
    return () => {
      document.documentElement.style.backgroundColor = prevHtmlBg;
      document.body.style.backgroundColor = prevBodyBg;
      document.body.classList.remove('editorial-photo-mode');
    };
  }, []);

  const navLinks = [
    { to: '/photography/gallery', label: t.nav.gallery, active: isGallery },
    isGallery
      ? { to: '/photography#pricing', label: t.nav.packages }
      : { href: '#pricing', label: t.nav.packages },
    isGallery
      ? { to: '/photography#services', label: t.nav.disciplines }
      : { href: '#services', label: t.nav.disciplines },
    isGallery
      ? { to: '/photography#contact', label: t.nav.contact }
      : { href: '#contact', label: t.nav.contact },
  ];

  const renderLink = (item) =>
    item.to ? (
      <Link
        key={item.label}
        to={item.to}
        className={`ed-nav-link ${item.active ? 'is-active' : ''}`}
      >
        {item.label}
      </Link>
    ) : (
      <a key={item.label} href={item.href} className="ed-nav-link">
        {item.label}
      </a>
    );

  return (
    <header className="ed-header">
      <div className="ed-header-inner">
        <nav className="ed-nav ed-nav--left" aria-label="Primary photography navigation">
          {navLinks.slice(0, 2).map(renderLink)}
        </nav>

        <Link to="/photography" className="ed-wordmark" aria-label="Efecto Photography">
          <span className="ed-wordmark-main">EFECTO</span>
          <span className="ed-wordmark-sub">PHOTOGRAPHY</span>
        </Link>

        <div className="ed-header-right">
          <nav className="ed-nav ed-nav--right" aria-label="Secondary photography navigation">
            {navLinks.slice(2).map(renderLink)}
          </nav>

          <span className="ed-nav-divider" aria-hidden="true" />

          <div className="ed-lang-switch" role="group" aria-label={t.nav.switchLanguage}>
            {SUPPORTED_LANGS.map((code) => (
              <button
                key={code}
                type="button"
                className={`ed-lang-btn ${lang === code ? 'is-active' : ''}`}
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Single-row compact horizontal nav strip for tablet/mobile */}
      <nav className="ed-mobile-nav" aria-label="Mobile photography navigation">
        {navLinks.map(renderLink)}
      </nav>
    </header>
  );
};

export const EditorialPhotoFooter = () => {
  const { t } = useLanguage();
  const { globalSettings } = useContent();

  return (
    <footer className="ed-footer">
      <div className="ed-footer-inner">
        <div className="ed-footer-col">
          <span className="ed-footer-brand">EFECTO PHOTOGRAPHY</span>
          <p className="ed-footer-presence">{t.footer.presence}</p>
        </div>

        <div className="ed-footer-col ed-footer-col--center">
          <a href="mailto:dvcreativo@gmail.com" className="ed-footer-link">
            dvcreativo@gmail.com
          </a>
          <span className="ed-footer-meta">
            {globalSettings.phone} · {globalSettings.location || t.footer.location}
          </span>
        </div>

        <div className="ed-footer-col ed-footer-col--right">
          <div className="ed-footer-inline-links">
            <Link to="/" className="ed-footer-link">
              ← Efecto Agency
            </Link>
            <Link to="/photography/gallery?gallery=weddings" className="ed-footer-link">
              {t.photography.weddingsBridgeTitle}
            </Link>
          </div>
          <span className="ed-footer-copy">{t.footer.copyright}</span>
        </div>
      </div>
    </footer>
  );
};
