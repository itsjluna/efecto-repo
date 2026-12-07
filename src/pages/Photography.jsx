import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Aperture,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Eye,
  Focus,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  Mail,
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

const PRICING_FILTERS = [
  { key: 'all', Icon: LayoutGrid },
  { key: 'editorial', Icon: Aperture },
  { key: 'events', Icon: Users },
  { key: 'product', Icon: Focus },
  { key: 'weddings', Icon: Heart },
];

const PRICING_SUBFILTERS = ['all', 'package', 'addon'];

const Photography = () => {
  const { lang, t } = useLanguage();
  const location = useLocation();
  const { getSectionWorks, sectionSettings } = useContent();
  const { playHoverChime, playClickPulse } = useAudio();
  const copy = t.photography;
  const quickBar = copy.quickBar;
  const overrides = sectionSettings.photography || {};
  const filmstripRef = useRef(null);
  const pricingRowsRef = useRef(null);
  const pricingTrackRef = useRef(null);
  const pricingThumbRef = useRef(null);
  const scrollDragRef = useRef({ active: false, startY: 0, startScrollTop: 0 });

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
  const [pricingCategory, setPricingCategory] = useState('all');
  const [pricingKind, setPricingKind] = useState('all');
  const [selectedTierId, setSelectedTierId] = useState(null);
  const [tierModalId, setTierModalId] = useState(null);
  const [contactPrefill, setContactPrefill] = useState(null);
  const [scrollState, setScrollState] = useState({
    hasOverflow: false,
    isDragging: false,
  });
  const activeFrame = lightboxIndex != null ? frames[lightboxIndex] : null;
  const previewStack = useMemo(() => frames.slice(0, 3), [frames]);

  const effectivePrefill = useMemo(() => {
    if (contactPrefill) return contactPrefill;
    if (location.state?.prefillMessage) {
      return { text: location.state.prefillMessage, token: `nav-${location.key}` };
    }
    return null;
  }, [contactPrefill, location.key, location.state]);

  useEffect(() => {
    const targetId = location.hash
      ? location.hash.slice(1)
      : location.state?.prefillMessage
        ? 'contact'
        : null;
    if (targetId) {
      const timer = setTimeout(() => {
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth' });
        }
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [location.hash, location.state]);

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

  const activeTier = useMemo(() => {
    return (
      filteredTiers.find((tier) => tier.id === selectedTierId) ||
      filteredTiers[0] ||
      allTiers[0] ||
      null
    );
  }, [filteredTiers, selectedTierId, allTiers]);

  const modalTier = useMemo(() => {
    if (!tierModalId) return null;
    return allTiers.find((tier) => tier.id === tierModalId) || null;
  }, [tierModalId, allTiers]);

  useEffect(() => {
    if (!modalTier) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setTierModalId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [modalTier]);

  const syncPricingScroll = useCallback(() => {
    const listEl = pricingRowsRef.current;
    const trackEl = pricingTrackRef.current;
    const thumbEl = pricingThumbRef.current;
    if (!listEl) return;

    const { scrollTop, scrollHeight, clientHeight } = listEl;
    const maxScroll = Math.max(0, scrollHeight - clientHeight);
    const hasOverflow = maxScroll > 4;

    if (trackEl && thumbEl && hasOverflow) {
      const trackHeight = trackEl.clientHeight || Math.max(0, clientHeight - 8);
      const thumbHeight = Math.max(36, Math.round((clientHeight / scrollHeight) * trackHeight));
      const travel = Math.max(0, trackHeight - thumbHeight);
      const progress = maxScroll > 0 ? scrollTop / maxScroll : 0;
      thumbEl.style.height = `${thumbHeight}px`;
      thumbEl.style.transform = `translate3d(0, ${progress * travel}px, 0)`;
    }

    setScrollState((prev) => {
      if (prev.hasOverflow === hasOverflow) return prev;
      return { ...prev, hasOverflow };
    });
  }, []);

  useEffect(() => {
    const listEl = pricingRowsRef.current;
    if (!listEl) return;
    listEl.scrollTop = 0;

    const frame = requestAnimationFrame(syncPricingScroll);
    const handleScroll = () => syncPricingScroll();
    listEl.addEventListener('scroll', handleScroll, { passive: true });

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(syncPricingScroll);
      resizeObserver.observe(listEl);
      if (pricingTrackRef.current) resizeObserver.observe(pricingTrackRef.current);
    }
    window.addEventListener('resize', syncPricingScroll, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      listEl.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', syncPricingScroll);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [filteredTiers.length, pricingCategory, pricingKind, syncPricingScroll]);

  const handleTrackPointerDown = (event) => {
    const listEl = pricingRowsRef.current;
    const trackEl = pricingTrackRef.current;
    const thumbEl = pricingThumbRef.current;
    if (!listEl || !trackEl || !thumbEl) return;

    const rect = trackEl.getBoundingClientRect();
    const maxScroll = Math.max(0, listEl.scrollHeight - listEl.clientHeight);
    if (maxScroll <= 0) return;

    const isThumb = event.target === thumbEl;
    if (!isThumb) {
      const clickY = event.clientY - rect.top;
      const thumbHeight = thumbEl.clientHeight || 40;
      const travel = Math.max(1, rect.height - thumbHeight);
      const ratio = Math.min(1, Math.max(0, (clickY - thumbHeight / 2) / travel));
      listEl.scrollTo({ top: ratio * maxScroll, behavior: 'smooth' });
      playClickPulse();
      return;
    }

    event.preventDefault();
    scrollDragRef.current = {
      active: true,
      startY: event.clientY,
      startScrollTop: listEl.scrollTop,
    };
    setScrollState((prev) => ({ ...prev, isDragging: true }));
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleTrackPointerMove = (event) => {
    if (!scrollDragRef.current.active) return;
    const listEl = pricingRowsRef.current;
    const trackEl = pricingTrackRef.current;
    const thumbEl = pricingThumbRef.current;
    if (!listEl || !trackEl || !thumbEl) return;

    const maxScroll = Math.max(0, listEl.scrollHeight - listEl.clientHeight);
    const travel = Math.max(1, trackEl.clientHeight - (thumbEl.clientHeight || 40));
    const deltaY = event.clientY - scrollDragRef.current.startY;
    const nextScrollTop = scrollDragRef.current.startScrollTop + (deltaY / travel) * maxScroll;
    listEl.scrollTop = Math.min(maxScroll, Math.max(0, nextScrollTop));
  };

  const handleTrackPointerUp = (event) => {
    if (!scrollDragRef.current.active) return;
    scrollDragRef.current.active = false;
    setScrollState((prev) => ({ ...prev, isDragging: false }));
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleCategoryChange = (nextCategory) => {
    playClickPulse();
    setPricingCategory(nextCategory);
    setPricingKind('all');
  };

  const openTierModal = (tier) => {
    playClickPulse();
    setSelectedTierId(tier.id);
    setTierModalId(tier.id);
  };

  const closeTierModal = () => {
    playClickPulse();
    setTierModalId(null);
  };

  const scrollToContact = () => {
    playClickPulse();
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handlePricingInquire = () => {
    playClickPulse();
    if (modalTier) {
      const prefix = quickBar?.inquirePrefix || 'Interested in photography package:';
      setContactPrefill({
        text: `${prefix} ${modalTier.title} (${modalTier.price})`,
        token: Date.now(),
      });
    }
    setTierModalId(null);
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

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

        {/* Quick Action Strip: Immediate Contact + Full Gallery Preview Pill */}
        <section className="photo-quickbar-section" aria-label={quickBar?.contactCta || 'Quick Actions'}>
          <div className="container">
            <div className="photo-quickbar-dock">
              <button
                type="button"
                className="photo-quickbar-pill photo-quickbar-pill--primary"
                onClick={scrollToContact}
                onMouseEnter={playHoverChime}
              >
                <span className="photo-quickbar-icon" aria-hidden="true">
                  <Mail size={16} strokeWidth={2.1} />
                </span>
                <span className="photo-quickbar-copy">
                  <span className="photo-quickbar-label">
                    {quickBar?.contactCta || 'Contact Us'}
                  </span>
                  <span className="photo-quickbar-sub">
                    {quickBar?.contactHint || 'Book a shoot or request a quote'}
                  </span>
                </span>
                <ArrowUpRight size={17} strokeWidth={2.2} className="photo-quickbar-arrow" aria-hidden="true" />
              </button>

              <Link
                to="/photography/gallery"
                className="photo-quickbar-pill photo-quickbar-pill--gallery"
                onClick={playClickPulse}
                onMouseEnter={playHoverChime}
              >
                <span className="photo-quickbar-thumbs" aria-hidden="true">
                  {previewStack.map((thumb, idx) => (
                    <span
                      key={thumb.id || idx}
                      className="photo-quickbar-thumb"
                      style={{ zIndex: previewStack.length - idx }}
                    >
                      <img src={thumb.src} alt="" loading="lazy" decoding="async" />
                    </span>
                  ))}
                </span>
                <span className="photo-quickbar-copy">
                  <span className="photo-quickbar-label">
                    {quickBar?.galleryCta || 'View Full Gallery'}
                  </span>
                  <span className="photo-quickbar-sub">
                    {String(frames.length).padStart(2, '0')} {quickBar?.framesUnit || 'frames'} · Glass Exhibition
                  </span>
                </span>
                <ArrowUpRight size={17} strokeWidth={2.2} className="photo-quickbar-arrow" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Horizontal Contact Sheet Filmstrip (Selected Works before Pricing) */}
        <section id="gallery" className="photo-sheet-section section-padding">
          <div className="container">
            <div className="photo-sheet-header">
              <div>
                <span className="photo-kicker">{copy.contactSheetLabel}</span>
                <h2 className="photo-heading">{copy.contactSheetHeading}</h2>
                <p className="photo-subhint">{copy.contactSheetHint}</p>
              </div>

              <div className="photo-sheet-controls">
                <Link
                  to="/photography/gallery"
                  className="photo-sheet-gallery-cta"
                  onClick={playClickPulse}
                  onMouseEnter={playHoverChime}
                >
                  <ImageIcon size={15} strokeWidth={2.1} aria-hidden="true" />
                  <span>{quickBar?.seeFullGallery || 'See Full Gallery'}</span>
                  <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
                </Link>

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

              {/* Finale Liquid Glass Portal Card into Full Avant-Garde Gallery */}
              <article className="photo-frame-card photo-frame-card--finale">
                <Link
                  to="/photography/gallery"
                  className="photo-finale-trigger"
                  onClick={playClickPulse}
                  onMouseEnter={playHoverChime}
                >
                  <div className="photo-finale-mosaic" aria-hidden="true">
                    {previewStack.map((thumb, idx) => (
                      <div key={thumb.id || idx} className="photo-finale-tile">
                        <img src={thumb.src} alt="" loading="lazy" decoding="async" />
                      </div>
                    ))}
                    <div className="photo-finale-badge">
                      <ImageIcon size={14} strokeWidth={2.2} />
                      <span>{String(frames.length).padStart(2, '0')}+</span>
                    </div>
                  </div>
                  <div className="photo-finale-body">
                    <span className="photo-kicker">{quickBar?.cardKicker || 'FULL EXHIBITION'}</span>
                    <h3>{quickBar?.cardTitle || 'See Full Gallery'}</h3>
                    <p>{quickBar?.cardSub || 'Explore dynamic masonry, editorial spreads, and interactive proofing.'}</p>
                    <span className="photo-finale-cta">
                      <span>{quickBar?.seeFullGallery || 'See Full Gallery'}</span>
                      <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </article>
            </div>
          </div>
        </section>

        {/* Photography Price Table (Marathon Split Layout in Liquid Glass Aesthetic) */}
        {pricing && (
          <section id="pricing" className="photo-pricing-section section-padding">
            <div className="container">
              <div className="photo-pricing-header">
                <div className="photo-pricing-heading-block">
                  <span className="photo-kicker">{pricing.kicker}</span>
                  <h2 className="photo-heading">{pricing.heading}</h2>
                  <p className="photo-subhint">{pricing.subtitle}</p>
                </div>

                {/* Circle Icon Pill Filter Toggle (Matches Archive View) */}
                <div className="photo-pricing-filters-wrap">
                  <span className="photo-pricing-filter-active-label" aria-live="polite">
                    {pricing.categories[pricingCategory]}
                  </span>
                  <div
                    className="photo-pricing-filters"
                    role="tablist"
                    aria-label={pricing.heading}
                  >
                    {PRICING_FILTERS.map(({ key, Icon }) => {
                      const isActive = pricingCategory === key;
                      const label = pricing.categories[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-label={label}
                          title={label}
                          className={`photo-pricing-filter-btn ${isActive ? 'is-active' : ''}`}
                          onClick={() => handleCategoryChange(key)}
                          onMouseEnter={playHoverChime}
                        >
                          <Icon size={17} strokeWidth={2} aria-hidden="true" />
                          <span className="photo-pricing-filter-tooltip" aria-hidden="true">
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="photo-pricing-layout">
                {/* Left Sidebar Rail: Compact Marathon Category & Sub-Filter Tree */}
                <aside className="photo-pricing-rail" aria-label={pricing.heading}>
                  <nav className="photo-pricing-nav" aria-label={pricing.heading}>
                    {PRICING_FILTERS.map(({ key, Icon }) => {
                      const isSelectedCat = pricingCategory === key;
                      const count = categoryCounts[key] || 0;
                      return (
                        <div key={key} className="photo-pricing-nav-group">
                          <button
                            type="button"
                            className={`photo-pricing-cat-btn ${isSelectedCat ? 'is-active' : ''}`}
                            aria-pressed={isSelectedCat}
                            onClick={() => handleCategoryChange(key)}
                            onMouseEnter={playHoverChime}
                          >
                            <span className="photo-pricing-cat-left">
                              <span className="photo-pricing-cat-icon" aria-hidden="true">
                                <Icon size={14} strokeWidth={2} />
                              </span>
                              <span className="photo-pricing-cat-name">
                                {pricing.categories[key]}
                              </span>
                            </span>
                            <span className="photo-pricing-cat-count">
                              {String(count).padStart(2, '0')}
                            </span>
                          </button>

                          {isSelectedCat && availableSubFilters.length > 1 && (
                            <div className="photo-pricing-sublist">
                              {availableSubFilters.map((subKey) => {
                                const isSubActive = pricingKind === subKey;
                                return (
                                  <button
                                    key={subKey}
                                    type="button"
                                    className={`photo-pricing-sub-btn ${isSubActive ? 'is-active' : ''}`}
                                    aria-pressed={isSubActive}
                                    onClick={() => {
                                      playClickPulse();
                                      setPricingKind(subKey);
                                    }}
                                    onMouseEnter={playHoverChime}
                                  >
                                    {pricing.subFilters[subKey]}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </nav>
                </aside>

                {/* Right Main Column: Minimalist Responsive Liquid Glass Service Grid */}
                <div className="photo-pricing-board">
                  <div
                    className={[
                      'photo-pricing-viewport',
                      scrollState.hasOverflow ? 'has-overflow' : '',
                      scrollState.isDragging ? 'is-dragging' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div
                      ref={pricingRowsRef}
                      className="photo-pricing-rows"
                      aria-label={pricing.heading}
                    >
                      {filteredTiers.map((tier) => {
                        const isSelected = activeTier?.id === tier.id;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            aria-label={`${pricing.inspectTier}: ${tier.title} (${tier.price})`}
                            className={`photo-tier-card ${isSelected ? 'is-selected' : ''}`}
                            onMouseEnter={() => {
                              setSelectedTierId(tier.id);
                              playHoverChime();
                            }}
                            onFocus={() => setSelectedTierId(tier.id)}
                            onClick={() => openTierModal(tier)}
                          >
                            <div className="photo-tier-card-top">
                              <span className="photo-tier-kind-tag">
                                {pricing.subFilters[tier.kind]}
                              </span>
                              <span className="photo-tier-action" aria-hidden="true">
                                <Eye size={15} strokeWidth={2} />
                              </span>
                            </div>

                            <h3 className="photo-tier-card-title">{tier.title}</h3>

                            <div className="photo-tier-card-bottom">
                              <span className="photo-tier-price">{tier.price}</span>
                              <span className="photo-tier-unit">{tier.unit}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Liquid Glass Scroll Rail (replaces native OS scrollbar) */}
                    <div
                      ref={pricingTrackRef}
                      className="photo-pricing-scroll-track"
                      aria-hidden="true"
                      onPointerDown={handleTrackPointerDown}
                      onPointerMove={handleTrackPointerMove}
                      onPointerUp={handleTrackPointerUp}
                      onPointerCancel={handleTrackPointerUp}
                    >
                      <div ref={pricingThumbRef} className="photo-pricing-scroll-thumb" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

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

        <Contact
          key={effectivePrefill?.token || 'photo-contact'}
          initialMessage={effectivePrefill?.text || ''}
        />
      </main>

      {/* Tier Detail Liquid Glass Drawer (Unified Global Modal System) */}
      {pricing && (
        <>
          <div
            className={`photo-tier-drawer-backdrop ${modalTier ? 'is-open' : ''}`}
            onClick={closeTierModal}
            aria-hidden="true"
          />
          <aside
            className={`photo-tier-drawer ${modalTier ? 'is-open' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-hidden={!modalTier}
            aria-labelledby="photo-tier-drawer-title"
          >
            {modalTier && (
              <div className="photo-tier-drawer-inner">
                <div className="photo-tier-drawer-top">
                  <span className="photo-tier-drawer-badge">
                    {pricing.categories[modalTier.category]} · {pricing.subFilters[modalTier.kind]}
                  </span>
                  <button
                    type="button"
                    className="photo-tier-drawer-close"
                    onClick={closeTierModal}
                    onMouseEnter={playHoverChime}
                    aria-label={pricing.closeModal}
                    title={pricing.closeModal}
                  >
                    <X size={18} strokeWidth={2} />
                  </button>
                </div>

                <h2 id="photo-tier-drawer-title" className="photo-tier-drawer-title">
                  {modalTier.title}
                </h2>
                <p className="photo-tier-drawer-summary">{modalTier.summary}</p>
                {modalTier.scopeBar && (
                  <div className="photo-tier-drawer-bar">{modalTier.scopeBar}</div>
                )}
                <p className="photo-tier-drawer-note">{modalTier.note}</p>

                <div className="photo-tier-drawer-facts">
                  <div>
                    <span className="photo-tier-fact-label">{pricing.colDelivery}</span>
                    <span className="photo-tier-fact-value">{modalTier.coverage}</span>
                    <span className="photo-tier-fact-sub">{modalTier.turnaround}</span>
                  </div>
                  <div>
                    <span className="photo-tier-fact-label">{pricing.colRate}</span>
                    <span className="photo-tier-fact-value photo-tier-fact-price">
                      {modalTier.price}
                    </span>
                    <span className="photo-tier-fact-sub">{modalTier.unit}</span>
                  </div>
                </div>

                {Array.isArray(modalTier.deliverables) && modalTier.deliverables.length > 0 && (
                  <div className="photo-tier-drawer-scope">
                    <span className="photo-tier-fact-label">{pricing.includedLabel}</span>
                    <div className="photo-tier-drawer-chips">
                      {modalTier.deliverables.map((item) => (
                        <span key={item} className="photo-tier-chip">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-primary photo-tier-drawer-cta"
                  onClick={handlePricingInquire}
                  onMouseEnter={playHoverChime}
                >
                  <span>{pricing.inquireCta}</span>
                  <ArrowUpRight size={17} strokeWidth={2.1} aria-hidden="true" />
                </button>
              </div>
            )}
          </aside>
        </>
      )}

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
