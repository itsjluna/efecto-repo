import { useMemo, useState } from 'react';
import { Compass, Radio, TrendingUp } from 'lucide-react';
import Hero from '../components/Hero';
import ServicesList from '../components/ServicesList';
import Gallery from '../components/Gallery';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import { useAudio } from '../components/AudioProvider';
import './Marketing.css';

const PILLAR_ICONS = {
  identity: Compass,
  presence: Radio,
  momentum: TrendingUp,
};

const Marketing = () => {
  const { lang, t } = useLanguage();
  const { getSectionWorks, sectionSettings } = useContent();
  const { playHoverChime, playClickPulse } = useAudio();
  const copy = t.marketing;
  const overrides = sectionSettings.marketing || {};
  const [activePillarId, setActivePillarId] = useState(copy.pillars[0]?.id ?? 'identity');

  const heroTitle = pickLocalized(overrides.heroTitle, lang, copy.heroTitle);
  const heroSubtitle = pickLocalized(overrides.heroSubtitle, lang, copy.heroSubtitle);
  const heroInfo = pickLocalized(overrides.heroInfo, lang, copy.heroInfo);

  const dbMarketingWorks = useMemo(() => getSectionWorks('marketing'), [getSectionWorks]);

  const pillars = useMemo(
    () =>
      copy.pillars.map((pillar, idx) => ({
        ...pillar,
        src: dbMarketingWorks[idx]?.image_url || pillar.src,
      })),
    [copy.pillars, dbMarketingWorks]
  );

  const activePillar = useMemo(() => {
    return pillars.find((p) => p.id === activePillarId) || pillars[0];
  }, [pillars, activePillarId]);

  const marketingItems = useMemo(() => {
    const textBlocks = [
      { id: 't1', type: 'text', size: 'small', title: copy.items.t1Title, content: copy.items.t1Content },
      { id: 't2', type: 'text', size: 'small', title: copy.items.t2Title, content: copy.items.t2Content },
      { id: 't3', type: 'text', size: 'small', title: copy.items.t3Title, content: copy.items.t3Content },
      { id: 't4', type: 'text', size: 'medium', title: copy.items.t4Title, content: copy.items.t4Content },
    ];
    const imageItems = dbMarketingWorks.length
      ? dbMarketingWorks.map((w) => ({
          id: w.id,
          type: 'image',
          src: w.image_url || '/gallery1.jpg',
          size: w.bento_size || 'medium',
          title: pickLocalized(w.title, lang, 'Campaign'),
        }))
      : [
          { id: 1, type: 'image', src: '/gallery5.jpg', size: 'large', title: copy.items[1] },
          { id: 2, type: 'image', src: '/gallery3.jpg', size: 'small', title: copy.items[2] },
          { id: 3, type: 'image', src: '/gallery1.jpg', size: 'medium', title: copy.items[3] },
          { id: 4, type: 'image', src: '/gallery7.jpg', size: 'medium', title: copy.items[4] },
          { id: 5, type: 'image', src: '/gallery4.jpg', size: 'large', title: copy.items[5] },
          { id: 6, type: 'image', src: '/gallery2.jpg', size: 'medium', title: copy.items[6] },
          { id: 7, type: 'image', src: '/gallery6.jpg', size: 'wide', title: copy.items[7] },
        ];

    // Interleave editorial text blocks cleanly between DB image tiles
    const merged = [];
    let textIdx = 0;
    imageItems.forEach((img, idx) => {
      merged.push(img);
      if ((idx === 1 || idx === 3 || idx === 5) && textBlocks[textIdx]) {
        merged.push(textBlocks[textIdx++]);
        if (idx === 3 && textBlocks[textIdx]) {
          merged.push(textBlocks[textIdx++]);
        }
      }
    });
    while (textIdx < textBlocks.length) {
      merged.push(textBlocks[textIdx++]);
    }
    return merged;
  }, [dbMarketingWorks, copy.items, lang]);

  return (
    <>
      <main style={{ position: 'relative', zIndex: 1 }}>
        <Hero
          title={heroTitle}
          subtitle={heroSubtitle}
          info={heroInfo}
        />

        {/* Kinetic Dual-Track Marquee (Signature to Digital & Marketing) */}
        <ServicesList services={copy.services} title={copy.servicesTitle} />

        {/* Interactive 3-Pillar Strategy Stage */}
        <section id="strategy" className="marketing-strategy section-padding">
          <div className="container">
            <div className="marketing-strategy-header">
              <div>
                <span className="marketing-kicker">{copy.strategyKicker}</span>
                <h2 className="marketing-heading">{copy.strategyHeading}</h2>
              </div>

              <div className="marketing-tabs-wrap">
                <span className="marketing-tab-active-label" aria-live="polite">
                  {activePillar?.label}
                </span>
                <div className="marketing-tabs" role="tablist" aria-label={copy.strategyHeading}>
                  {copy.pillars.map((pillar) => {
                    const isActive = pillar.id === activePillar?.id;
                    const Icon = PILLAR_ICONS[pillar.id] || Compass;
                    return (
                      <button
                        key={pillar.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={pillar.label}
                        title={pillar.label}
                        className={`marketing-tab ${isActive ? 'is-active' : ''}`}
                        onClick={() => {
                          playClickPulse();
                          setActivePillarId(pillar.id);
                        }}
                        onMouseEnter={playHoverChime}
                      >
                        <Icon size={17} strokeWidth={2} aria-hidden="true" />
                        <span className="marketing-tab-tooltip" aria-hidden="true">
                          {pillar.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {activePillar && (
              <div key={activePillar.id} className="marketing-stage-card" role="tabpanel">
                <div className="marketing-stage-copy">
                  <span className="marketing-pillar-pill">{activePillar.label}</span>
                  <h3>{activePillar.headline}</h3>
                  <p>{activePillar.body}</p>

                  <div className="marketing-deliverables">
                    <span className="marketing-kicker">{copy.deliverablesLabel}</span>
                    <div className="marketing-chips">
                      {activePillar.deliverables.map((item) => (
                        <span key={item} className="marketing-chip">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="marketing-stage-media">
                  <img
                    src={activePillar.src}
                    alt={activePillar.label}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 3D Bento Campaign Wall */}
        <Gallery items={marketingItems} />

        <Contact />
      </main>
      <Footer />
    </>
  );
};

export default Marketing;
