import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import './Footer.css';

const Footer = () => {
  const { t } = useLanguage();
  const { globalSettings } = useContent();

  return (
    <footer className="footer container">
      <div className="footer-content">
        <div className="footer-brand">
          <span className="logo-text">EFECTO AGENCY</span>
          <p className="footer-desc text-secondary">{t.footer.desc}</p>
          <p className="footer-presence">{t.footer.presence}</p>
        </div>

        <div className="footer-links">
          <div className="link-column">
            <a href="#registration-info">{t.footer.aboutUs}</a>
            <a href="#gallery">{t.footer.portfolio}</a>
            <a href="#contact">{t.footer.contact}</a>
          </div>
          
          <div className="link-column">
            <span>{globalSettings.email}</span>
            <span>{globalSettings.location || t.footer.location}</span>
            <span>{globalSettings.phone}</span>
          </div>
        </div>
      </div>
      
      <div className="footer-bottom">
        <div className="copyright">{t.footer.copyright}</div>
      </div>
    </footer>
  );
};

export default Footer;
