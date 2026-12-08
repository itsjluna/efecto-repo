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
    return () => {
      document.documentElement.style.backgroundColor = prevHtmlBg;
      document.body.style.backgroundColor = prevBodyBg;
    };
  }, []);

  return (
    <header className="ed-header">
      <div className="ed-header-inner">
        <nav className="ed-nav ed-nav--left" aria-label="Primary photography navigation">
          {isGallery ? (
            <Link to="/photography#gallery" className="ed-nav-link">
              {t.nav.frames}
            </Link>
          ) : (
            <a href="#gallery" className="ed-nav-link">
              {t.nav.frames}
            </a>
          )}

          <Link
            to="/photography/gallery"
            className={`ed-nav-link ${isGallery ? 'is-active' : ''}`}
          >
            {t.nav.gallery}
          </Link>

          {isGallery ? (
            <Link to="/photography#pricing" className="ed-nav-link">
              {t.nav.packages}
            </Link>
          ) : (
            <a href="#pricing" className="ed-nav-link">
              {t.nav.packages}
            </a>
          )}
        </nav>

        <Link to="/photography" className="ed-wordmark" aria-label="Efecto Photography">
          <span className="ed-wordmark-main">EFECTO</span>
          <span className="ed-wordmark-sub">PHOTOGRAPHY</span>
        </Link>

        <nav className="ed-nav ed-nav--right" aria-label="Secondary photography navigation">
          {isGallery ? (
            <Link to="/photography#services" className="ed-nav-link">
              {t.nav.disciplines}
            </Link>
          ) : (
            <a href="#services" className="ed-nav-link">
              {t.nav.disciplines}
            </a>
          )}

          {isGallery ? (
            <Link to="/photography#contact" className="ed-nav-link">
              {t.nav.contact}
            </Link>
          ) : (
            <a href="#contact" className="ed-nav-link">
              {t.nav.contact}
            </a>
          )}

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
        </nav>
      </div>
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
          <a href={`mailto:${globalSettings.email}`} className="ed-footer-link">
            {globalSettings.email}
          </a>
          <span className="ed-footer-meta">{globalSettings.phone}</span>
          <span className="ed-footer-meta">{globalSettings.location || t.footer.location}</span>
        </div>

        <div className="ed-footer-col ed-footer-col--right">
          <Link to="/" className="ed-footer-link">
            ← Efecto Agency
          </Link>
          <Link to="/weddings" className="ed-footer-link">
            {t.photography.weddingsBridgeTitle}
          </Link>
          <span className="ed-footer-copy">{t.footer.copyright}</span>
        </div>
      </div>
    </footer>
  );
};
