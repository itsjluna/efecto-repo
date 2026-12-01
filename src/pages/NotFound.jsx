import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import './NotFound.css';

const NotFound = () => {
  const { t } = useLanguage();

  return (
    <div className="not-found-container">
      <div className="glass-panel not-found-panel">
        <h1 className="glitch-text">404</h1>
        <h2>{t.notFound.title}</h2>
        <p>{t.notFound.description}</p>
        <Link to="/" className="not-found-btn">
          <Home size={18} style={{ marginRight: '8px' }} />
          {t.notFound.returnHome}
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
