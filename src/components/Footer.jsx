import { useLanguage } from '../context/LanguageContext';
import './Footer.css';

const Footer = () => {
  const { t } = useLanguage();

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
            <span>info@efectoagency.com</span>
            <span>{t.footer.location}</span>
            <span>+1 (504) 453-4617</span>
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
