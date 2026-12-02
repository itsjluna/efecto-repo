import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Aperture,
  Camera,
  Cpu,
  Fingerprint,
  Home,
  Image,
  LayoutGrid,
  Mail,
  Phone,
  Radio,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAudio } from './AudioProvider';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import LanguageToggle from './LanguageToggle';
import './Header.css';

const Header = () => {
  const [scrolled, setScrolled] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const location = useLocation();
  const { playHoverChime, playClickPulse } = useAudio();
  const { t } = useLanguage();
  const { globalSettings } = useContent();
  const phoneHref = globalSettings.phoneHref || `tel:${globalSettings.phone.replace(/[^\d+]/g, '')}`;

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };

    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const isWeddings = location.pathname === '/weddings';

  // Route-aware section links & icons matching each page's unique structure
  const navItems = useMemo(() => {
    switch (location.pathname) {
      case '/portfolio':
        return [
          { href: '#gallery', label: t.nav.archive, Icon: LayoutGrid },
          { href: '#partners', label: t.nav.partners, Icon: Users },
          { href: '#contact', label: t.nav.contact, Icon: Mail },
        ];
      case '/photography':
        return [
          { href: '#gallery', label: t.nav.frames, Icon: Camera },
          { href: '#services', label: t.nav.disciplines, Icon: Aperture },
          { href: '#contact', label: t.nav.contact, Icon: Mail },
        ];
      case '/marketing':
        return [
          { href: '#strategy', label: t.nav.signal, Icon: Radio },
          { href: '#gallery', label: t.nav.campaigns, Icon: LayoutGrid },
          { href: '#contact', label: t.nav.contact, Icon: Mail },
        ];
      case '/development':
        return [
          { href: '#services', label: t.nav.blueprints, Icon: Cpu },
          { href: '#philosophy', label: t.nav.aiHuman, Icon: Fingerprint },
          { href: '#contact', label: t.nav.contact, Icon: Mail },
        ];
      default:
        return [
          { href: '#services', label: t.nav.services, Icon: Sparkles },
          { href: '#gallery', label: t.nav.gallery, Icon: Image },
          { href: '#contact', label: t.nav.contact, Icon: Mail },
        ];
    }
  }, [location.pathname, t.nav]);

  const handleLinkClick = () => {
    playClickPulse();
  };

  const handleLinkHover = () => {
    playHoverChime();
  };

  return (
    <>
      {isMobile && <LanguageToggle variant="floating" showAudio />}
      <div className={`header-wrapper ${scrolled ? 'scrolled' : ''}`}>
        <header className={`header ${isWeddings ? 'header-weddings' : ''}`}>
          {(!isMobile || isWeddings) && (
            isWeddings ? (
              <a href="#top" className="logo" onClick={handleLinkClick} onMouseEnter={handleLinkHover}>EFECTO</a>
            ) : (
              <Link to="/" className="logo" onClick={handleLinkClick} onMouseEnter={handleLinkHover}>EFECTO</Link>
            )
          )}

          <nav className="nav-links" aria-label="Main navigation">
            {!isWeddings && (
              <>
                {isMobile && (
                  <Link
                    to="/"
                    title={t.nav.mainMenu}
                    aria-label={t.nav.mainMenu}
                    onClick={handleLinkClick}
                    onMouseEnter={handleLinkHover}
                  >
                    <Home size={22} strokeWidth={1.6} />
                  </Link>
                )}

                {navItems.map(({ href, label, Icon }) => (
                  <a
                    key={href}
                    href={href}
                    title={label}
                    aria-label={label}
                    onClick={handleLinkClick}
                    onMouseEnter={handleLinkHover}
                  >
                    {isMobile ? <Icon size={21} strokeWidth={1.6} /> : label}
                  </a>
                ))}
              </>
            )}

            {!isMobile && <LanguageToggle variant="header" showAudio />}
          </nav>

          {!isMobile && !isWeddings && (
            <a href={phoneHref} className="nav-cta" onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
              <span className="nav-cta-text">{t.nav.letsTalk}</span>
              <Phone className="nav-cta-icon" size={18} strokeWidth={2} />
            </a>
          )}
        </header>

        {isMobile && !isWeddings && (
          <a
            href={phoneHref}
            className="mobile-contact-orb"
            title={t.nav.callUs}
            aria-label={t.nav.callUs}
            onClick={handleLinkClick}
            onMouseEnter={handleLinkHover}
          >
            <Phone size={20} strokeWidth={2} />
          </a>
        )}
      </div>
    </>
  );
};

export default Header;
