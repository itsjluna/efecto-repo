import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Aperture,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Focus,
  Heart,
  Maximize2,
  Sun,
  Users,
  X,
} from 'lucide-react';
import Hero from '../components/Hero';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import { useAudio } from '../components/AudioProvider';
import './Photography.css';

const DISCIPLINE_ICONS = [Heart, Users, Sun, Aperture, Focus];

const Photography = () => {
  const { lang, t } = useLanguage();
  const { getSectionWorks, sectionSettings } = useContent();
  const { playHoverChime, playClickPulse } = useAudio();
  const copy = t.photography;
  const overrides = sectionSettings.photography || {};
  const filmstripRef = useRef(null);

  const heroTitle = pickLocalized(overrides.heroTitle, lang, copy.heroTitle);
  const heroSubtitle = pickLocalized(overrides.heroSubtitle, lang, copy.heroSubtitle);
  const heroInfo = pickLocalized(overrides.heroInfo, lang, copy.heroInfo);

  const frames = useMemo(() => {
    const dbWorks = getSectionWorks('photography');
    if (!dbWorks.length) return copy.frames;
    return dbWorks.map((w) => ({
      id: w.id,
      src: w.image_url || '/gallery1.jpg',
      tag: pickLocalized(w.tag, lang, 'PHOTOGRAPHY'),
      meta: pickLocalized(w.meta, lang, w.year || ''),
      title: pickLocalized(w.title, lang, 'Untitled'),
      caption: pickLocalized(w.summary, lang, ''),
    }));
  }, [getSectionWorks, copy.frames, lang]);

  const diptychs = useMemo(() => {
    return copy.diptychs.map((spread, idx) => ({
      ...spread,
      src: frames[idx]?.src || spread.src,
    }));
  }, [copy.diptychs, frames]);

  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [activeNavDir, setActiveNavDir] = useState(null);
  const activeFrame = lightboxIndex != null ? frames[lightboxIndex] : null;

  const openLightbox = (index) => {
    playClickPulse();
    setLightboxIndex(index);
  };

  const openLightboxBySrc = (src) => {
    const idx = frames.findIndex((f) => f.src === src);
    openLightbox(idx >= 0 ? idx : 0);
  };

  const closeLightbox = useCallback(() => {
    playClickPulse();
    setLightboxIndex(null);
  }, [playClickPulse]);

  const stepLightbox = useCallback(
    (delta) => {
      playClickPulse();
      setLightboxIndex((prev) => {
        if (prev == null || frames.length === 0) return 0;
        const len = frames.length;
        return (prev + delta + len) % len;
      });
    },
    [frames.length, playClickPulse]
  );

  useEffect(() => {
    if (lightboxIndex == null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setLightboxIndex(null);
      } else if (event.key === 'ArrowRight') {
        stepLightbox(1);
      } else if (event.key === 'ArrowLeft') {
        stepLightbox(-1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxIndex, stepLightbox]);

  const scrollFilmstrip = (direction) => {
    playClickPulse();
    setActiveNavDir(direction < 0 ? 'prev' : 'next');
    const el = filmstripRef.current;
    if (!el) return;
    const delta = Math.max(320, el.clientWidth * 0.65) * direction;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <>
      <main style={{ position: 'relative' }}>
        <Hero
          title={heroTitle}
          subtitle={heroSubtitle}
          info={heroInfo}
        />

        {/* Horizontal Contact Sheet Filmstrip */}
        <section id="gallery" className="photo-sheet-section section-padding">
          <div className="container">
            <div className="photo-sheet-header">
              <div>
                <span className="photo-kicker">{copy.contactSheetLabel}</span>
                <h2 className="photo-heading">{copy.contactSheetHeading}</h2>
                <p className="photo-subhint">{copy.contactSheetHint}</p>
              </div>

              <div className="photo-sheet-controls">
                <button
                  type="button"
                  className={`photo-nav-btn ${activeNavDir === 'prev' ? 'is-active' : ''}`}
                  onClick={() => scrollFilmstrip(-1)}
                  onMouseEnter={playHoverChime}
                  aria-label={copy.prevFrame}
                  title={copy.prevFrame}
                >
                  <ArrowLeft size={18} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  className={`photo-nav-btn ${activeNavDir === 'next' ? 'is-active' : ''}`}
                  onClick={() => scrollFilmstrip(1)}
                  onMouseEnter={playHoverChime}
                  aria-label={copy.nextFrame}
                  title={copy.nextFrame}
                >
                  <ArrowRight size={18} strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>

          <div className="photo-filmstrip-viewport">
            <div className="photo-filmstrip-track" ref={filmstripRef}>
              {frames.map((frame, index) => (
                <article
                  key={frame.id}
                  className="photo-frame-card"
                >
                  <button
                    type="button"
                    className="photo-frame-trigger"
                    onClick={() => openLightbox(index)}
                    onMouseEnter={playHoverChime}
                    aria-label={`${frame.title}. ${copy.contactSheetHint}`}
                  >
                    <div className="photo-frame-media">
                      <img
                        src={frame.src}
                        alt={frame.title}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="photo-frame-expand" aria-hidden="true">
                        <Maximize2 size={16} strokeWidth={2} />
                      </span>
                    </div>
                    <div className="photo-frame-meta">
                      <div className="photo-frame-tags">
                        <span>{frame.tag}</span>
                        <span>{frame.meta}</span>
                      </div>
                      <h3>{frame.title}</h3>
                      <p>{frame.caption}</p>
                    </div>
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Staggered Editorial Diptychs & Disciplines */}
        <section id="services" className="photo-editorial section-padding">
          <div className="container">
            <div className="photo-disciplines-bar">
              <h2 className="photo-disciplines-title">{copy.disciplinesLabel}</h2>
              <div className="photo-disciplines-strip">
                {copy.services.map((service, idx) => {
                  const Icon = DISCIPLINE_ICONS[idx % DISCIPLINE_ICONS.length];
                  return (
                    <div
                      key={service}
                      className="photo-discipline-cell"
                      onMouseEnter={playHoverChime}
                    >
                      <span className="photo-discipline-icon-badge" aria-hidden="true">
                        <Icon size={15} strokeWidth={2} />
                      </span>
                      <span className="photo-discipline-label">{service}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="photo-diptychs">
              {diptychs.map((spread, idx) => (
                <div
                  key={spread.id}
                  className={`photo-diptych ${idx % 2 === 1 ? 'is-reversed' : ''}`}
                >
                  <button
                    type="button"
                    className="photo-diptych-media"
                    onClick={() => openLightboxBySrc(spread.src)}
                    onMouseEnter={playHoverChime}
                    aria-label={spread.heading}
                  >
                    <img src={spread.src} alt={spread.heading} loading="lazy" decoding="async" />
                  </button>

                  <div className="photo-diptych-copy">
                    <span className="photo-kicker">{spread.eyebrow}</span>
                    <h3>{spread.heading}</h3>
                    <p>{spread.body}</p>
                    <div className="photo-diptych-note">
                      <span className="photo-note-title">{spread.noteTitle}</span>
                      <span className="photo-note-body">{spread.noteBody}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Dedicated Weddings Division Bridge */}
            <div className="photo-weddings-bridge">
              <div className="photo-weddings-text">
                <span className="photo-kicker">{copy.weddingsBridgeKicker}</span>
                <h3>{copy.weddingsBridgeTitle}</h3>
                <p>{copy.weddingsBridgeDesc}</p>
              </div>
              <Link
                to="/weddings"
                className="btn btn-primary photo-weddings-cta"
                onClick={playClickPulse}
                onMouseEnter={playHoverChime}
              >
                <span>{copy.weddingsBridgeCta}</span>
                <ArrowUpRight size={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <Contact />
      </main>

      {/* Full-Screen Liquid Glass Lightbox */}
      {activeFrame && (
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={activeFrame.title}
          onClick={closeLightbox}
        >
          <div className="photo-lightbox-panel" onClick={(e) => e.stopPropagation()}>
            <div className="photo-lightbox-topbar">
              <div className="photo-lightbox-meta">
                <span>{activeFrame.tag}</span>
                <span>{activeFrame.meta}</span>
              </div>
              <button
                type="button"
                className="photo-lightbox-close"
                onClick={closeLightbox}
                onMouseEnter={playHoverChime}
                aria-label={copy.closeLightbox}
                title={copy.closeLightbox}
              >
                <X size={20} strokeWidth={2} />
              </button>
            </div>

            <div className="photo-lightbox-stage">
              <button
                type="button"
                className="photo-lightbox-arrow photo-lightbox-arrow--prev"
                onClick={() => stepLightbox(-1)}
                onMouseEnter={playHoverChime}
                aria-label={copy.prevFrame}
              >
                <ArrowLeft size={20} strokeWidth={2} />
              </button>

              <img
                key={activeFrame.id}
                src={activeFrame.src}
                alt={activeFrame.title}
                className="photo-lightbox-img"
              />

              <button
                type="button"
                className="photo-lightbox-arrow photo-lightbox-arrow--next"
                onClick={() => stepLightbox(1)}
                onMouseEnter={playHoverChime}
                aria-label={copy.nextFrame}
              >
                <ArrowRight size={20} strokeWidth={2} />
              </button>
            </div>

            <div className="photo-lightbox-caption">
              <h3>{activeFrame.title}</h3>
              <p>{activeFrame.caption}</p>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
};

export default Photography;
