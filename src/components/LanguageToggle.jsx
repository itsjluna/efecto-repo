import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAudio } from './AudioProvider';
import { LANG_META, SUPPORTED_LANGS } from '../i18n/translations';
import './LanguageToggle.css';

const LanguageToggle = ({ variant = 'header' }) => {
  const { lang, setLang, t } = useLanguage();
  const { playHoverChime, playClickPulse } = useAudio();

  const handleSelect = (code) => {
    if (code === lang) return;
    playClickPulse();
    setLang(code);
  };

  return (
    <div
      className={`lang-toggle lang-toggle--${variant}`}
      role="group"
      aria-label={t.nav.switchLanguage}
    >
      <Globe className="lang-toggle__icon" size={14} strokeWidth={1.75} aria-hidden="true" />
      {SUPPORTED_LANGS.map((code) => {
        const isActive = lang === code;
        const meta = LANG_META[code];
        return (
          <button
            key={code}
            type="button"
            className={`lang-toggle__btn ${isActive ? 'is-active' : ''}`}
            onClick={() => handleSelect(code)}
            onMouseEnter={playHoverChime}
            aria-pressed={isActive}
            title={meta.nativeName}
          >
            {meta.label}
          </button>
        );
      })}
    </div>
  );
};

export default LanguageToggle;
