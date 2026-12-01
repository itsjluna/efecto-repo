import { Globe, Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAudio } from './AudioProvider';
import { LANG_META, SUPPORTED_LANGS } from '../i18n/translations';
import './LanguageToggle.css';

const LanguageToggle = ({ variant = 'header', showAudio = false }) => {
  const { lang, setLang, t } = useLanguage();
  const { isEnabled, toggleAudio, playHoverChime, playClickPulse } = useAudio();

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

      {showAudio && (
        <>
          <span className="lang-toggle__divider" aria-hidden="true" />
          <button
            type="button"
            className="lang-toggle__audio-btn"
            onClick={() => {
              toggleAudio();
              playClickPulse();
            }}
            onMouseEnter={playHoverChime}
            title={t.nav.toggleSound}
            aria-label={t.nav.toggleSound}
            aria-pressed={isEnabled}
          >
            {isEnabled ? <Volume2 size={16} strokeWidth={1.8} /> : <VolumeX size={16} strokeWidth={1.8} />}
          </button>
        </>
      )}
    </div>
  );
};

export default LanguageToggle;
