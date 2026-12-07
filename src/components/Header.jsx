import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Aperture,
  Camera,
  Code2,
  Cpu,
  ExternalLink,
  Fingerprint,
  Heart,
  Home,
  Image,
  LayoutGrid,
  Mail,
  Megaphone,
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

const emitWavePreview = (route) => {
  window.dispatchEvent(new CustomEvent('efecto:wave-preview', { detail: { route } }));
};

const Header = () => {
  const [scrolled, setScrolled] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
  );
  const location = useLocation();
  const { playHoverChime, playClickPulse } = useAudio();
  const { t } = useLanguage();
  const { globalSettings, sectionSettings } = useContent();
  const brandName = sectionSettings.landing?.brandName || t.landing.brandName || 'EFECTO';
  const phoneHref = globalSettings.phoneHref || `tel:${globalSettings.phone.replace(/[^\d+]/g, '')}`;

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const handleMediaChange = (event) => {
      setIsMobile(event.matches);
      if (event.matches) setScrolled(false);
    };

    mq.addEventListener('change', handleMediaChange);
    return () => mq.removeEventListener('change', handleMediaChange);
  }, []);

  useEffect(() => {
    if (isMobile) return;
    const handleScroll = () => {
      const next = window.scrollY > 50;
      setScrolled((prev) => (prev === next ? prev : next));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isMobile]);

  const isLanding = location.pathname === '/';

  // Route-aware links & icons matching each page's unique structure
  const navItems = useMemo(() => {
    switch (location.pathname) {
      case '/':
        return [
          { to: '/portfolio', label: t.nav.archive, Icon: LayoutGrid },
          { to: '/photography', label: t.landing.photographyBtn, Icon: Camera },
          { to: '/marketing', label: t.landing.marketingBtn, Icon: Megaphone },
          { to: '/development', label: t.landing.developmentBtn, Icon: Code2 },
        ];
      case '/portfolio':
        return [
          { href: '#gallery', label: t.nav.archive, Icon: LayoutGrid },
          { href: '#partners', label: t.nav.partners, Icon: Users },
          { href: '#contact', label: t.nav.contact, Icon: Mail },
        ];
      case '/photography':
        return [
          { href: '#gallery', label: t.nav.frames, Icon: Camera },
          { href: '#pricing', label: t.nav.packages, Icon: Sparkles },
          { href: '#services', label: t.nav.disciplines, Icon: Aperture },
          { href: '#contact', label: t.nav.contact, Icon: Mail },
        ];
      case '/photography/gallery':
        return [
          { to: '/photography', label: t.landing.photographyBtn, Icon: Camera },
          { to: '/photography#pricing', label: t.nav.packages, Icon: Sparkles },
          { to: '/photography#contact', label: t.nav.contact, Icon: Mail },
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
      case '/weddings':
        return [
          { href: '#registration-info', label: t.nav.reserve, Icon: Heart },
          { href: '#gallery', label: t.nav.gallery, Icon: Camera },
          { href: '#full-portfolio', label: t.nav.fullPortfolio, Icon: ExternalLink },
        ];
      default:
        return [
          { href: '#services', label: t.nav.services, Icon: Sparkles },
          { href: '#gallery', label: t.nav.gallery, Icon: Image },
          { href: '#contact', label: t.nav.contact, Icon: Mail },
        ];
    }
  }, [location.pathname, t.nav, t.landing]);

  const handleLinkClick = () => {
    emitWavePreview(null);
    playClickPulse();
  };

  const handleLinkHover = () => {
    playHoverChime();
  };

  return (
    <>
      {isMobile && <LanguageToggle variant="floating" showAudio />}
      <div className={`header-wrapper ${scrolled ? 'scrolled' : ''}`}>
        <header className="header">
          {!isMobile && (
            <Link to="/" className="logo" onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
              {brandName}
            </Link>
          )}

          <nav
            className="nav-links"
            aria-label="Main navigation"
            onMouseLeave={isLanding ? () => emitWavePreview(null) : undefined}
          >
            {isMobile && !isLanding && (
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

            {navItems.map(({ to, href, label, Icon }) =>
              to ? (
                <Link
                  key={to}
                  to={to}
                  title={label}
                  aria-label={label}
                  onClick={handleLinkClick}
                  onMouseEnter={() => {
                    playHoverChime();
                    if (isLanding) emitWavePreview(to);
                  }}
                  onFocus={() => {
                    if (isLanding) emitWavePreview(to);
                  }}
                  onBlur={() => {
                    if (isLanding) emitWavePreview(null);
                  }}
                >
                  {isMobile ? <Icon size={21} strokeWidth={1.6} /> : label}
                </Link>
              ) : (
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
              )
            )}

            {!isMobile && <LanguageToggle variant="header" showAudio />}
          </nav>

          {!isMobile && (
            <a href={phoneHref} className="nav-cta" onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
              <span className="nav-cta-text">{t.nav.letsTalk}</span>
              <Phone className="nav-cta-icon" size={18} strokeWidth={2} />
            </a>
          )}
        </header>

        {isMobile && (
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
