import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Image as ImageIcon, X } from 'lucide-react';
import {
  EditorialPhotoFooter,
  EditorialPhotoHeader,
} from '../components/EditorialPhotoChrome';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import './Photography.css';

const PRICING_CATEGORIES = ['editorial', 'events', 'product', 'weddings', 'all'];
const PRICING_SUBFILTERS = ['all', 'package', 'addon'];

const Photography = () => {
  const { lang, t } = useLanguage();
  const location = useLocation();
  const { getSectionWorks, sectionSettings, globalSettings } = useContent();
  const copy = t.photography;
  const quickBar = copy.quickBar;
  const overrides = sectionSettings.photography || {};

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

  const allGalleryCount = useMemo(() => {
    const photoWorks = getSectionWorks('photography');
    const weddingWorks = getSectionWorks('weddings');
    const ids = new Set([
      ...photoWorks.map((w) => w.id || w.image_url),
      ...weddingWorks.map((w) => w.id || w.image_url),
    ]);
    return ids.size || frames.length;
  }, [getSectionWorks, frames.length]);

  // Combine editorial diptychs + weddings house into a single Jose Villa "The Book"-style tabbed 50/50 feature
  const chapters = useMemo(() => {
    const editorialChapters = (copy.diptychs || []).map((spread, idx) => ({
      id: spread.id,
      tabLabel: spread.eyebrow,
      eyebrow: spread.eyebrow,
      heading: spread.heading,
      body: spread.body,
      noteTitle: spread.noteTitle,
      noteBody: spread.noteBody,
      src: frames[idx]?.src || spread.src,
      ctaTo: null,
      ctaLabel: null,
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
        src: frames[frames.length - 1]?.src || '/gallery5.jpg',
        ctaTo: '/weddings',
        ctaLabel: copy.weddingsBridgeCta,
      },
    ];
  }, [copy.diptychs, copy.weddingsBridgeTitle, copy.weddingsBridgeKicker, copy.weddingsBridgeDesc, copy.weddingsBridgeCta, copy.disciplinesLabel, copy.services, frames]);

  const heroPlates = useMemo(() => frames.slice(0, 5), [frames]);
  const featuredTopPair = useMemo(() => frames.slice(1, 3), [frames]);
  const featuredBottomTrio = useMemo(() => frames.slice(3, 6), [frames]);

  const [heroIndex, setHeroIndex] = useState(0);
  const [activeChapterId, setActiveChapterId] = useState(null);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [pricingCategory, setPricingCategory] = useState('editorial');
  const [pricingKind, setPricingKind] = useState('all');
  const [tierModalId, setTierModalId] = useState(null);
  const [formData, setFormData] = useState(() => ({
    name: '',
    email: '',
    message: location.state?.prefillMessage || '',
  }));
  const [formStatus, setFormStatus] = useState('idle');

  const safeHeroIndex = heroPlates.length ? heroIndex % heroPlates.length : 0;
  const activeHeroPlate = heroPlates[safeHeroIndex] || null;
  const activeChapter =
    chapters.find((c) => c.id === activeChapterId) || chapters[0] || null;
  const activeFrame = lightboxIndex != null ? frames[lightboxIndex] : null;

  const pricing = copy.pricing;
  const allTiers = useMemo(() => pricing?.tiers || [], [pricing]);

  const categoryCounts = useMemo(() => {
    const counts = { all: allTiers.length };
    allTiers.forEach((tier) => {
      counts[tier.category] = (counts[tier.category] || 0) + 1;
    });
    return counts;
  }, [allTiers]);

  const categoryTiers = useMemo(() => {
    if (pricingCategory === 'all') return allTiers;
    return allTiers.filter((tier) => tier.category === pricingCategory);
  }, [allTiers, pricingCategory]);

  const availableSubFilters = useMemo(() => {
    return PRICING_SUBFILTERS.filter((subKey) => {
      if (subKey === 'all') return true;
      return categoryTiers.some((tier) => tier.kind === subKey);
    });
  }, [categoryTiers]);

  const filteredTiers = useMemo(() => {
    if (pricingKind === 'all') return categoryTiers;
    return categoryTiers.filter((tier) => tier.kind === pricingKind);
  }, [categoryTiers, pricingKind]);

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

  const frameCount = frames.length;

  const stepHero = (delta) => {
    if (!heroPlates.length) return;
    setHeroIndex((prev) => (prev + delta + heroPlates.length) % heroPlates.length);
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
    const idx = frames.findIndex((f) => f.src === src);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  const handleCategoryChange = (nextCat) => {
    setPricingCategory(nextCat);
    setPricingKind('all');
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
        {/* 1. Image-First Hero Showcase (Corbin Gurkin / Erich McVey / Benj Haisch pattern) */}
        {activeHeroPlate && (
          <section className="ref-hero" aria-label={heroTitle}>
            <div className="ref-hero-frame">
              <button
                type="button"
                className="ed-plate-trigger ref-hero-img-btn"
                onClick={() => openLightboxBySrc(activeHeroPlate.src)}
                aria-label={activeHeroPlate.title}
              >
                <img
                  src={activeHeroPlate.src}
                  alt={activeHeroPlate.title}
                  decoding="async"
                />
              </button>

              <div className="ref-hero-bar">
                <span className="ref-hero-caption">
                  <em>{activeHeroPlate.title}</em> — {activeHeroPlate.tag}
                </span>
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

        {/* 2. Centered Poetic Statement + Quiet Inline Links (Directly beneath Hero Image) */}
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
                <span>
                  {quickBar?.seeFullGallery || 'See Full Gallery'} ({String(allGalleryCount).padStart(2, '0')})
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* 3. Borderless Selected Works Gallery (2-Up Diptych + 3-Up Folio, before Pricing) */}
        <section id="gallery" className="ref-section">
          <div className="ed-container">
            <div className="ref-section-head">
              <div>
                <p className="ed-kicker">{copy.contactSheetLabel}</p>
                <h2 className="ref-section-title">{copy.contactSheetHeading}</h2>
              </div>
              <Link to="/photography/gallery" className="ref-underlined-link">
                <ImageIcon size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>{quickBar?.seeFullGallery || 'See Full Gallery'}</span>
              </Link>
            </div>

            {featuredTopPair.length > 0 && (
              <div className="ref-folio-pair">
                {featuredTopPair.map((frame) => (
                  <figure key={frame.id} className="ref-folio-figure">
                    <button
                      type="button"
                      className="ed-plate-trigger ref-folio-media ref-folio-media--pair"
                      onClick={() => openLightboxBySrc(frame.src)}
                      aria-label={frame.title}
                    >
                      <img src={frame.src} alt={frame.title} loading="lazy" decoding="async" />
                    </button>
                    <figcaption className="ref-folio-caption">
                      <span className="ref-folio-title">{frame.title}</span>
                      <span className="ref-folio-tag">{frame.tag}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}

            {featuredBottomTrio.length > 0 && (
              <div className="ref-folio-trio">
                {featuredBottomTrio.map((frame) => (
                  <figure key={frame.id} className="ref-folio-figure">
                    <button
                      type="button"
                      className="ed-plate-trigger ref-folio-media ref-folio-media--trio"
                      onClick={() => openLightboxBySrc(frame.src)}
                      aria-label={frame.title}
                    >
                      <img src={frame.src} alt={frame.title} loading="lazy" decoding="async" />
                    </button>
                    <figcaption className="ref-folio-caption">
                      <span className="ref-folio-title">{frame.title}</span>
                      <span className="ref-folio-tag">{frame.tag}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}

            <div className="ref-folio-foot">
              <Link to="/photography/gallery" className="ref-underlined-link">
                <ImageIcon size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>
                  {quickBar?.galleryCta || 'View Full Gallery'} — {String(allGalleryCount).padStart(2, '0')}{' '}
                  {quickBar?.framesUnit || 'frames'}
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* 4. Jose Villa "The Book"-Inspired Single 50/50 Editorial Feature Spread */}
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

        {/* 5. Open Hairline Investment & Packages Index (No Boxy Cards) */}
        {pricing && (
          <section id="pricing" className="ref-section">
            <div className="ed-container ref-rates-container">
              <div className="ref-rates-head">
                <p className="ed-kicker">{pricing.kicker}</p>
                <h2 className="ref-section-title">{pricing.heading}</h2>
                <p className="ref-rates-sub">{pricing.subtitle}</p>
              </div>

              <div className="ref-rates-nav">
                <div className="ref-rates-tabs" role="tablist" aria-label={pricing.heading}>
                  {PRICING_CATEGORIES.map((key) => {
                    const isActive = pricingCategory === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`ref-rate-tab ${isActive ? 'is-active' : ''}`}
                        onClick={() => handleCategoryChange(key)}
                      >
                        <span>{pricing.categories[key]}</span>
                        <small>{String(categoryCounts[key] || 0).padStart(2, '0')}</small>
                      </button>
                    );
                  })}
                </div>

                {availableSubFilters.length > 1 && (
                  <div className="ref-rates-subtabs" role="group" aria-label={pricing.colService}>
                    {availableSubFilters.map((subKey) => (
                      <button
                        key={subKey}
                        type="button"
                        className={`ref-rate-subtab ${pricingKind === subKey ? 'is-active' : ''}`}
                        aria-pressed={pricingKind === subKey}
                        onClick={() => setPricingKind(subKey)}
                      >
                        {pricing.subFilters[subKey]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="ref-rates-list">
                {filteredTiers.map((tier) => (
                  <div key={tier.id} className="ref-rate-row">
                    <div className="ref-rate-info">
                      <h3>{tier.title}</h3>
                      <p>{tier.summary}</p>
                      <span className="ref-rate-meta">
                        {tier.coverage} · {tier.turnaround}
                      </span>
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

        {/* 6. Quiet Centered Editorial Inquiry (Jose Villa / Corbin Gurkin Contact Pattern) */}
        <section id="contact" className="ref-section ref-section--ruled">
          <div className="ed-container ref-contact-container">
            <div className="ref-contact-head">
              <p className="ed-kicker">{t.nav.contact}</p>
              <h2 className="ref-section-title">{t.contact.heading}</h2>
              <p className="ref-contact-sub">{t.contact.description}</p>
              <p className="ref-contact-direct">
                <a href={`mailto:${globalSettings.email}`}>{globalSettings.email}</a>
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
          aria-label={activeFrame.title}
          onClick={() => setLightboxIndex(null)}
        >
          <div className="ed-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <div className="ed-lightbox-top">
              <span className="ed-kicker">
                {String(lightboxIndex + 1).padStart(2, '0')} / {String(frames.length).padStart(2, '0')} ·{' '}
                {activeFrame.tag}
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
                alt={activeFrame.title}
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

            <div className="ed-lightbox-caption">
              <h3>{activeFrame.title}</h3>
              {activeFrame.caption && <p>{activeFrame.caption}</p>}
            </div>
          </div>
        </div>
      )}

      <EditorialPhotoFooter />
    </div>
  );
};

export default Photography;
