import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Image, Mail, Phone, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useAudio } from './AudioProvider';
import { useLanguage } from '../context/LanguageContext';
import LanguageToggle from './LanguageToggle';
import './Header.css';

const Header = () => {
  const [scrolled, setScrolled] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const location = useLocation();
  const { isEnabled, toggleAudio, playHoverChime, playClickPulse } = useAudio();
  const { t } = useLanguage();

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

  const isPortfolio = location.pathname === '/portfolio';
  const isWeddings = location.pathname === '/weddings';

  const handleLinkClick = () => {
    playClickPulse();
  };

  const handleLinkHover = () => {
    playHoverChime();
  };

  return (
    <>
      {isMobile && <LanguageToggle variant="floating" />}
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
                  <Link to="/" title={t.nav.mainMenu} aria-label={t.nav.mainMenu} onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
                    <Home size={22} strokeWidth={1.5} />
                  </Link>
                )}
                
                <a href={isPortfolio ? "#partners" : "#services"} title={isPortfolio ? t.nav.partners : t.nav.services} onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
                  {isMobile ? <Sparkles size={22} strokeWidth={1.5} /> : (isPortfolio ? t.nav.partners : t.nav.services)}
                </a>
                
                <a href="#gallery" title={isPortfolio ? t.nav.archive : t.nav.gallery} onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
                  {isMobile ? <Image size={22} strokeWidth={1.5} /> : (isPortfolio ? t.nav.archive : t.nav.gallery)}
                </a>
                
                <a href="#contact" title={t.nav.contact} onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
                  {isMobile ? <Mail size={22} strokeWidth={1.5} /> : t.nav.contact}
                </a>

                {isMobile && (
                  <a href="tel:+15044534617" title={t.nav.callUs} aria-label={t.nav.callUs} onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
                    <Phone size={22} strokeWidth={1.5} />
                  </a>
                )}
              </>
            )}
            
            <button 
              type="button"
              onClick={() => { toggleAudio(); playClickPulse(); }} 
              onMouseEnter={handleLinkHover}
              className="audio-toggle-btn" 
              title={t.nav.toggleSound}
              aria-label={t.nav.toggleSound}
            >
              {isEnabled ? <Volume2 size={22} strokeWidth={1.5} /> : <VolumeX size={22} strokeWidth={1.5} />}
            </button>

            {!isMobile && <LanguageToggle variant="header" />}
          </nav>
          
          {!isMobile && !isWeddings && (
            <a href="tel:+15044534617" className="nav-cta" onClick={handleLinkClick} onMouseEnter={handleLinkHover}>
              <span className="nav-cta-text">{t.nav.letsTalk}</span>
              <Phone className="nav-cta-icon" size={18} strokeWidth={2} />
            </a>
          )}
        </header>
      </div>
    </>
  );
};

export default Header;
