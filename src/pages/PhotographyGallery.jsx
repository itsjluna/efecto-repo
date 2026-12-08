import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Check,
  Columns3,
  Copy,
  Grid3X3,
  Heart,
  Image as ImageIcon,
  Info,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  EditorialPhotoFooter,
  EditorialPhotoHeader,
} from '../components/EditorialPhotoChrome';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import './PhotographyGallery.css';

const STORAGE_KEY = 'efecto_gallery_selects_v1';
const SLIDESHOW_MS = 4800;

const VIEW_MODES = [
  { key: 'masonry', Icon: Columns3, labelKey: 'layoutMasonry' },
  { key: 'editorial', Icon: BookOpen, labelKey: 'layoutEditorial' },
  { key: 'contact', Icon: Grid3X3, labelKey: 'layoutContact' },
];

const SORT_MODES = ['curated', 'newest', 'title'];

function loadSavedSelects() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { favorites: [], notes: {} };
    const parsed = JSON.parse(raw);
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
    };
  } catch {
    return { favorites: [], notes: {} };
  }
}

const PhotographyGallery = () => {
  const { lang, t } = useLanguage();
  const { getSectionWorks } = useContent();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const photoCopy = t.photography;
  const gCopy = photoCopy.fullGallery;

  const allFrames = useMemo(() => {
    const photoWorks = getSectionWorks('photography');
    const weddingWorks = getSectionWorks('weddings');
    const seen = new Set();
    const merged = [];

    const pushWork = (w, collection) => {
      const key = w.id || w.image_url;
      if (!key || seen.has(key)) return;
      seen.add(key);
      merged.push({
        id: String(w.id),
        collection,
        src: w.image_url || '/gallery1.jpg',
        tag: pickLocalized(w.tag, lang, collection === 'weddings' ? 'WEDDINGS' : 'EDITORIAL'),
        meta: pickLocalized(w.meta, lang, w.year || '2026'),
        year: w.year || '2026',
        region: w.region || 'North America',
        title: pickLocalized(w.title, lang, 'Untitled'),
        caption: pickLocalized(w.summary, lang, ''),
        narrative: pickLocalized(w.narrative, lang, pickLocalized(w.summary, lang, '')),
        size: w.bento_size || 'medium',
      });
    };

    photoWorks.forEach((w) => pushWork(w, 'photography'));
    weddingWorks.forEach((w) => pushWork(w, 'weddings'));

    if (!merged.length) {
      return (photoCopy.frames || []).map((f, idx) => ({
        id: String(f.id || `frame-${idx + 1}`),
        collection: 'photography',
        src: f.src,
        tag: f.tag,
        meta: f.meta,
        year: '2026',
        region: 'North America',
        title: f.title,
        caption: f.caption,
        narrative: f.caption,
        size: idx % 4 === 0 ? 'large' : idx % 3 === 0 ? 'wide' : 'medium',
      }));
    }

    return merged;
  }, [getSectionWorks, lang, photoCopy.frames]);

  const initialView = VIEW_MODES.some((m) => m.key === searchParams.get('view'))
    ? searchParams.get('view')
    : 'masonry';
  const [viewMode, setViewMode] = useState(initialView);
  const [activeCollection, setActiveCollection] = useState(
    () => searchParams.get('collection') || 'all'
  );
  const [activeScene, setActiveScene] = useState(() => searchParams.get('scene') || 'all');
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [sortBy, setSortBy] = useState(() =>
    SORT_MODES.includes(searchParams.get('sort')) ? searchParams.get('sort') : 'curated'
  );

  const [savedState, setSavedState] = useState(loadSavedSelects);
  const favorites = savedState.favorites;
  const frameNotes = savedState.notes;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedState]);

  const [lightboxId, setLightboxId] = useState(() => searchParams.get('frame') || null);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [showHud, setShowHud] = useState(true);
  const [isSlideshow, setIsSlideshow] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedList, setCopiedList] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [sendStatus, setSendStatus] = useState('idle');
  const [clientForm, setClientForm] = useState({ name: '', contact: '' });

  const scrubberRef = useRef(null);
  const touchStartRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 460);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const syncParams = useCallback(
    (updates) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([k, v]) => {
            if (!v || v === 'all' || (k === 'sort' && v === 'curated')) {
              next.delete(k);
            } else {
              next.set(k, v);
            }
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const collectionTabs = useMemo(() => {
    const photoCount = allFrames.filter((f) => f.collection === 'photography').length;
    const weddingCount = allFrames.filter((f) => f.collection === 'weddings').length;
    const tabs = [{ key: 'all', label: gCopy.allFilter, count: allFrames.length }];
    if (weddingCount > 0) {
      tabs.push({
        key: 'photography',
        label: photoCopy.pricing?.categories?.editorial || 'Editorial & Brand',
        count: photoCount,
      });
      tabs.push({
        key: 'weddings',
        label: photoCopy.pricing?.categories?.weddings || 'Weddings',
        count: weddingCount,
      });
    }
    tabs.push({
      key: 'favorites',
      label: gCopy.favoritesFilter,
      count: favorites.length,
      isFavorites: true,
    });
    return tabs;
  }, [allFrames, favorites.length, gCopy.allFilter, gCopy.favoritesFilter, photoCopy.pricing?.categories]);

  const collectionFrames = useMemo(() => {
    if (activeCollection === 'all') return allFrames;
    if (activeCollection === 'favorites') {
      const favSet = new Set(favorites);
      return allFrames.filter((f) => favSet.has(f.id));
    }
    return allFrames.filter((f) => f.collection === activeCollection);
  }, [activeCollection, allFrames, favorites]);

  const sceneOptions = useMemo(() => {
    const map = new Map();
    collectionFrames.forEach((f) => {
      const label = (f.tag || '').trim();
      const key = label.toUpperCase();
      if (!key) return;
      if (!map.has(key)) map.set(key, { key, label, count: 1 });
      else map.get(key).count += 1;
    });
    return [
      { key: 'all', label: gCopy.allScenes || 'All Scenes', count: collectionFrames.length },
      ...Array.from(map.values()),
    ];
  }, [collectionFrames, gCopy.allScenes]);

  const visibleFrames = useMemo(() => {
    let list = collectionFrames;

    if (activeScene !== 'all') {
      list = list.filter((f) => (f.tag || '').trim().toUpperCase() === activeScene);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((f) =>
        [f.title, f.tag, f.meta, f.caption, f.narrative, f.region, f.year]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q))
      );
    }

    if (sortBy === 'newest') {
      list = [...list].sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    } else if (sortBy === 'title') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }, [collectionFrames, activeScene, searchQuery, sortBy]);

  const favoriteFrames = useMemo(() => {
    const favSet = new Set(favorites);
    return allFrames.filter((f) => favSet.has(f.id));
  }, [allFrames, favorites]);

  const hasActiveFilters =
    activeCollection !== 'all' ||
    activeScene !== 'all' ||
    searchQuery.trim() !== '' ||
    sortBy !== 'curated';

  const lightboxList = useMemo(() => {
    if (!lightboxId) return visibleFrames;
    const inVisible = visibleFrames.some((f) => f.id === lightboxId);
    return inVisible ? visibleFrames : allFrames;
  }, [lightboxId, visibleFrames, allFrames]);

  const lightboxIndex = useMemo(() => {
    if (!lightboxId) return -1;
    return lightboxList.findIndex((f) => f.id === lightboxId);
  }, [lightboxId, lightboxList]);

  const activeFrame = lightboxIndex >= 0 ? lightboxList[lightboxIndex] : null;

  const handleViewChange = (nextView) => {
    setViewMode(nextView);
    syncParams({ view: nextView });
  };

  const handleCollectionChange = (nextCol) => {
    setActiveCollection(nextCol);
    setActiveScene('all');
    syncParams({ collection: nextCol, scene: 'all' });
  };

  const handleSceneChange = (nextScene) => {
    setActiveScene(nextScene);
    syncParams({ scene: nextScene });
  };

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    syncParams({ q: value.trim() });
  };

  const cycleSort = () => {
    const nextIdx = (SORT_MODES.indexOf(sortBy) + 1) % SORT_MODES.length;
    const nextSort = SORT_MODES[nextIdx];
    setSortBy(nextSort);
    syncParams({ sort: nextSort });
  };

  const resetAllFilters = () => {
    setActiveCollection('all');
    setActiveScene('all');
    setSearchQuery('');
    setSortBy('curated');
    syncParams({ collection: 'all', scene: 'all', q: '', sort: 'curated' });
  };

  const toggleFavorite = useCallback((frameId, e) => {
    if (e) e.stopPropagation();
    setSavedState((prev) => {
      const exists = prev.favorites.includes(frameId);
      const nextFavs = exists
        ? prev.favorites.filter((id) => id !== frameId)
        : [...prev.favorites, frameId];
      return { ...prev, favorites: nextFavs };
    });
  }, []);

  const updateFrameNote = (frameId, value) => {
    setSavedState((prev) => {
      const hasFav = prev.favorites.includes(frameId);
      const nextFavs = value.trim() && !hasFav ? [...prev.favorites, frameId] : prev.favorites;
      return {
        favorites: nextFavs,
        notes: { ...prev.notes, [frameId]: value },
      };
    });
  };

  const clearAllFavorites = () => {
    setSavedState({ favorites: [], notes: {} });
  };

  const openLightbox = (frameId, startSlideshow = false) => {
    setIsZoomed(false);
    setLightboxId(frameId);
    setIsSlideshow(startSlideshow);
    syncParams({ frame: frameId });
  };

  const closeLightbox = useCallback(() => {
    setIsSlideshow(false);
    setIsZoomed(false);
    setLightboxId(null);
    syncParams({ frame: '' });
  }, [syncParams]);

  const stepLightbox = useCallback(
    (delta) => {
      if (!lightboxList.length) return;
      setIsZoomed(false);
      setLightboxId((prevId) => {
        const idx = lightboxList.findIndex((f) => f.id === prevId);
        const base = idx >= 0 ? idx : 0;
        const nextIdx = (base + delta + lightboxList.length) % lightboxList.length;
        const nextId = lightboxList[nextIdx].id;
        syncParams({ frame: nextId });
        return nextId;
      });
    },
    [lightboxList, syncParams]
  );

  useEffect(() => {
    if (!isSlideshow || !activeFrame) return;
    const timer = setInterval(() => stepLightbox(1), SLIDESHOW_MS);
    return () => clearInterval(timer);
  }, [isSlideshow, activeFrame, stepLightbox]);

  useEffect(() => {
    if (!activeFrame || !scrubberRef.current) return;
    const activeThumb = scrubberRef.current.querySelector('[data-active="true"]');
    if (activeThumb) {
      activeThumb.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
    }
  }, [activeFrame]);

  useEffect(() => {
    if (!activeFrame && !drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      const tagName = event.target?.tagName;
      const isTyping = tagName === 'INPUT' || tagName === 'TEXTAREA';

      if (event.key === 'Escape') {
        if (activeFrame) closeLightbox();
        else if (drawerOpen) setDrawerOpen(false);
        return;
      }

      if (!activeFrame || isTyping) return;

      if (event.key === 'ArrowRight') stepLightbox(1);
      else if (event.key === 'ArrowLeft') stepLightbox(-1);
      else if (event.key === 'f' || event.key === 'F') toggleFavorite(activeFrame.id);
      else if (event.key === 'z' || event.key === 'Z') setIsZoomed((z) => !z);
      else if (event.key === 'i' || event.key === 'I') setShowHud((h) => !h);
      else if (event.key === ' ') {
        event.preventDefault();
        setIsSlideshow((s) => !s);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeFrame, drawerOpen, closeLightbox, stepLightbox, toggleFavorite]);

  const handleStageClick = (e) => {
    if (!isZoomed) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setZoomOrigin({ x, y });
    }
    setIsZoomed((z) => !z);
  };

  const handleStageMouseMove = (e) => {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const handleStageTouchStart = (e) => {
    if (isZoomed || e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleStageTouchEnd = (e) => {
    if (!touchStartRef.current || isZoomed || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepLightbox(dx < 0 ? 1 : -1);
    }
  };

  const handleCopyFrameLink = async () => {
    if (!activeFrame) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('frame', activeFrame.id);
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleBookSimilar = (frame) => {
    setIsSlideshow(false);
    setLightboxId(null);
    const note = frameNotes[frame.id]?.trim();
    const msg = `${gCopy.bookSimilar}: "${frame.title}" (${frame.tag})${note ? `\nNote: ${note}` : ''}`;
    navigate('/photography#contact', { state: { prefillMessage: msg } });
  };

  const formatSelectionSummary = () => {
    return favoriteFrames
      .map((f, idx) => {
        const note = frameNotes[f.id]?.trim();
        return `${String(idx + 1).padStart(2, '0')}. ${f.title} [${f.tag}]${note ? ` — ${note}` : ''}`;
      })
      .join('\n');
  };

  const handleCopySelection = async () => {
    if (!favoriteFrames.length) return;
    try {
      await navigator.clipboard.writeText(formatSelectionSummary());
      setCopiedList(true);
      setTimeout(() => setCopiedList(false), 2200);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleSendSelection = async (e) => {
    e.preventDefault();
    if (!favoriteFrames.length || !clientForm.contact.trim()) return;
    setSendStatus('loading');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'Gallery Selection',
          name: clientForm.name.trim() || 'Gallery Visitor',
          email: clientForm.contact.trim(),
          contact: clientForm.contact.trim(),
          message: `Curated Gallery Selects (${favoriteFrames.length} frames):\n\n${formatSelectionSummary()}`,
        }),
      });
      if (!response.ok) throw new Error('Failed to send selection');
      setSendStatus('success');
      setClientForm({ name: '', contact: '' });
    } catch {
      setSendStatus('error');
    }
  };

  const sortLabelMap = {
    curated: gCopy.sortCurated || 'Curated',
    newest: gCopy.sortNewest || 'Newest',
    title: gCopy.sortTitle || 'A–Z',
  };

  return (
    <div className="ed-shell ed-gallery-page">
      <EditorialPhotoHeader />

      <main className="ed-main">
        {/* Quiet Archival Exhibition Header */}
        <section className="edg-header">
          <div className="ed-container">
            <div className="edg-header-top">
              <Link to="/photography" className="edg-back-link">
                <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>{gCopy.backToPhoto}</span>
              </Link>

              <div className="edg-header-actions">
                <button
                  type="button"
                  className="edg-action-btn"
                  onClick={() => visibleFrames.length && openLightbox(visibleFrames[0].id, true)}
                  disabled={!visibleFrames.length}
                >
                  <Play size={12} strokeWidth={1.6} aria-hidden="true" />
                  <span>{gCopy.slideshowStart}</span>
                </button>

                <button
                  type="button"
                  className={`edg-action-btn ${favorites.length > 0 ? 'is-ink' : ''}`}
                  onClick={() => setDrawerOpen(true)}
                >
                  <Heart
                    size={12}
                    strokeWidth={1.6}
                    fill={favorites.length > 0 ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span>
                    {gCopy.favoritesBtn} ({String(favorites.length).padStart(2, '0')})
                  </span>
                </button>
              </div>
            </div>

            <div className="edg-title-block">
              <span className="ed-kicker edg-kicker">
                <ImageIcon size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>{gCopy.kicker}</span>
                <span className="edg-counter">
                  — {String(visibleFrames.length).padStart(2, '0')} / {String(allFrames.length).padStart(2, '0')}{' '}
                  {gCopy.framesUnit}
                </span>
              </span>
              <h1 className="edg-title">{gCopy.title}</h1>
              <p className="edg-subtitle">{gCopy.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Flat 2-Tier Archival Filter & Navigation Bar */}
        <section className="edg-controls-wrap" aria-label={gCopy.title}>
          <div className="ed-container">
            <div className="edg-controls-primary">
              <div className="edg-tabs" role="tablist" aria-label={gCopy.title}>
                {collectionTabs.map((tab) => {
                  const isActive = activeCollection === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`edg-tab ${isActive ? 'is-active' : ''}`}
                      onClick={() => handleCollectionChange(tab.key)}
                    >
                      <span>{tab.label}</span>
                      <span className="edg-tab-count">{String(tab.count).padStart(2, '0')}</span>
                    </button>
                  );
                })}
              </div>

              <div className="edg-tools">
                <label className="edg-search">
                  <Search size={13} strokeWidth={1.6} aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder={gCopy.searchPlaceholder || 'Search scenes, titles, regions...'}
                    aria-label={gCopy.searchPlaceholder || 'Search gallery'}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="edg-search-clear"
                      onClick={() => handleSearchChange('')}
                      aria-label={gCopy.resetFilters || 'Clear search'}
                    >
                      <X size={12} strokeWidth={1.8} />
                    </button>
                  )}
                </label>

                <button
                  type="button"
                  className={`edg-tool-btn ${sortBy !== 'curated' ? 'is-active' : ''}`}
                  onClick={cycleSort}
                  title={gCopy.sortLabel || 'Sort order'}
                >
                  <ArrowUpDown size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>{sortLabelMap[sortBy]}</span>
                </button>

                <div className="edg-views" role="group" aria-label="Gallery layout mode">
                  {VIEW_MODES.map(({ key, Icon, labelKey }) => {
                    const isActive = viewMode === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`edg-view-btn ${isActive ? 'is-active' : ''}`}
                        aria-pressed={isActive}
                        onClick={() => handleViewChange(key)}
                        title={gCopy[labelKey]}
                      >
                        <Icon size={13} strokeWidth={1.5} aria-hidden="true" />
                        <span>{gCopy[labelKey]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {sceneOptions.length > 2 && (
              <div className="edg-controls-scenes">
                <div className="edg-scenes" role="group" aria-label={gCopy.scenesLabel || 'Scenes'}>
                  {sceneOptions.map((scene) => {
                    const isActive = activeScene === scene.key;
                    return (
                      <button
                        key={scene.key}
                        type="button"
                        className={`edg-scene-btn ${isActive ? 'is-active' : ''}`}
                        aria-pressed={isActive}
                        onClick={() => handleSceneChange(scene.key)}
                      >
                        <span>{scene.label}</span>
                        <span className="edg-scene-count">{scene.count}</span>
                      </button>
                    );
                  })}
                </div>

                {hasActiveFilters && (
                  <button type="button" className="edg-reset-btn" onClick={resetAllFilters}>
                    <RotateCcw size={11} strokeWidth={1.8} aria-hidden="true" />
                    <span>{gCopy.resetFilters || 'Reset'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Pure White Archival Exhibition Grid */}
        <section className="edg-stage">
          <div className="ed-container">
            {visibleFrames.length === 0 ? (
              <div className="edg-empty">
                <p>
                  {activeCollection === 'favorites' ? gCopy.emptyFavorites : gCopy.emptyFilter}
                </p>
                <button type="button" className="ed-btn ed-btn--line" onClick={resetAllFilters}>
                  {gCopy.resetFilters || gCopy.allFilter}
                </button>
              </div>
            ) : (
              <div className={`edg-grid edg-grid--${viewMode}`}>
                {visibleFrames.map((frame, index) => {
                  const isFav = favorites.includes(frame.id);
                  const isHeroSpread =
                    viewMode === 'editorial' && (index % 4 === 0 || frame.size === 'wide');
                  return (
                    <figure
                      key={frame.id}
                      className={`edg-plate edg-plate--${viewMode} ${isHeroSpread ? 'is-hero' : ''}`}
                    >
                      <button
                        type="button"
                        className="ed-plate-trigger edg-plate-img-btn"
                        onClick={() => openLightbox(frame.id, false)}
                        aria-label={`${frame.title} — ${frame.tag}`}
                      >
                        <img
                          src={frame.src}
                          alt={frame.title}
                          loading="lazy"
                          decoding="async"
                        />
                      </button>

                      <figcaption className="edg-plate-footer">
                        <div className="edg-plate-info">
                          <span className="edg-plate-num">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <div className="edg-plate-text">
                            <h3>{frame.title}</h3>
                            <span className="edg-plate-meta">
                              {frame.tag} · {frame.meta}
                            </span>
                            {viewMode === 'editorial' && (frame.narrative || frame.caption) && (
                              <p className="edg-plate-narrative">
                                {frame.narrative || frame.caption}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          className={`edg-heart-btn ${isFav ? 'is-favorited' : ''}`}
                          onClick={(e) => toggleFavorite(frame.id, e)}
                          aria-label={isFav ? gCopy.favoriteRemove : gCopy.favoriteAdd}
                          title={isFav ? gCopy.favoriteRemove : gCopy.favoriteAdd}
                        >
                          <Heart
                            size={14}
                            strokeWidth={1.6}
                            fill={isFav ? 'currentColor' : 'none'}
                          />
                        </button>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Quiet Closing Inquiry Band */}
        <section className="edg-outro">
          <div className="ed-container">
            <div className="edg-outro-box">
              <div>
                <span className="ed-kicker">{gCopy.outroKicker || 'COMMISSION EFECTO'}</span>
                <h2>{gCopy.outroTitle || 'Ready to shoot your next chapter?'}</h2>
                <p>{gCopy.outroSub}</p>
              </div>
              <div className="edg-outro-actions">
                <Link to="/photography#pricing" className="ed-btn ed-btn--line">
                  {t.nav.packages}
                </Link>
                <Link to="/photography#contact" className="ed-btn ed-btn--ink">
                  {photoCopy.quickBar?.contactCta || t.nav.contact}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Bottom-Right Utility Controls (No Animation) */}
      {!activeFrame && !drawerOpen && (showTopBtn || favorites.length > 0) && (
        <div className="edg-corner-bar">
          {showTopBtn && (
            <button
              type="button"
              className="edg-corner-btn"
              onClick={() => window.scrollTo({ top: 0, behavior: 'auto' })}
              aria-label={gCopy.backToTop || 'Back to top'}
              title={gCopy.backToTop || 'Back to top'}
            >
              <ArrowUp size={15} strokeWidth={1.5} />
            </button>
          )}
          {favorites.length > 0 && (
            <button
              type="button"
              className="edg-corner-btn edg-corner-btn--selects"
              onClick={() => setDrawerOpen(true)}
            >
              <Heart size={13} strokeWidth={1.6} fill="currentColor" aria-hidden="true" />
              <span>
                {String(favorites.length).padStart(2, '0')} {gCopy.favoritesBtn}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Pure White Museum Lightbox */}
      {activeFrame && (
        <div
          className="edg-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={activeFrame.title}
          onClick={closeLightbox}
        >
          <div className="edg-lb-inner" onClick={(e) => e.stopPropagation()}>
            <div className="edg-lb-topbar">
              <div className="edg-lb-meta">
                <span>
                  {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                  {String(lightboxList.length).padStart(2, '0')}
                </span>
                <span>{activeFrame.tag}</span>
                <span>{activeFrame.meta}</span>
              </div>

              <div className="edg-lb-tools">
                <button
                  type="button"
                  className={`edg-lb-btn ${copiedLink ? 'is-active' : ''}`}
                  onClick={handleCopyFrameLink}
                  title={copiedLink ? gCopy.linkCopied || 'Link copied' : gCopy.copyFrameLink || 'Copy frame link'}
                  aria-label={gCopy.copyFrameLink || 'Copy frame link'}
                >
                  {copiedLink ? <Check size={15} strokeWidth={1.6} /> : <Link2 size={15} strokeWidth={1.5} />}
                </button>

                <button
                  type="button"
                  className={`edg-lb-btn ${isSlideshow ? 'is-active' : ''}`}
                  onClick={() => setIsSlideshow((s) => !s)}
                  title={isSlideshow ? gCopy.slideshowPause : gCopy.slideshowStart}
                  aria-label={isSlideshow ? gCopy.slideshowPause : gCopy.slideshowStart}
                >
                  {isSlideshow ? <Pause size={15} strokeWidth={1.5} /> : <Play size={15} strokeWidth={1.5} />}
                </button>

                <button
                  type="button"
                  className={`edg-lb-btn ${isZoomed ? 'is-active' : ''}`}
                  onClick={() => setIsZoomed((z) => !z)}
                  title={isZoomed ? gCopy.zoomOut : gCopy.zoomIn}
                  aria-label={isZoomed ? gCopy.zoomOut : gCopy.zoomIn}
                >
                  {isZoomed ? <ZoomOut size={15} strokeWidth={1.5} /> : <ZoomIn size={15} strokeWidth={1.5} />}
                </button>

                <button
                  type="button"
                  className={`edg-lb-btn ${favorites.includes(activeFrame.id) ? 'is-favorited' : ''}`}
                  onClick={() => toggleFavorite(activeFrame.id)}
                  title={
                    favorites.includes(activeFrame.id) ? gCopy.favoriteRemove : gCopy.favoriteAdd
                  }
                  aria-label={
                    favorites.includes(activeFrame.id) ? gCopy.favoriteRemove : gCopy.favoriteAdd
                  }
                >
                  <Heart
                    size={15}
                    strokeWidth={1.5}
                    fill={favorites.includes(activeFrame.id) ? 'currentColor' : 'none'}
                  />
                </button>

                <button
                  type="button"
                  className={`edg-lb-btn ${showHud ? 'is-active' : ''}`}
                  onClick={() => setShowHud((h) => !h)}
                  title={gCopy.infoToggle}
                  aria-label={gCopy.infoToggle}
                >
                  <Info size={15} strokeWidth={1.5} />
                </button>

                <button
                  type="button"
                  className="edg-lb-btn"
                  onClick={closeLightbox}
                  title={photoCopy.closeLightbox}
                  aria-label={photoCopy.closeLightbox}
                >
                  <X size={17} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <div className={`edg-lb-body ${showHud ? 'with-hud' : ''}`}>
              <div
                className="edg-lb-stage"
                onTouchStart={handleStageTouchStart}
                onTouchEnd={handleStageTouchEnd}
              >
                <button
                  type="button"
                  className="edg-lb-nav"
                  onClick={() => stepLightbox(-1)}
                  aria-label={photoCopy.prevFrame}
                >
                  <ArrowLeft size={18} strokeWidth={1.4} />
                </button>

                <div
                  className={`edg-lb-canvas ${isZoomed ? 'is-zoomed' : ''}`}
                  onClick={handleStageClick}
                  onMouseMove={handleStageMouseMove}
                >
                  <img
                    src={activeFrame.src}
                    alt={activeFrame.title}
                    className="edg-lb-img"
                    style={
                      isZoomed
                        ? {
                            transform: 'scale(2)',
                            transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                          }
                        : undefined
                    }
                  />
                </div>

                <button
                  type="button"
                  className="edg-lb-nav"
                  onClick={() => stepLightbox(1)}
                  aria-label={photoCopy.nextFrame}
                >
                  <ArrowRight size={18} strokeWidth={1.4} />
                </button>
              </div>

              {showHud && (
                <aside className="edg-lb-hud">
                  <span className="ed-kicker">
                    {activeFrame.tag} · {activeFrame.year}
                  </span>
                  <h2 className="edg-hud-title">{activeFrame.title}</h2>
                  <p className="edg-hud-prose">{activeFrame.narrative || activeFrame.caption}</p>
                  <p className="edg-hud-region">
                    {activeFrame.meta} — {activeFrame.region}
                  </p>

                  <div className="edg-hud-note">
                    <textarea
                      rows="3"
                      value={frameNotes[activeFrame.id] || ''}
                      onChange={(e) => updateFrameNote(activeFrame.id, e.target.value)}
                      placeholder={gCopy.notePlaceholder}
                    />
                  </div>

                  <button
                    type="button"
                    className="ed-btn ed-btn--ink ed-btn--full"
                    onClick={() => handleBookSimilar(activeFrame)}
                  >
                    {gCopy.bookSimilar}
                  </button>

                  <p className="edg-hud-keys">{gCopy.keyboardHint}</p>
                </aside>
              )}
            </div>

            <div className="edg-lb-scrubber" ref={scrubberRef}>
              {lightboxList.map((f) => {
                const isCurrent = f.id === activeFrame.id;
                const isFav = favorites.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-active={isCurrent ? 'true' : 'false'}
                    className={`edg-scrubber-item ${isCurrent ? 'is-current' : ''}`}
                    onClick={() => {
                      setIsZoomed(false);
                      setLightboxId(f.id);
                      syncParams({ frame: f.id });
                    }}
                    aria-label={f.title}
                  >
                    <img src={f.src} alt="" loading="lazy" decoding="async" />
                    {isFav && <span className="edg-scrubber-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Flat Archival White Curated Selects Sheet */}
      {drawerOpen && (
        <div
          className="ed-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edg-drawer-title"
          onClick={() => setDrawerOpen(false)}
        >
          <aside className="ed-modal-sheet edg-selects-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ed-modal-top">
              <div>
                <span className="ed-kicker">
                  {String(favoriteFrames.length).padStart(2, '0')} {gCopy.framesUnit}
                </span>
                <h2 id="edg-drawer-title" className="ed-modal-title">
                  {gCopy.selectionDrawerTitle}
                </h2>
              </div>
              <button
                type="button"
                className="ed-icon-close"
                onClick={() => setDrawerOpen(false)}
                aria-label={photoCopy.closeLightbox}
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            <p className="ed-modal-summary">{gCopy.selectionDrawerSub}</p>

            {favoriteFrames.length === 0 ? (
              <div className="edg-drawer-empty">
                <p>{gCopy.emptyFavorites}</p>
              </div>
            ) : (
              <>
                <div className="edg-drawer-bar">
                  <button type="button" className="ed-text-action" onClick={handleCopySelection}>
                    {copiedList ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedList ? gCopy.copied : gCopy.copyList}</span>
                  </button>
                  <button type="button" className="ed-text-action" onClick={clearAllFavorites}>
                    <Trash2 size={12} />
                    <span>{gCopy.clearSelection}</span>
                  </button>
                </div>

                <div className="edg-drawer-list">
                  {favoriteFrames.map((frame) => (
                    <div key={frame.id} className="edg-select-row">
                      <button
                        type="button"
                        className="edg-select-thumb"
                        onClick={() => {
                          setDrawerOpen(false);
                          openLightbox(frame.id, false);
                        }}
                      >
                        <img src={frame.src} alt={frame.title} loading="lazy" decoding="async" />
                      </button>
                      <div className="edg-select-meta">
                        <div className="edg-select-head">
                          <div>
                            <h4>{frame.title}</h4>
                            <span>{frame.tag}</span>
                          </div>
                          <button
                            type="button"
                            className="ed-icon-close"
                            onClick={() => toggleFavorite(frame.id)}
                            aria-label={gCopy.favoriteRemove}
                          >
                            <X size={14} strokeWidth={1.6} />
                          </button>
                        </div>
                        <input
                          type="text"
                          className="edg-select-note"
                          value={frameNotes[frame.id] || ''}
                          onChange={(e) => updateFrameNote(frame.id, e.target.value)}
                          placeholder={gCopy.notePlaceholder}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <form className="edg-drawer-form" onSubmit={handleSendSelection}>
                  <div className="ed-field">
                    <label htmlFor="edg-client-name">{gCopy.clientNameLabel}</label>
                    <input
                      id="edg-client-name"
                      type="text"
                      value={clientForm.name}
                      onChange={(e) => setClientForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder={gCopy.clientNamePlaceholder}
                    />
                  </div>
                  <div className="ed-field">
                    <label htmlFor="edg-client-contact">{gCopy.clientContactLabel}</label>
                    <input
                      id="edg-client-contact"
                      type="text"
                      required
                      value={clientForm.contact}
                      onChange={(e) =>
                        setClientForm((prev) => ({ ...prev, contact: e.target.value }))
                      }
                      placeholder={gCopy.clientContactPlaceholder}
                    />
                  </div>
                  <button
                    type="submit"
                    className="ed-btn ed-btn--ink ed-btn--full"
                    disabled={sendStatus === 'loading'}
                  >
                    {sendStatus === 'loading' ? gCopy.sendingSelection : gCopy.sendSelectionCta}
                  </button>
                  {sendStatus === 'success' && (
                    <p className="ed-form-msg is-ok">{gCopy.selectionSent}</p>
                  )}
                  {sendStatus === 'error' && (
                    <p className="ed-form-msg is-err">{gCopy.selectionError}</p>
                  )}
                </form>
              </>
            )}
          </aside>
        </div>
      )}

      <EditorialPhotoFooter />
    </div>
  );
};

export default PhotographyGallery;
