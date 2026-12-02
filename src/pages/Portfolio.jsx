import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Camera, Check, Code2, LayoutGrid, Megaphone, X } from 'lucide-react';
import Hero from '../components/Hero';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import { useAudio } from '../components/AudioProvider';
import './Portfolio.css';

const FILTER_ITEMS = [
  { key: 'all', Icon: LayoutGrid },
  { key: 'photography', Icon: Camera },
  { key: 'marketing', Icon: Megaphone },
  { key: 'development', Icon: Code2 },
];

const Portfolio = () => {
  const { lang, t } = useLanguage();
  const { getSectionWorks, publishedPartners, sectionSettings } = useContent();
  const { playHoverChime, playClickPulse } = useAudio();
  const copy = t.portfolio;
  const overrides = sectionSettings.portfolio || {};

  const heroTitle = pickLocalized(overrides.heroTitle, lang, copy.heroTitle);
  const heroSubtitle = pickLocalized(overrides.heroSubtitle, lang, copy.heroSubtitle);
  const heroInfo = pickLocalized(overrides.heroInfo, lang, copy.heroInfo);

  const archiveWorks = useMemo(() => {
    const dbWorks = getSectionWorks('archive');
    if (!dbWorks.length) return copy.works;
    return dbWorks.map((w) => ({
      id: w.id,
      year: w.year || '2026',
      region: w.region || 'US · Canada · Mexico',
      category: w.category || 'photography',
      categoryLabel: copy.filters[w.category] || w.category,
      title: pickLocalized(w.title, lang, 'Untitled'),
      summary: pickLocalized(w.summary, lang, ''),
      narrative: pickLocalized(w.narrative, lang, pickLocalized(w.summary, lang, '')),
      deliverables: pickLocalized(w.deliverables, lang, []),
      src: w.image_url || '/gallery1.jpg',
    }));
  }, [getSectionWorks, copy.works, copy.filters, lang]);

  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [drawerWorkId, setDrawerWorkId] = useState(null);

  const filteredWorks = useMemo(() => {
    if (activeFilter === 'all') return archiveWorks;
    return archiveWorks.filter((work) => work.category === activeFilter);
  }, [activeFilter, archiveWorks]);

  const activeWork = useMemo(() => {
    return filteredWorks.find((w) => w.id === selectedId) || filteredWorks[0] || archiveWorks[0];
  }, [filteredWorks, selectedId, archiveWorks]);

  const drawerWork = useMemo(() => {
    if (drawerWorkId == null) return null;
    return archiveWorks.find((w) => w.id === drawerWorkId) || null;
  }, [drawerWorkId, archiveWorks]);

  useEffect(() => {
    if (!drawerWork) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setDrawerWorkId(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerWork]);

  const openCaseStudy = (work) => {
    playClickPulse();
    setSelectedId(work.id);
    setDrawerWorkId(work.id);
  };

  const closeCaseStudy = () => {
    playClickPulse();
    setDrawerWorkId(null);
  };

  const handleCommissionClick = () => {
    playClickPulse();
    setDrawerWorkId(null);
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <main style={{ position: 'relative', zIndex: 1 }}>
        <Hero
          title={heroTitle}
          subtitle={heroSubtitle}
          info={heroInfo}
        />

        {/* Exhibition Catalog & Filterable Index */}
        <section id="gallery" className="archive-exhibition section-padding">
          <div className="container">
            <div className="archive-header">
              <div>
                <span className="archive-kicker">{copy.indexKicker}</span>
                <h2 className="archive-heading">{copy.indexHeading}</h2>
              </div>

              <div className="archive-filters-wrap">
                <span className="archive-filter-active-label" aria-live="polite">
                  {copy.filters[activeFilter]}
                </span>
                <div className="archive-filters" role="tablist" aria-label={copy.indexHeading}>
                  {FILTER_ITEMS.map(({ key, Icon }) => {
                    const isActive = activeFilter === key;
                    const label = copy.filters[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={label}
                        title={label}
                        className={`archive-filter-btn ${isActive ? 'is-active' : ''}`}
                        onClick={() => {
                          playClickPulse();
                          setActiveFilter(key);
                        }}
                        onMouseEnter={playHoverChime}
                      >
                        <Icon size={17} strokeWidth={2} aria-hidden="true" />
                        <span className="archive-filter-tooltip" aria-hidden="true">
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="archive-selector-layout">
              {/* Left: 2-Column Visual Thumbnail Selector Rail */}
              <div className="archive-thumb-rail">
                <div className="archive-thumb-grid" role="listbox" aria-label={copy.indexHeading}>
                  {filteredWorks.map((work, idx) => {
                    const isSelected = activeWork?.id === work.id;
                    return (
                      <button
                        key={work.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        aria-label={work.title}
                        title={work.title}
                        className={`archive-thumb-tile ${isSelected ? 'is-selected' : ''}`}
                        onMouseEnter={() => {
                          setSelectedId(work.id);
                          playHoverChime();
                        }}
                        onFocus={() => setSelectedId(work.id)}
                        onClick={() => {
                          if (isSelected) {
                            openCaseStudy(work);
                          } else {
                            playClickPulse();
                            setSelectedId(work.id);
                          }
                        }}
                      >
                        <img
                          src={work.src}
                          alt={work.title}
                          loading="lazy"
                          decoding="async"
                        />
                        <span className="archive-thumb-index" aria-hidden="true">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {isSelected && (
                          <span className="archive-thumb-check" aria-hidden="true">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Expansive Cinematic Stage + Floating Liquid Glass Detail Card */}
              {activeWork && (
                <div className="archive-hero-stage">
                  <div
                    className="archive-stage-canvas"
                    onClick={() => openCaseStudy(activeWork)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openCaseStudy(activeWork);
                      }
                    }}
                    aria-label={`${copy.inspectCta}: ${activeWork.title}`}
                  >
                    <img
                      key={activeWork.id}
                      src={activeWork.src}
                      alt={activeWork.title}
                      className="archive-stage-img"
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="archive-stage-scrim" aria-hidden="true" />
                    <p className="archive-stage-caption">{activeWork.summary}</p>
                  </div>

                  {/* Floating Liquid Glass Project Dossier Card */}
                  <div className="archive-floating-card">
                    <div className="archive-floating-head">
                      <h3>{activeWork.title}</h3>
                      <span className="archive-floating-sub">
                        {activeWork.categoryLabel} · {activeWork.year}
                      </span>
                    </div>

                    {Array.isArray(activeWork.deliverables) && activeWork.deliverables.length > 0 && (
                      <ul className="archive-floating-list">
                        {activeWork.deliverables.slice(0, 4).map((item) => (
                          <li key={item}>
                            <span className="archive-floating-bullet" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="archive-floating-actions">
                      <button
                        type="button"
                        className="archive-floating-cta"
                        onClick={() => openCaseStudy(activeWork)}
                        onMouseEnter={playHoverChime}
                      >
                        <span>{copy.inspectCta}</span>
                        <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Bold Compact Trusted-By Liquid Glass Carousel */}
        <section id="partners" className="archive-partners section-padding">
          <div className="container">
            <h2 className="archive-partners-heading">{copy.partnersTitle}</h2>
          </div>

          <div className="archive-partners-carousel">
            <div className="archive-partners-track">
              {[0, 1].map((dupIndex) => (
                <div
                  key={dupIndex}
                  className="archive-partners-group"
                  aria-hidden={dupIndex === 1 ? 'true' : undefined}
                >
                  {publishedPartners.map((partner, idx) => {
                    const indexLabel = String(idx + 1).padStart(2, '0');
                    const inner = (
                      <>
                        <div className="archive-partner-top">
                          <span className="archive-partner-index">{indexLabel}</span>
                          {partner.url && (
                            <span className="archive-partner-mark" aria-hidden="true">
                              <ArrowUpRight size={16} strokeWidth={2} />
                            </span>
                          )}
                        </div>
                        <span className="archive-partner-name">{partner.name}</span>
                      </>
                    );

                    return partner.url ? (
                      <a
                        key={`${dupIndex}-${partner.id || partner.name}`}
                        href={partner.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={dupIndex === 1 ? -1 : undefined}
                        className="archive-partner-card"
                        onMouseEnter={playHoverChime}
                      >
                        {inner}
                      </a>
                    ) : (
                      <div
                        key={`${dupIndex}-${partner.id || partner.name}`}
                        className="archive-partner-card"
                        onMouseEnter={playHoverChime}
                      >
                        {inner}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>

        <Contact />
      </main>

      {/* Expandable Case-Study Liquid Glass Drawer */}
      <div
        className={`archive-drawer-backdrop ${drawerWork ? 'is-open' : ''}`}
        onClick={closeCaseStudy}
        aria-hidden="true"
      />
      <aside
        className={`archive-drawer ${drawerWork ? 'is-open' : ''}`}
        aria-hidden={!drawerWork}
        aria-labelledby="archive-drawer-title"
      >
        {drawerWork && (
          <div className="archive-drawer-inner">
            <div className="archive-drawer-top">
              <span className="archive-drawer-badge">{drawerWork.categoryLabel}</span>
              <button
                type="button"
                className="archive-drawer-close"
                onClick={closeCaseStudy}
                onMouseEnter={playHoverChime}
                aria-label={copy.closeDrawer}
                title={copy.closeDrawer}
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>

            <div className="archive-drawer-media">
              <img src={drawerWork.src} alt={drawerWork.title} decoding="async" />
            </div>

            <h2 id="archive-drawer-title" className="archive-drawer-title">
              {drawerWork.title}
            </h2>
            <p className="archive-drawer-narrative">{drawerWork.narrative}</p>

            <div className="archive-drawer-facts">
              <div>
                <span className="archive-fact-label">{copy.drawerYearLabel}</span>
                <span className="archive-fact-value">{drawerWork.year}</span>
              </div>
              <div>
                <span className="archive-fact-label">{copy.drawerRegionLabel}</span>
                <span className="archive-fact-value">{drawerWork.region}</span>
              </div>
            </div>

            <div className="archive-drawer-scope">
              <span className="archive-fact-label">{copy.drawerScopeLabel}</span>
              <div className="archive-drawer-chips">
                {drawerWork.deliverables.map((item) => (
                  <span key={item} className="archive-chip">{item}</span>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary archive-drawer-cta"
              onClick={handleCommissionClick}
              onMouseEnter={playHoverChime}
            >
              {copy.drawerInquireCta}
            </button>
          </div>
        )}
      </aside>

      <Footer />
    </>
  );
};

export default Portfolio;
