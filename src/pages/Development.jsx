import { useMemo, useState } from 'react';
import {
  Activity,
  Binary,
  Bot,
  Box,
  Compass,
  Cpu,
  Fingerprint,
  Globe,
  Layers,
  PenTool,
  Repeat,
  Smartphone,
} from 'lucide-react';
import Hero from '../components/Hero';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import { useAudio } from '../components/AudioProvider';
import './Development.css';

const MODULE_ICONS = {
  web: Globe,
  mobile: Smartphone,
  interactive: Box,
  systems: Cpu,
};

const PIXEL_FACES = [
  // 0: Sad
  [
    [2, 2, 2, 2], [7, 2, 2, 2],
    [4, 6, 3, 1], [3, 7, 1, 1], [7, 7, 1, 1], [2, 8, 1, 1], [8, 8, 1, 1],
  ],
  // 1: Neutral
  [
    [2, 2, 2, 2], [7, 2, 2, 2],
    [3, 7, 5, 1],
  ],
  // 2: Smile
  [
    [2, 2, 2, 2], [7, 2, 2, 2],
    [2, 6, 1, 1], [8, 6, 1, 1], [3, 7, 1, 1], [7, 7, 1, 1], [4, 8, 3, 1],
  ],
  // 3: Beaming Happy
  [
    [3, 2, 1, 1], [2, 3, 1, 1], [4, 3, 1, 1],
    [7, 2, 1, 1], [6, 3, 1, 1], [8, 3, 1, 1],
    [2, 6, 7, 1], [2, 7, 1, 1], [8, 7, 1, 1], [3, 8, 5, 1],
  ],
];

const PixelFace = ({ mood = 0, size = 18 }) => {
  const rects = PIXEL_FACES[mood] || PIXEL_FACES[0];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 11 11"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="dev-pixel-face"
    >
      {rects.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} />
      ))}
    </svg>
  );
};

const PRINCIPLE_META = [
  { mood: 0, code: '01', phase: 'machine', Icon: Repeat, slotClass: 'dev-node-slot--1', bridge: 'right' },
  { mood: 1, code: '02', phase: 'machine', Icon: Bot, slotClass: 'dev-node-slot--2', bridge: 'down' },
  { mood: 2, code: '03', phase: 'human', Icon: PenTool, slotClass: 'dev-node-slot--3', bridge: 'right' },
  { mood: 3, code: '04', phase: 'human', Icon: Fingerprint, slotClass: 'dev-node-slot--4', bridge: 'right' },
];

const Development = () => {
  const { lang, t } = useLanguage();
  const { getSectionWorks, sectionSettings } = useContent();
  const { playHoverChime, playClickPulse } = useAudio();
  const copy = t.development;
  const overrides = sectionSettings.development || {};
  const [activeModuleId, setActiveModuleId] = useState(copy.modules[0]?.id ?? 'web');
  const [activePrincipleIdx, setActivePrincipleIdx] = useState(0);

  const heroTitle = pickLocalized(overrides.heroTitle, lang, copy.heroTitle);
  const heroSubtitle = pickLocalized(overrides.heroSubtitle, lang, copy.heroSubtitle);
  const heroInfo = pickLocalized(overrides.heroInfo, lang, copy.heroInfo);

  const modules = useMemo(() => {
    const dbWorks = getSectionWorks('development');
    return copy.modules.map((mod, idx) => ({
      ...mod,
      src: dbWorks[idx]?.image_url || mod.src,
    }));
  }, [copy.modules, getSectionWorks]);

  const activeModule = useMemo(() => {
    return modules.find((m) => m.id === activeModuleId) || modules[0];
  }, [modules, activeModuleId]);

  const ActiveModuleIcon = MODULE_ICONS[activeModule?.id] || Cpu;
  const activePrinciple = copy.principles[activePrincipleIdx] || copy.principles[0];
  const activePrincipleMeta = PRINCIPLE_META[activePrincipleIdx] || PRINCIPLE_META[0];
  const ActivePrincipleIcon = activePrincipleMeta.Icon;

  const selectPrinciple = (idx) => {
    playClickPulse();
    setActivePrincipleIdx(idx);
  };

  return (
    <>
      <main style={{ position: 'relative', zIndex: 1 }}>
        <Hero
          title={heroTitle}
          subtitle={heroSubtitle}
          info={heroInfo}
        />

        {/* Interactive System Architecture & Blueprint Inspector */}
        <section id="services" className="dev-blueprint section-padding">
          <div className="container">
            <div className="dev-section-header">
              <span className="dev-kicker">{copy.blueprintKicker}</span>
              <h2 className="dev-heading">{copy.blueprintHeading}</h2>
              <p className="dev-subheading">{copy.blueprintSubheading}</p>
            </div>

            <div className="dev-matrix">
              {/* Left: Selectable System Modules with distinct discipline icons */}
              <div className="dev-module-list" role="tablist" aria-label={copy.blueprintHeading}>
                {copy.modules.map((mod) => {
                  const isActive = mod.id === activeModule?.id;
                  const ModIcon = MODULE_ICONS[mod.id] || Cpu;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`dev-module-btn ${isActive ? 'is-active' : ''}`}
                      onClick={() => {
                        playClickPulse();
                        setActiveModuleId(mod.id);
                      }}
                      onMouseEnter={playHoverChime}
                    >
                      <div className="dev-module-top">
                        <span className="dev-module-icon" aria-hidden="true">
                          <ModIcon size={15} strokeWidth={2} />
                        </span>
                        <span className="dev-module-tag">{mod.tag}</span>
                      </div>
                      <span className="dev-module-name">{mod.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Right: Live Blueprint Inspector Card */}
              {activeModule && (
                <div
                  id="gallery"
                  key={activeModule.id}
                  className="dev-inspector-card"
                  role="tabpanel"
                >
                  <div className="dev-inspector-bar">
                    <div className="dev-inspector-title-group">
                      <span className="dev-inspector-icon" aria-hidden="true">
                        <ActiveModuleIcon size={16} strokeWidth={2} />
                      </span>
                      <span className="dev-inspector-title">{activeModule.name}</span>
                    </div>
                    <span className="dev-inspector-tag">{activeModule.tag}</span>
                  </div>

                  <div className="dev-inspector-media">
                    <img
                      src={activeModule.src}
                      alt={activeModule.name}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>

                  <div className="dev-inspector-body">
                    <h3>{activeModule.headline}</h3>
                    <p>{activeModule.desc}</p>

                    <div className="dev-inspector-specs">
                      <div className="dev-spec-block">
                        <span className="dev-spec-label">{copy.stackLabel}</span>
                        <div className="dev-stack-chips">
                          {activeModule.stack.map((tech) => (
                            <span key={tech} className="dev-stack-chip">
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="dev-spec-block">
                        <span className="dev-spec-label">
                          <Layers size={13} strokeWidth={2} aria-hidden="true" />
                          <span>{copy.scopeLabel}</span>
                        </span>
                        <p className="dev-scope-text">{activeModule.scope}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Connected Architectural Node Matrix: AI Meets Human Workflow */}
        <section id="philosophy" className="dev-principles section-padding">
          <div className="container">
            <div className="dev-section-header">
              <span className="dev-kicker">{copy.principlesKicker}</span>
              <h2 className="dev-heading">{copy.principlesHeading}</h2>
              {copy.principlesSubheading && (
                <p className="dev-subheading">{copy.principlesSubheading}</p>
              )}
            </div>

            <div className={`dev-standards-shell dev-standards-shell--${activePrincipleMeta.phase}`}>
              {/* Subtle technical telemetry frame bar */}
              <div className="dev-standards-telemetry" aria-hidden="true">
                <span className={`dev-phase-pill dev-phase-pill--${activePrincipleMeta.phase}`}>
                  <span className="dev-phase-dot" />
                  <span>
                    PHASE :: {activePrincipleMeta.phase === 'human'
                      ? (copy.phaseHumanLabel || 'HUMAN DOMAIN')
                      : (copy.phaseMachineLabel || 'MACHINE OFFLOAD')}
                  </span>
                </span>
                <span>{copy.standardsFlowLabel || 'AI MEETS HUMAN'} // 0{activePrincipleIdx + 1}</span>
              </div>

              <div className="dev-standards-stage">
                {/* Left: Asymmetric Connected Square Node Matrix */}
                <div className="dev-standards-schematic">
                  <div
                    className="dev-node-grid"
                    role="tablist"
                    aria-label={copy.principlesHeading}
                  >
                    {copy.principles.slice(0, 4).map((principle, idx) => {
                      const meta = PRINCIPLE_META[idx];
                      const NodeIcon = meta.Icon;
                      const isActive = idx === activePrincipleIdx;
                      const isPassed = idx < activePrincipleIdx;
                      const isBridgeLit = activePrincipleIdx > idx || (idx === 3 && activePrincipleIdx === 3);

                      return (
                        <button
                          key={principle.title}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          className={[
                            'dev-node-tile',
                            meta.slotClass,
                            `dev-node-bridge--${meta.bridge}`,
                            isActive ? 'is-active' : '',
                            isPassed ? 'is-passed' : '',
                            isBridgeLit ? 'is-bridge-lit' : '',
                          ].filter(Boolean).join(' ')}
                          onClick={() => selectPrinciple(idx)}
                          onMouseEnter={playHoverChime}
                        >
                          <span className="dev-node-pip" aria-hidden="true">
                            <span className="dev-node-pip-dot" />
                          </span>

                          <span className="dev-node-mood" aria-hidden="true">
                            <PixelFace mood={meta.mood} size={15} />
                          </span>

                          <span className="dev-node-symbol" aria-hidden="true">
                            <NodeIcon size={24} strokeWidth={1.75} />
                          </span>

                          <span className="dev-node-label">{principle.title}</span>

                          <span className="dev-node-segments" aria-hidden="true">
                            {[0, 1, 2, 3].map((seg) => (
                              <span
                                key={seg}
                                className={`dev-node-seg ${seg <= idx ? 'is-filled' : ''}`}
                              />
                            ))}
                          </span>
                        </button>
                      );
                    })}

                    {/* Ambient negative-space corner-bracket tiles tied to the flow */}
                    <div
                      className={`dev-reticle-tile dev-reticle-slot--top ${activePrincipleIdx === 1 ? 'is-resonating' : ''}`}
                      aria-hidden="true"
                    >
                      <span className="dev-reticle-corner dev-reticle-corner--tl" />
                      <span className="dev-reticle-corner dev-reticle-corner--tr" />
                      <span className="dev-reticle-corner dev-reticle-corner--bl" />
                      <span className="dev-reticle-corner dev-reticle-corner--br" />
                      <span className="dev-reticle-icon">
                        <Binary size={20} strokeWidth={1.6} />
                      </span>
                    </div>

                    <div
                      className="dev-anchor-tile dev-anchor-slot--top-right"
                      aria-hidden="true"
                    >
                      <Layers size={20} strokeWidth={1.6} />
                      <span>04</span>
                    </div>

                    <div
                      className={`dev-reticle-tile dev-reticle-slot--bottom-left ${activePrincipleIdx === 2 ? 'is-resonating' : ''}`}
                      aria-hidden="true"
                    >
                      <span className="dev-reticle-corner dev-reticle-corner--tl" />
                      <span className="dev-reticle-corner dev-reticle-corner--tr" />
                      <span className="dev-reticle-corner dev-reticle-corner--bl" />
                      <span className="dev-reticle-corner dev-reticle-corner--br" />
                      <span className="dev-reticle-icon">
                        <Compass size={20} strokeWidth={1.6} />
                      </span>
                    </div>

                    <div
                      className={`dev-reticle-tile dev-reticle-slot--terminal ${activePrincipleIdx === 3 ? 'is-resonating' : ''}`}
                      aria-hidden="true"
                    >
                      <span className="dev-reticle-corner dev-reticle-corner--tl" />
                      <span className="dev-reticle-corner dev-reticle-corner--tr" />
                      <span className="dev-reticle-corner dev-reticle-corner--bl" />
                      <span className="dev-reticle-corner dev-reticle-corner--br" />
                      <span className="dev-reticle-icon">
                        <Activity size={20} strokeWidth={1.75} />
                      </span>
                    </div>
                  </div>

                  {/* Bottom Serpentine Capstone Track Bar (Pixel Mood Progression) */}
                  <div className="dev-capstone-zone">
                    <div className="dev-capstone-track" role="tablist" aria-label={copy.standardsAlignedLabel || 'Standards'}>
                      <span className="dev-capstone-rail" aria-hidden="true" />
                      <span
                        className="dev-capstone-rail-fill"
                        style={{ width: `calc((100% - 68px) * ${activePrincipleIdx / 3})` }}
                        aria-hidden="true"
                      />
                      {PRINCIPLE_META.map((meta, idx) => {
                        const isActive = idx === activePrincipleIdx;
                        const isPassed = idx < activePrincipleIdx;
                        return (
                          <button
                            key={meta.code}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-label={`${meta.code}: ${copy.principles[idx]?.title || ''}`}
                            className={`dev-capstone-node ${isActive ? 'is-active' : ''} ${isPassed ? 'is-passed' : ''}`}
                            onClick={() => selectPrinciple(idx)}
                            onMouseEnter={playHoverChime}
                          >
                            <PixelFace mood={meta.mood} size={20} />
                          </button>
                        );
                      })}
                    </div>

                    <div className="dev-capstone-status">
                      <span className="dev-capstone-count">
                        0{activePrincipleIdx + 1} / 0{copy.principles.length}
                      </span>
                      <span className="dev-capstone-label">
                        {copy.standardsAlignedLabel || 'STANDARDS ALIGNED'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Live Standard Specification Readout */}
                {activePrinciple && (
                  <div
                    key={activePrinciple.title}
                    className="dev-standard-readout"
                    role="tabpanel"
                  >
                    <div className="dev-readout-top">
                      <span className="dev-readout-icon" aria-hidden="true">
                        <ActivePrincipleIcon size={20} strokeWidth={1.9} />
                      </span>
                      <div className="dev-readout-meta">
                        <span className="dev-readout-code">
                          <span>NODE {activePrincipleMeta.code}</span>
                          {activePrinciple.layer && (
                            <span className="dev-readout-layer">{activePrinciple.layer}</span>
                          )}
                          <PixelFace mood={activePrincipleMeta.mood} size={13} />
                        </span>
                        <h3>{activePrinciple.title}</h3>
                      </div>
                    </div>

                    <p className="dev-readout-body">{activePrinciple.body}</p>

                    <div className="dev-readout-index">
                      {copy.principles.slice(0, 4).map((principle, idx) => {
                        const meta = PRINCIPLE_META[idx];
                        const isActive = idx === activePrincipleIdx;
                        return (
                          <button
                            key={principle.title}
                            type="button"
                            className={`dev-readout-row ${isActive ? 'is-active' : ''}`}
                            onClick={() => selectPrinciple(idx)}
                            onMouseEnter={playHoverChime}
                          >
                            <span className="dev-readout-row-mood" aria-hidden="true">
                              <PixelFace mood={meta.mood} size={16} />
                            </span>
                            <span className="dev-readout-row-title">{principle.title}</span>
                            <span className="dev-readout-row-bar" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <Contact />
      </main>
      <Footer />
    </>
  );
};

export default Development;
