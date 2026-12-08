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

const PRICING_CATEGORIES = ['all', 'editorial', 'events', 'product', 'weddings'];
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

  const diptychs = useMemo(() => {
    return copy.diptychs.map((spread, idx) => ({
      ...spread,
      src: frames[idx]?.src || spread.src,
    }));
  }, [copy.diptychs, frames]);

  const leadFrame = frames[0] || null;
  const lookbookFrames = frames.slice(1, 7);

  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [pricingCategory, setPricingCategory] = useState('all');
  const [pricingKind, setPricingKind] = useState('all');
  const [tierModalId, setTierModalId] = useState(null);
  const [formData, setFormData] = useState(() => ({
    name: '',
    email: '',
    message: location.state?.prefillMessage || '',
  }));
  const [formStatus, setFormStatus] = useState('idle');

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
        {/* Editorial Split Cover: Opening Statement + Flagship Plate in One Viewport */}
        <section className="ed-opening">
          <div className="ed-container">
            <div className="ed-cover-grid">
              <div className="ed-cover-copy">
                <p className="ed-kicker">{heroTitle}</p>
                <h1 className="ed-display-title">{heroSubtitle}</h1>
                <p className="ed-lead-prose">{heroInfo}</p>

                <div className="ed-opening-actions">
                  <button
                    type="button"
                    className="ed-btn ed-btn--ink"
                    onClick={scrollToContact}
                  >
                    {quickBar?.contactCta || 'Contact Us'}
                  </button>

                  <Link to="/photography/gallery" className="ed-btn ed-btn--line">
                    <ImageIcon size={14} strokeWidth={1.6} aria-hidden="true" />
                    <span>
                      {quickBar?.galleryCta || 'View Full Gallery'} ({String(allGalleryCount).padStart(2, '0')})
                    </span>
                  </Link>
                </div>
              </div>

              {leadFrame && (
                <figure className="ed-flagship-plate">
                  <button
                    type="button"
                    className="ed-plate-trigger"
                    onClick={() => setLightboxIndex(0)}
                    aria-label={leadFrame.title}
                  >
                    <img src={leadFrame.src} alt={leadFrame.title} decoding="async" />
                  </button>
                  <figcaption className="ed-plate-caption">
                    <span className="ed-plate-num">01</span>
                    <span className="ed-plate-title">{leadFrame.title}</span>
                    <span className="ed-plate-meta">
                      {leadFrame.tag} · {leadFrame.meta}
                    </span>
                  </figcaption>
                </figure>
              )}
            </div>
          </div>
        </section>

        {/* I. Selected Works (Compact 3-Column Editorial Contact Wall) */}
        <section id="gallery" className="ed-section ed-section--ruled">
          <div className="ed-container">
            <div className="ed-section-head">
              <div className="ed-section-title-group">
                <span className="ed-roman">I.</span>
                <div>
                  <span className="ed-kicker">{copy.contactSheetLabel}</span>
                  <h2 className="ed-section-title">{copy.contactSheetHeading}</h2>
                </div>
              </div>

              <Link to="/photography/gallery" className="ed-inline-link">
                <ImageIcon size={14} strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {quickBar?.seeFullGallery || 'See Full Gallery'} ({String(allGalleryCount).padStart(2, '0')})
                </span>
              </Link>
            </div>

            <div className="ed-lookbook-grid">
              {lookbookFrames.map((frame, idx) => {
                const plateIndex = idx + 1;
                return (
                  <figure key={frame.id} className="ed-lookbook-item">
                    <button
                      type="button"
                      className="ed-plate-trigger"
                      onClick={() => setLightboxIndex(plateIndex)}
                      aria-label={`${frame.title}. ${copy.contactSheetHint}`}
                    >
                      <img
                        src={frame.src}
                        alt={frame.title}
                        loading="lazy"
                        decoding="async"
                      />
                    </button>
                    <figcaption className="ed-plate-caption">
                      <span className="ed-plate-num">
                        {String(plateIndex + 1).padStart(2, '0')}
                      </span>
                      <span className="ed-plate-title">{frame.title}</span>
                      <span className="ed-plate-meta">{frame.tag}</span>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          </div>
        </section>

        {/* II. Rates & Commission Index (Compact 2-Column Printed Rate Grid) */}
        {pricing && (
          <section id="pricing" className="ed-section ed-section--ruled">
            <div className="ed-container">
              <div className="ed-section-head">
                <div className="ed-section-title-group">
                  <span className="ed-roman">II.</span>
                  <div>
                    <span className="ed-kicker">{pricing.kicker}</span>
                    <h2 className="ed-section-title">{pricing.heading}</h2>
                  </div>
                </div>

                {availableSubFilters.length > 1 && (
                  <div className="ed-ledger-subtabs" role="group" aria-label={pricing.colService}>
                    {availableSubFilters.map((subKey) => (
                      <button
                        key={subKey}
                        type="button"
                        className={`ed-subtab-btn ${pricingKind === subKey ? 'is-active' : ''}`}
                        aria-pressed={pricingKind === subKey}
                        onClick={() => setPricingKind(subKey)}
                      >
                        {pricing.subFilters[subKey]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="ed-ledger-controls">
                <div className="ed-ledger-tabs" role="tablist" aria-label={pricing.heading}>
                  {PRICING_CATEGORIES.map((key) => {
                    const isActive = pricingCategory === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`ed-tab-btn ${isActive ? 'is-active' : ''}`}
                        onClick={() => handleCategoryChange(key)}
                      >
                        <span>{pricing.categories[key]}</span>
                        <span className="ed-tab-count">
                          {String(categoryCounts[key] || 0).padStart(2, '0')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ed-ledger-grid">
                {filteredTiers.map((tier) => (
                  <article key={tier.id} className="ed-ledger-card">
                    <div className="ed-ledger-card-top">
                      <span className="ed-ledger-kind">
                        {pricing.categories[tier.category]} · {pricing.subFilters[tier.kind]}
                      </span>
                      <span className="ed-ledger-price-inline">
                        <strong>{tier.price}</strong>
                        <small>{tier.unit}</small>
                      </span>
                    </div>

                    <h3 className="ed-ledger-title">{tier.title}</h3>
                    <p className="ed-ledger-summary">{tier.summary}</p>

                    <div className="ed-ledger-card-foot">
                      <span className="ed-ledger-meta-inline">
                        {tier.coverage} · {tier.turnaround}
                      </span>
                      <div className="ed-ledger-actions">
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
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* III. Disciplines, 3-Column Editorial Studies & Weddings House */}
        <section id="services" className="ed-section ed-section--ruled">
          <div className="ed-container">
            <div className="ed-section-head ed-section-head--tight">
              <div className="ed-section-title-group">
                <span className="ed-roman">III.</span>
                <div>
                  <span className="ed-kicker">{copy.disciplinesLabel}</span>
                  <h2 className="ed-section-title">{copy.servicesTitle}</h2>
                </div>
              </div>
            </div>

            <ul className="ed-disciplines-list">
              {copy.services.map((service) => (
                <li key={service}>{service}</li>
              ))}
            </ul>

            <div className="ed-studies-grid">
              {diptychs.map((spread) => (
                <article key={spread.id} className="ed-study-card">
                  <button
                    type="button"
                    className="ed-plate-trigger ed-study-media"
                    onClick={() => openLightboxBySrc(spread.src)}
                    aria-label={spread.heading}
                  >
                    <img src={spread.src} alt={spread.heading} loading="lazy" decoding="async" />
                  </button>

                  <div className="ed-study-body">
                    <span className="ed-kicker">{spread.eyebrow}</span>
                    <h3 className="ed-study-title">{spread.heading}</h3>
                    <p className="ed-study-prose">{spread.body}</p>
                    <div className="ed-study-note">
                      <span className="ed-note-label">{spread.noteTitle}</span>
                      <span className="ed-note-text">{spread.noteBody}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div className="ed-weddings-band">
              <div className="ed-weddings-copy">
                <span className="ed-kicker">{copy.weddingsBridgeKicker}</span>
                <h3>{copy.weddingsBridgeTitle}</h3>
                <p>{copy.weddingsBridgeDesc}</p>
              </div>
              <Link to="/weddings" className="ed-btn ed-btn--line">
                {copy.weddingsBridgeCta}
              </Link>
            </div>
          </div>
        </section>

        {/* IV. Compact Editorial Inquiry Band */}
        <section id="contact" className="ed-section ed-section--ruled">
          <div className="ed-container">
            <div className="ed-contact-grid">
              <div className="ed-contact-copy">
                <div className="ed-section-title-group">
                  <span className="ed-roman">IV.</span>
                  <div>
                    <span className="ed-kicker">{t.nav.contact}</span>
                    <h2 className="ed-section-title">{t.contact.heading}</h2>
                  </div>
                </div>
                <p className="ed-section-sub">{t.contact.description}</p>
                <div className="ed-contact-direct">
                  <a href={`mailto:${globalSettings.email}`}>{globalSettings.email}</a>
                  <span>
                    {globalSettings.phone} · {globalSettings.location || t.footer.location}
                  </span>
                </div>
              </div>

              <form className="ed-contact-form" onSubmit={handleFormSubmit}>
                <div className="ed-contact-row">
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

                <div className="ed-contact-submit-row">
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

      {/* Pure White Museum Lightbox (Zero Animation) */}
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
