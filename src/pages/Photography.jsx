import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Image as ImageIcon, X } from 'lucide-react';
import {
  EditorialPhotoFooter,
  EditorialPhotoHeader,
} from '../components/EditorialPhotoChrome';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import { EDITORIAL_HERO_PLATES } from '../data/editorialPhotos';
import { galleryClient, getDefaultSeedGalleries } from '../lib/galleries';
import './Photography.css';

const GALLERY_SECTION_COPY = {
  en: { title: 'Gallery', photos: 'photos', openAll: 'Open Gallery' },
  es: { title: 'Galería', photos: 'fotos', openAll: 'Ver Galería' },
  fr: { title: 'Galerie', photos: 'photos', openAll: 'Voir la Galerie' },
};

const Photography = () => {
  const { lang, t } = useLanguage();
  const location = useLocation();
  const { sectionSettings, globalSettings } = useContent();
  const copy = t.photography;
  const quickBar = copy.quickBar;
  const overrides = sectionSettings.photography || {};
  const galSectionCopy = GALLERY_SECTION_COPY[lang] || GALLERY_SECTION_COPY.en;

  const heroTitle = pickLocalized(overrides.heroTitle, lang, copy.heroTitle);
  const heroSubtitle = pickLocalized(overrides.heroSubtitle, lang, copy.heroSubtitle);
  const heroInfo = pickLocalized(overrides.heroInfo, lang, copy.heroInfo);

  const [rawGalleries, setRawGalleries] = useState(getDefaultSeedGalleries);
  const [rawHeroPlates, setRawHeroPlates] = useState(EDITORIAL_HERO_PLATES);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await galleryClient.fetchPublicGalleries();
        if (!active) return;
        if (Array.isArray(res.galleries) && res.galleries.length > 0) {
          setRawGalleries(res.galleries);
        }
        if (Array.isArray(res.heroPlates) && res.heroPlates.length > 0) {
          setRawHeroPlates(res.heroPlates);
        }
      } catch {
        // Keep starter galleries on network fallback
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const galleries = useMemo(() => {
    return rawGalleries
      .filter((gal) => gal.visibility !== 'private' && gal.published !== false && gal.featured_on_home !== false)
      .map((gal) => ({
        id: gal.slug || gal.id,
        title: pickLocalized(gal.title, lang, gal.slug || gal.id),
        subtitle: pickLocalized(gal.subtitle, lang, ''),
        cover: gal.cover || gal.cover_url || gal.photos?.[0]?.src || '',
        count: (gal.photos || []).length,
      }));
  }, [rawGalleries, lang]);

  const allPhotos = useMemo(() => {
    return rawGalleries
      .filter((gal) => gal.visibility !== 'private' && gal.published !== false)
      .flatMap((gal) => {
        const galSlug = gal.slug || gal.id;
        const galTitle = pickLocalized(gal.title, lang, galSlug);
        return (gal.photos || []).map((p, idx) => ({
          ...p,
          src: p.src || p.image_url,
          galleryId: galSlug,
          galleryTitle: galTitle,
          plateNumber: String(idx + 1).padStart(2, '0'),
        }));
      });
  }, [rawGalleries, lang]);

  const heroPlates = useMemo(() => {
    return rawHeroPlates.map((plate) => {
      const gal = galleries.find((g) => g.id === plate.galleryId);
      return {
        ...plate,
        galleryTitle: gal?.title || galSectionCopy.title,
      };
    });
  }, [rawHeroPlates, galleries, galSectionCopy.title]);

  const chapters = useMemo(() => {
    const chapterImages = [
      { src: '/editorial/family02.jpg', galleryId: 'family' },
      { src: '/editorial/event01.jpg', galleryId: 'events' },
    ];
    const editorialChapters = (copy.diptychs || []).map((spread, idx) => ({
      id: spread.id,
      tabLabel: spread.eyebrow,
      eyebrow: spread.eyebrow,
      heading: spread.heading,
      body: spread.body,
      noteTitle: spread.noteTitle,
      noteBody: spread.noteBody,
      src: chapterImages[idx % chapterImages.length].src,
      ctaTo: `/photography/gallery?gallery=${chapterImages[idx % chapterImages.length].galleryId}`,
      ctaLabel: galSectionCopy.openAll,
    }));

    return [
      ...editorialChapters,
      {
        id: 'weddings-house',
        tabLabel: copy.weddingsBridgeTitle,
        eyebrow: copy.weddingsBridgeKicker,
        heading: copy.weddingsBridgeTitle,
        body: copy.weddingsBridgeDesc,
        noteTitle: copy.disciplinesLabel,
        noteBody: (copy.services || []).join(' · '),
        src: '/editorial/wedding01.jpg',
        ctaTo: '/photography/gallery?gallery=weddings',
        ctaLabel: copy.weddingsBridgeCta,
      },
    ];
  }, [
    copy.diptychs,
    copy.weddingsBridgeTitle,
    copy.weddingsBridgeKicker,
    copy.weddingsBridgeDesc,
    copy.weddingsBridgeCta,
    copy.disciplinesLabel,
    copy.services,
    galSectionCopy.openAll,
  ]);

  const [heroIndex, setHeroIndex] = useState(0);
  const [activeChapterId, setActiveChapterId] = useState(null);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [tierModalId, setTierModalId] = useState(null);
  const [formData, setFormData] = useState(() => ({
    name: '',
    email: '',
    message: location.state?.prefillMessage || '',
  }));
  const [formStatus, setFormStatus] = useState('idle');
  const heroTouchRef = useRef(null);

  const safeHeroIndex = heroPlates.length ? heroIndex % heroPlates.length : 0;
  const activeHeroPlate = heroPlates[safeHeroIndex] || null;
  const activeChapter =
    chapters.find((c) => c.id === activeChapterId) || chapters[0] || null;
  const activeFrame = lightboxIndex != null ? allPhotos[lightboxIndex] : null;

  const pricing = copy.pricing;
  const allTiers = useMemo(() => (pricing?.tiers || []).slice(0, 4), [pricing]);

  const modalTier = useMemo(() => {
    if (!tierModalId) return null;
    return allTiers.find((tier) => tier.id === tierModalId) || null;
  }, [tierModalId, allTiers]);

  useEffect(() => {
    const targetId = location.hash
      ? location.hash.slice(1)
      : location.state?.prefillMessage
        ? 'contact'
        : null;
    if (targetId) {
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'auto' });
      }
    }
  }, [location.hash, location.state]);

  const frameCount = allPhotos.length;

  const stepHero = (delta) => {
    if (!heroPlates.length) return;
    setHeroIndex((prev) => (prev + delta + heroPlates.length) % heroPlates.length);
  };

  const handleHeroTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    heroTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleHeroTouchEnd = (e) => {
    if (!heroTouchRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - heroTouchRef.current.x;
    const dy = e.changedTouches[0].clientY - heroTouchRef.current.y;
    heroTouchRef.current = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      stepHero(dx < 0 ? 1 : -1);
    }
  };

  const stepLightbox = (delta) => {
    setLightboxIndex((prev) => {
      if (prev == null || frameCount === 0) return 0;
      return (prev + delta + frameCount) % frameCount;
    });
  };

  useEffect(() => {
    if (lightboxIndex == null && !modalTier) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setLightboxIndex(null);
        setTierModalId(null);
      } else if (lightboxIndex != null && event.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev == null || frameCount === 0 ? 0 : (prev + 1) % frameCount));
      } else if (lightboxIndex != null && event.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev == null || frameCount === 0 ? 0 : (prev - 1 + frameCount) % frameCount
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxIndex, modalTier, frameCount]);

  const openLightboxBySrc = (src) => {
    const idx = allPhotos.findIndex((f) => f.src === src);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  const handlePricingInquire = (tier) => {
    const prefix = quickBar?.inquirePrefix || 'Interested in photography package:';
    setFormData((prev) => ({
      ...prev,
      message: `${prefix} ${tier.title} (${tier.price})`,
    }));
    setTierModalId(null);
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'auto' });
    }
  };

  const scrollToContact = () => {
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'auto' });
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormStatus('loading');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, type: 'Photography Inquiry' }),
      });
      if (!response.ok) throw new Error('Failed to send message');
      setFormStatus('success');
      setFormData({ name: '', email: '', message: '' });
    } catch {
      setFormStatus('error');
    }
  };

  return (
    <div className="ed-shell ed-photo-page">
      <EditorialPhotoHeader />

      <main className="ed-main">
        {/* 1. Image-First Hero Showcase (with touch swipe + hairline plate jump) */}
        {activeHeroPlate && (
          <section className="ref-hero" aria-label={heroTitle}>
            <div
              className="ref-hero-frame"
              onTouchStart={handleHeroTouchStart}
              onTouchEnd={handleHeroTouchEnd}
            >
              <button
                type="button"
                className="ed-plate-trigger ref-hero-img-btn"
                onClick={() => openLightboxBySrc(activeHeroPlate.src)}
                aria-label={activeHeroPlate.galleryTitle}
              >
                <img
                  src={activeHeroPlate.src}
                  alt={activeHeroPlate.galleryTitle}
                  decoding="async"
                />
              </button>

              <div className="ref-hero-bar">
                <Link
                  to={`/photography/gallery?gallery=${activeHeroPlate.galleryId}`}
                  className="ref-hero-caption-link"
                >
                  {activeHeroPlate.galleryTitle}
                </Link>

                <div className="ref-hero-dots" role="tablist" aria-label={heroTitle}>
                  {heroPlates.map((plate, idx) => (
                    <button
                      key={plate.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === safeHeroIndex}
                      aria-label={`${plate.galleryTitle} ${idx + 1}`}
                      className={`ref-hero-dot ${idx === safeHeroIndex ? 'is-active' : ''}`}
                      onClick={() => setHeroIndex(idx)}
                    />
                  ))}
                </div>

                <div className="ref-hero-pager">
                  <button
                    type="button"
                    className="ref-pager-btn"
                    onClick={() => stepHero(-1)}
                    aria-label={copy.prevFrame}
                  >
                    <ArrowLeft size={14} strokeWidth={1.3} />
                  </button>
                  <span className="ref-pager-count">
                    {String(safeHeroIndex + 1).padStart(2, '0')} / {String(heroPlates.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    className="ref-pager-btn"
                    onClick={() => stepHero(1)}
                    aria-label={copy.nextFrame}
                  >
                    <ArrowRight size={14} strokeWidth={1.3} />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 2. Centered Poetic Statement */}
        <section className="ref-statement">
          <div className="ed-container ed-container--narrow">
            <p className="ed-kicker">{heroTitle}</p>
            <h1 className="ref-statement-heading">{heroSubtitle}</h1>
            <p className="ref-statement-body">{heroInfo}</p>

            <div className="ref-statement-links">
              <button
                type="button"
                className="ref-link-action ref-link-action--solid"
                onClick={scrollToContact}
              >
                {quickBar?.contactCta || 'Contact Us'}
              </button>
              <Link to="/photography/gallery" className="ref-link-action">
                <ImageIcon size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>{galSectionCopy.openAll}</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 3. Independent Event / Category Galleries (Tight Grid) */}
        <section id="gallery" className="ref-section">
          <div className="ed-container">
            <div className="ref-section-head">
              <h2 className="ref-section-title">{galSectionCopy.title}</h2>
              <Link to="/photography/gallery" className="ref-underlined-link">
                <ImageIcon size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>{galSectionCopy.openAll}</span>
              </Link>
            </div>

            <div className="ref-galleries-grid">
              {galleries.map((gal) => (
                <Link
                  key={gal.id}
                  to={`/photography/gallery?gallery=${gal.id}`}
                  className="ref-gallery-card"
                >
                  <div className="ref-gallery-cover">
                    <img src={gal.cover} alt={gal.title} loading="lazy" decoding="async" />
                  </div>
                  <div className="ref-gallery-meta">
                    <div>
                      <h3>{gal.title}</h3>
                      <p>{gal.subtitle}</p>
                    </div>
                    <span className="ref-gallery-count">
                      {String(gal.count).padStart(2, '0')} {galSectionCopy.photos}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Jose Villa "The Book"-Inspired Single 50/50 Editorial Spread */}
        {activeChapter && (
          <section id="services" className="ref-section ref-section--paper">
            <div className="ed-container">
              <div className="ref-book-tabs" role="tablist" aria-label={copy.disciplinesLabel}>
                {chapters.map((chapter, idx) => {
                  const isActive = chapter.id === activeChapter.id;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`ref-book-tab ${isActive ? 'is-active' : ''}`}
                      onClick={() => setActiveChapterId(chapter.id)}
                    >
                      <span className="ref-book-num">{String(idx + 1).padStart(2, '0')}</span>
                      <span>{chapter.tabLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="ref-book-spread">
                <button
                  type="button"
                  className="ed-plate-trigger ref-book-media"
                  onClick={() => openLightboxBySrc(activeChapter.src)}
                  aria-label={activeChapter.heading}
                >
                  <img
                    src={activeChapter.src}
                    alt={activeChapter.heading}
                    loading="lazy"
                    decoding="async"
                  />
                </button>

                <div className="ref-book-copy">
                  <p className="ed-kicker">{activeChapter.eyebrow}</p>
                  <h2 className="ref-book-heading">{activeChapter.heading}</h2>
                  <p className="ref-book-prose">{activeChapter.body}</p>

                  <div className="ref-book-note">
                    <span className="ed-kicker">{activeChapter.noteTitle}</span>
                    <p>{activeChapter.noteBody}</p>
                  </div>

                  <div className="ref-book-actions">
                    {activeChapter.ctaTo ? (
                      <Link to={activeChapter.ctaTo} className="ref-underlined-link">
                        {activeChapter.ctaLabel}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="ref-underlined-link ref-underlined-link--btn"
                        onClick={scrollToContact}
                      >
                        {quickBar?.contactCta || 'Contact Us'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 5. Open Hairline Investment Index (4 Flagship Packages) */}
        {pricing && allTiers.length > 0 && (
          <section id="pricing" className="ref-section">
            <div className="ed-container ref-rates-container">
              <div className="ref-rates-head">
                <p className="ed-kicker">{pricing.kicker}</p>
                <h2 className="ref-section-title">{pricing.heading}</h2>
                <p className="ref-rates-sub">{pricing.subtitle}</p>
              </div>

              <div className="ref-rates-list">
                {allTiers.map((tier, idx) => (
                  <div key={tier.id} className="ref-rate-row">
                    <div className="ref-rate-left">
                      <span className="ref-rate-num">{String(idx + 1).padStart(2, '0')}</span>
                      <div className="ref-rate-info">
                        <span className="ref-rate-cat">{pricing.categories[tier.category]}</span>
                        <h3>{tier.title}</h3>
                        <p>{tier.summary}</p>
                        <span className="ref-rate-meta">
                          {tier.coverage} · {tier.turnaround}
                        </span>
                      </div>
                    </div>

                    <div className="ref-rate-right">
                      <div className="ref-rate-price">
                        <span>{tier.price}</span>
                        <small>{tier.unit}</small>
                      </div>
                      <div className="ref-rate-links">
                        <button
                          type="button"
                          className="ed-text-action"
                          onClick={() => setTierModalId(tier.id)}
                        >
                          {pricing.inspectTier}
                        </button>
                        <button
                          type="button"
                          className="ed-text-action ed-text-action--ink"
                          onClick={() => handlePricingInquire(tier)}
                        >
                          {pricing.inquireCta}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 6. Quiet Centered Editorial Inquiry */}
        <section id="contact" className="ref-section ref-section--ruled">
          <div className="ed-container ref-contact-container">
            <div className="ref-contact-head">
              <p className="ed-kicker">{t.nav.contact}</p>
              <h2 className="ref-section-title">{t.contact.heading}</h2>
              <p className="ref-contact-sub">{t.contact.description}</p>
              <p className="ref-contact-direct">
                <a href="mailto:dvcreativo@gmail.com">dvcreativo@gmail.com</a>
                <span> · {globalSettings.phone}</span>
              </p>
            </div>

            <form className="ref-contact-form" onSubmit={handleFormSubmit}>
              <div className="ref-contact-row">
                <div className="ed-field">
                  <label htmlFor="ed-name">{t.contact.nameLabel}</label>
                  <input
                    id="ed-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder={t.contact.namePlaceholder}
                  />
                </div>

                <div className="ed-field">
                  <label htmlFor="ed-email">{t.contact.emailLabel}</label>
                  <input
                    id="ed-email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder={t.contact.emailPlaceholder}
                  />
                </div>
              </div>

              <div className="ed-field">
                <label htmlFor="ed-message">{t.contact.detailsLabel}</label>
                <textarea
                  id="ed-message"
                  rows="3"
                  required
                  value={formData.message}
                  onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder={t.contact.detailsPlaceholder}
                />
              </div>

              <div className="ref-contact-foot">
                <button
                  type="submit"
                  className="ed-btn ed-btn--ink"
                  disabled={formStatus === 'loading'}
                >
                  {formStatus === 'loading' ? t.contact.sending : t.contact.submit}
                </button>
                {formStatus === 'success' && (
                  <p className="ed-form-msg is-ok">{t.contact.successMsg}</p>
                )}
                {formStatus === 'error' && (
                  <p className="ed-form-msg is-err">{t.contact.errorMsg}</p>
                )}
              </div>
            </form>
          </div>
        </section>
      </main>

      {/* Flat Archival White Tier Details Sheet */}
      {pricing && modalTier && (
        <div
          className="ed-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ed-tier-modal-title"
          onClick={() => setTierModalId(null)}
        >
          <div className="ed-modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ed-modal-top">
              <span className="ed-kicker">
                {pricing.categories[modalTier.category]} · {pricing.subFilters[modalTier.kind]}
              </span>
              <button
                type="button"
                className="ed-icon-close"
                onClick={() => setTierModalId(null)}
                aria-label={pricing.closeModal}
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            <h2 id="ed-tier-modal-title" className="ed-modal-title">
              {modalTier.title}
            </h2>
            <p className="ed-modal-summary">{modalTier.summary}</p>
            {modalTier.scopeBar && <p className="ed-modal-scope">{modalTier.scopeBar}</p>}
            {modalTier.note && <p className="ed-modal-note">{modalTier.note}</p>}

            <div className="ed-modal-facts">
              <div>
                <span className="ed-kicker">{pricing.colDelivery}</span>
                <p>{modalTier.coverage}</p>
                <span className="ed-modal-sub">{modalTier.turnaround}</span>
              </div>
              <div>
                <span className="ed-kicker">{pricing.colRate}</span>
                <p className="ed-modal-price">{modalTier.price}</p>
                <span className="ed-modal-sub">{modalTier.unit}</span>
              </div>
            </div>

            {Array.isArray(modalTier.deliverables) && modalTier.deliverables.length > 0 && (
              <div className="ed-modal-deliverables">
                <span className="ed-kicker">{pricing.includedLabel}</span>
                <ul>
                  {modalTier.deliverables.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              className="ed-btn ed-btn--ink ed-btn--full"
              onClick={() => handlePricingInquire(modalTier)}
            >
              {pricing.inquireCta}
            </button>
          </div>
        </div>
      )}

      {/* Pure White Museum Lightbox */}
      {activeFrame && (
        <div
          className="ed-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeFrame.galleryTitle} ${activeFrame.plateNumber}`}
          onClick={() => setLightboxIndex(null)}
        >
          <div className="ed-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <div className="ed-lightbox-top">
              <span className="ed-kicker">
                {activeFrame.galleryTitle} · {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                {String(allPhotos.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                className="ed-icon-close"
                onClick={() => setLightboxIndex(null)}
                aria-label={copy.closeLightbox}
              >
                <X size={20} strokeWidth={1.4} />
              </button>
            </div>

            <div className="ed-lightbox-stage">
              <button
                type="button"
                className="ed-lightbox-nav"
                onClick={() => stepLightbox(-1)}
                aria-label={copy.prevFrame}
              >
                <ArrowLeft size={20} strokeWidth={1.3} />
              </button>

              <img
                src={activeFrame.src}
                alt={`${activeFrame.galleryTitle} ${activeFrame.plateNumber}`}
                className="ed-lightbox-img"
              />

              <button
                type="button"
                className="ed-lightbox-nav"
                onClick={() => stepLightbox(1)}
                aria-label={copy.nextFrame}
              >
                <ArrowRight size={20} strokeWidth={1.3} />
              </button>
            </div>
          </div>
        </div>
      )}

      <EditorialPhotoFooter />
    </div>
  );
};

export default Photography;
