import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  BookOpen,
  Check,
  Columns3,
  Copy,
  Grid3X3,
  Heart,
  Image as ImageIcon,
  Info,
  Link2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import Footer from '../components/Footer';
import { useLanguage } from '../context/LanguageContext';
import { useContent } from '../context/ContentContext';
import { pickLocalized } from '../lib/cms';
import { useAudio } from '../components/AudioProvider';
import './PhotographyGallery.css';

const STORAGE_KEY = 'efecto_gallery_selects_v1';
const SLIDESHOW_MS = 4600;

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

function ProgressiveFrameImg({ src, alt }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={`fg-img-wrap ${loaded ? 'is-loaded' : ''}`}>
      {!loaded && <div className="fg-img-shimmer" aria-hidden="true" />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
      />
    </div>
  );
}

const PhotographyGallery = () => {
  const { lang, t } = useLanguage();
  const { getSectionWorks } = useContent();
  const { playHoverChime, playClickPulse, playSuccessTrill } = useAudio();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const photoCopy = t.photography;
  const gCopy = photoCopy.fullGallery;

  // Merge CMS photography + weddings works (deduplicated) with localized fallback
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

  // URL-synced view, collection, scene/tag, search, sort & deep-linked frame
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

  // Persisted proofing favorites & frame notes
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

  // Lightbox, zoom, slideshow, HUD, scroll-to-top, and Selection Drawer state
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
  const stageTopRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setShowTopBtn(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Helper to update URL query params cleanly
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

  // Tier 1: Primary Collection Tabs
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

  // Frames filtered by Collection first (so Scene chips scope cleanly like Pic-Time)
  const collectionFrames = useMemo(() => {
    if (activeCollection === 'all') return allFrames;
    if (activeCollection === 'favorites') {
      const favSet = new Set(favorites);
      return allFrames.filter((f) => favSet.has(f.id));
    }
    return allFrames.filter((f) => f.collection === activeCollection);
  }, [activeCollection, allFrames, favorites]);

  // Tier 2: Contextual Scene / Tag Chips scoped to the active collection
  const sceneOptions = useMemo(() => {
    const map = new Map();
    collectionFrames.forEach((f) => {
      const label = (f.tag || '').trim();
      const key = label.toUpperCase();
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, { key, label, count: 1 });
      } else {
        map.get(key).count += 1;
      }
    });
    return [
      { key: 'all', label: gCopy.allScenes || 'All Scenes', count: collectionFrames.length },
      ...Array.from(map.values()),
    ];
  }, [collectionFrames, gCopy.allScenes]);

  // Apply Scene filter, Search query, and Sort order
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

  // Resolve lightbox frame from visibleFrames, falling back to allFrames if deep-linked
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
    playClickPulse();
    setViewMode(nextView);
    syncParams({ view: nextView });
  };

  const handleCollectionChange = (nextCol) => {
    playClickPulse();
    setActiveCollection(nextCol);
    setActiveScene('all');
    syncParams({ collection: nextCol, scene: 'all' });
  };

  const handleSceneChange = (nextScene) => {
    playClickPulse();
    setActiveScene(nextScene);
    syncParams({ scene: nextScene });
  };

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    syncParams({ q: value.trim() });
  };

  const cycleSort = () => {
    playClickPulse();
    const nextIdx = (SORT_MODES.indexOf(sortBy) + 1) % SORT_MODES.length;
    const nextSort = SORT_MODES[nextIdx];
    setSortBy(nextSort);
    syncParams({ sort: nextSort });
  };

  const resetAllFilters = () => {
    playClickPulse();
    setActiveCollection('all');
    setActiveScene('all');
    setSearchQuery('');
    setSortBy('curated');
    syncParams({ collection: 'all', scene: 'all', q: '', sort: 'curated' });
  };

  const toggleFavorite = useCallback(
    (frameId, e) => {
      if (e) e.stopPropagation();
      playClickPulse();
      setSavedState((prev) => {
        const exists = prev.favorites.includes(frameId);
        const nextFavs = exists
          ? prev.favorites.filter((id) => id !== frameId)
          : [...prev.favorites, frameId];
        return { ...prev, favorites: nextFavs };
      });
    },
    [playClickPulse]
  );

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
    playClickPulse();
    setSavedState({ favorites: [], notes: {} });
  };

  const openLightbox = (frameId, startSlideshow = false) => {
    playClickPulse();
    setIsZoomed(false);
    setLightboxId(frameId);
    setIsSlideshow(startSlideshow);
    syncParams({ frame: frameId });
  };

  const closeLightbox = useCallback(() => {
    playClickPulse();
    setIsSlideshow(false);
    setIsZoomed(false);
    setLightboxId(null);
    syncParams({ frame: '' });
  }, [playClickPulse, syncParams]);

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

  // Slideshow auto-advance
  useEffect(() => {
    if (!isSlideshow || !activeFrame) return;
    const timer = setInterval(() => {
      stepLightbox(1);
    }, SLIDESHOW_MS);
    return () => clearInterval(timer);
  }, [isSlideshow, activeFrame, stepLightbox]);

  // Keep active thumbnail centered in lightbox filmstrip scrubber
  useEffect(() => {
    if (!activeFrame || !scrubberRef.current) return;
    const activeThumb = scrubberRef.current.querySelector('[data-active="true"]');
    if (activeThumb) {
      activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeFrame]);

  // Body scroll lock + keyboard shortcuts for Lightbox & Selection Drawer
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

      if (event.key === 'ArrowRight') {
        playClickPulse();
        stepLightbox(1);
      } else if (event.key === 'ArrowLeft') {
        playClickPulse();
        stepLightbox(-1);
      } else if (event.key === 'f' || event.key === 'F') {
        toggleFavorite(activeFrame.id);
      } else if (event.key === 'z' || event.key === 'Z') {
        playClickPulse();
        setIsZoomed((z) => !z);
      } else if (event.key === 'i' || event.key === 'I') {
        playClickPulse();
        setShowHud((h) => !h);
      } else if (event.key === ' ') {
        event.preventDefault();
        playClickPulse();
        setIsSlideshow((s) => !s);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeFrame, drawerOpen, closeLightbox, stepLightbox, toggleFavorite, playClickPulse]);

  const handleStageClick = (e) => {
    if (!isZoomed) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setZoomOrigin({ x, y });
    }
    playClickPulse();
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
      playClickPulse();
      stepLightbox(dx < 0 ? 1 : -1);
    }
  };

  const handleCopyFrameLink = async () => {
    if (!activeFrame) return;
    playClickPulse();
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('frame', activeFrame.id);
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleBookSimilar = (frame) => {
    playClickPulse();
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
    playClickPulse();
    try {
      await navigator.clipboard.writeText(formatSelectionSummary());
      setCopiedList(true);
      setTimeout(() => setCopiedList(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSendSelection = async (e) => {
    e.preventDefault();
    if (!favoriteFrames.length || !clientForm.contact.trim()) return;
    setSendStatus('loading');
    playClickPulse();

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
      playSuccessTrill();
      setClientForm({ name: '', contact: '' });
      setTimeout(() => setSendStatus('idle'), 5000);
    } catch {
      setSendStatus('error');
      setTimeout(() => setSendStatus('idle'), 5000);
    }
  };

  const startExhibitionSlideshow = () => {
    if (!visibleFrames.length) return;
    openLightbox(visibleFrames[0].id, true);
  };

  const scrollToTop = () => {
    playClickPulse();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sortLabelMap = {
    curated: gCopy.sortCurated || 'Curated',
    newest: gCopy.sortNewest || 'Newest',
    title: gCopy.sortTitle || 'A–Z',
  };

  return (
    <>
      <main className="fg-page">
        {/* Cinematic Liquid Glass Exhibition Header */}
        <section className="fg-hero">
          <div className="container">
            <div className="fg-hero-top">
              <Link
                to="/photography"
                className="fg-back-pill"
                onClick={playClickPulse}
                onMouseEnter={playHoverChime}
              >
                <ArrowLeft size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{gCopy.backToPhoto}</span>
              </Link>

              <div className="fg-hero-actions">
                <button
                  type="button"
                  className="fg-action-pill"
                  onClick={startExhibitionSlideshow}
                  onMouseEnter={playHoverChime}
                  disabled={!visibleFrames.length}
                >
                  <Play size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{gCopy.slideshowStart}</span>
                </button>

                <button
                  type="button"
                  className={`fg-action-pill fg-action-pill--selects ${favorites.length > 0 ? 'has-items' : ''}`}
                  onClick={() => {
                    playClickPulse();
                    setDrawerOpen(true);
                  }}
                  onMouseEnter={playHoverChime}
                >
                  <Heart
                    size={14}
                    strokeWidth={2.2}
                    fill={favorites.length > 0 ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span>{gCopy.favoritesBtn}</span>
                  <span className="fg-count-chip">{String(favorites.length).padStart(2, '0')}</span>
                </button>
              </div>
            </div>

            <div className="fg-hero-copy">
              <div className="fg-kicker-row">
                <span className="fg-kicker">
                  <ImageIcon size={13} strokeWidth={2.2} aria-hidden="true" />
                  {gCopy.kicker}
                </span>
                <span className="fg-total-badge">
                  {String(visibleFrames.length).padStart(2, '0')} / {String(allFrames.length).padStart(2, '0')}{' '}
                  {gCopy.framesUnit}
                </span>
              </div>
              <h1 className="fg-title">{gCopy.title}</h1>
              <p className="fg-subtitle">{gCopy.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Sticky 2-Tier Floating Liquid Glass Navigation & Filter Dock */}
        <div className="fg-dock-wrap" ref={stageTopRef}>
          <div className="container">
            <div className="fg-dock-shell" role="region" aria-label={gCopy.title}>
              {/* Tier 1: Collections, Live Search, Sort & Layout Switcher */}
              <div className="fg-dock-primary">
                <div className="fg-filter-strip" role="tablist" aria-label={gCopy.title}>
                  {collectionTabs.map((tab) => {
                    const isActive = activeCollection === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`fg-filter-pill ${isActive ? 'is-active' : ''} ${tab.isFavorites ? 'is-fav' : ''}`}
                        onClick={() => handleCollectionChange(tab.key)}
                        onMouseEnter={playHoverChime}
                      >
                        {tab.isFavorites && (
                          <Heart
                            size={12}
                            strokeWidth={2.3}
                            fill={isActive || tab.count > 0 ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        )}
                        <span>{tab.label}</span>
                        <span className="fg-filter-count">{tab.count}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="fg-dock-utilities">
                  <label className="fg-search-box">
                    <Search size={14} strokeWidth={2.2} className="fg-search-icon" aria-hidden="true" />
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
                        className="fg-search-clear"
                        onClick={() => handleSearchChange('')}
                        aria-label={gCopy.resetFilters || 'Clear search'}
                      >
                        <X size={13} strokeWidth={2.3} />
                      </button>
                    )}
                  </label>

                  <button
                    type="button"
                    className={`fg-sort-btn ${sortBy !== 'curated' ? 'is-active' : ''}`}
                    onClick={cycleSort}
                    onMouseEnter={playHoverChime}
                    title={gCopy.sortLabel || 'Sort order'}
                  >
                    <ArrowUpDown size={14} strokeWidth={2.1} aria-hidden="true" />
                    <span>{sortLabelMap[sortBy]}</span>
                  </button>

                  <div className="fg-view-switcher" role="group" aria-label="Gallery layout mode">
                    {VIEW_MODES.map(({ key, Icon, labelKey }) => {
                      const isActive = viewMode === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`fg-view-btn ${isActive ? 'is-active' : ''}`}
                          aria-pressed={isActive}
                          onClick={() => handleViewChange(key)}
                          onMouseEnter={playHoverChime}
                          title={gCopy[labelKey]}
                        >
                          <Icon size={15} strokeWidth={2} aria-hidden="true" />
                          <span>{gCopy[labelKey]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Tier 2: Contextual Scene / Tag Pills + Reset Indicator */}
              {sceneOptions.length > 2 && (
                <div className="fg-dock-scenes">
                  <div className="fg-scene-strip" role="group" aria-label={gCopy.scenesLabel || 'Scenes'}>
                    {sceneOptions.map((scene) => {
                      const isActive = activeScene === scene.key;
                      return (
                        <button
                          key={scene.key}
                          type="button"
                          className={`fg-scene-chip ${isActive ? 'is-active' : ''}`}
                          aria-pressed={isActive}
                          onClick={() => handleSceneChange(scene.key)}
                          onMouseEnter={playHoverChime}
                        >
                          <span>{scene.label}</span>
                          <span className="fg-scene-count">{scene.count}</span>
                        </button>
                      );
                    })}
                  </div>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="fg-reset-chip"
                      onClick={resetAllFilters}
                      onMouseEnter={playHoverChime}
                    >
                      <RotateCcw size={12} strokeWidth={2.3} aria-hidden="true" />
                      <span>{gCopy.resetFilters || 'Reset'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dynamic Gallery Stage */}
        <section className="fg-stage-section">
          <div className="container">
            {visibleFrames.length === 0 ? (
              <div className="fg-empty-glass">
                <ImageIcon size={28} strokeWidth={1.6} aria-hidden="true" />
                <p>
                  {activeCollection === 'favorites' ? gCopy.emptyFavorites : gCopy.emptyFilter}
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={resetAllFilters}
                >
                  {gCopy.resetFilters || gCopy.allFilter}
                </button>
              </div>
            ) : (
              <div className={`fg-grid fg-grid--${viewMode}`}>
                {visibleFrames.map((frame, index) => {
                  const isFav = favorites.includes(frame.id);
                  const hasNote = Boolean(frameNotes[frame.id]?.trim());
                  const editorialSpan =
                    viewMode === 'editorial' && (index % 5 === 0 || frame.size === 'wide')
                      ? 'is-hero-spread'
                      : '';
                  return (
                    <article
                      key={frame.id}
                      className={`fg-card fg-card--${viewMode} ${editorialSpan} ${isFav ? 'is-favorited' : ''}`}
                      style={{ '--stagger': `${Math.min(index, 10) * 45}ms` }}
                    >
                      <div
                        className="fg-card-media"
                        role="button"
                        tabIndex={0}
                        onClick={() => openLightbox(frame.id, false)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openLightbox(frame.id, false);
                          }
                        }}
                        onMouseEnter={playHoverChime}
                        aria-label={`${frame.title} — ${frame.tag}`}
                      >
                        <ProgressiveFrameImg src={frame.src} alt={frame.title} />

                        <div className="fg-card-glass-top">
                          <span className="fg-frame-index">
                            EF-{String(index + 1).padStart(2, '0')}
                          </span>
                          <div className="fg-card-actions">
                            <button
                              type="button"
                              className={`fg-icon-pill ${isFav ? 'is-favorited' : ''}`}
                              onClick={(e) => toggleFavorite(frame.id, e)}
                              aria-label={isFav ? gCopy.favoriteRemove : gCopy.favoriteAdd}
                              title={isFav ? gCopy.favoriteRemove : gCopy.favoriteAdd}
                            >
                              <Heart
                                size={14}
                                strokeWidth={2.2}
                                fill={isFav ? 'currentColor' : 'none'}
                              />
                            </button>
                            <span className="fg-icon-pill fg-icon-pill--expand" aria-hidden="true">
                              <Maximize2 size={13} strokeWidth={2.2} />
                            </span>
                          </div>
                        </div>

                        {viewMode !== 'editorial' && (
                          <div className="fg-card-glass-bottom">
                            <div className="fg-card-tags">
                              <span>{frame.tag}</span>
                              <span>{frame.meta}</span>
                            </div>
                            <h3>{frame.title}</h3>
                            {viewMode === 'masonry' && frame.caption && (
                              <p>{frame.caption}</p>
                            )}
                            {hasNote && <span className="fg-note-dot" aria-hidden="true" />}
                          </div>
                        )}
                      </div>

                      {viewMode === 'editorial' && (
                        <div className="fg-editorial-plaque">
                          <div className="fg-editorial-meta">
                            <span>{frame.tag}</span>
                            <span>
                              {frame.meta} · {frame.year}
                            </span>
                          </div>
                          <h3>{frame.title}</h3>
                          <p>{frame.narrative || frame.caption}</p>
                          <div className="fg-editorial-footer">
                            <span className="fg-editorial-region">{frame.region}</span>
                            <button
                              type="button"
                              className="fg-editorial-inspect"
                              onClick={() => openLightbox(frame.id, false)}
                              onMouseEnter={playHoverChime}
                            >
                              <span>{gCopy.infoToggle}</span>
                              <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Closing Liquid Glass Exhibition Navigation Band */}
        <section className="fg-outro-section">
          <div className="container">
            <div className="fg-outro-glass">
              <div className="fg-outro-copy">
                <span className="fg-kicker">
                  <ImageIcon size={12} strokeWidth={2.2} aria-hidden="true" />
                  {gCopy.outroKicker || 'COMMISSION EFECTO'}
                </span>
                <h2>{gCopy.outroTitle || 'Ready to shoot your next chapter?'}</h2>
                <p>
                  {gCopy.outroSub ||
                    'Explore packages, save your favorite frames above, or reach out directly to lock your dates.'}
                </p>
              </div>
              <div className="fg-outro-actions">
                <Link
                  to="/photography#pricing"
                  className="fg-outro-btn fg-outro-btn--ghost"
                  onClick={playClickPulse}
                  onMouseEnter={playHoverChime}
                >
                  <span>{t.nav.packages}</span>
                  <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
                </Link>
                <Link
                  to="/photography#contact"
                  className="fg-outro-btn fg-outro-btn--primary"
                  onClick={playClickPulse}
                  onMouseEnter={playHoverChime}
                >
                  <span>{photoCopy.quickBar?.contactCta || t.nav.contact}</span>
                  <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Floating Bottom Controls: Back to Top + Selects Tray */}
      {!activeFrame && !drawerOpen && (
        <div className="fg-floating-corner">
          {showTopBtn && (
            <button
              type="button"
              className="fg-floating-top"
              onClick={scrollToTop}
              onMouseEnter={playHoverChime}
              aria-label={gCopy.backToTop || 'Back to top'}
              title={gCopy.backToTop || 'Back to top'}
            >
              <ArrowUp size={16} strokeWidth={2.2} />
            </button>
          )}
          {favorites.length > 0 && (
            <button
              type="button"
              className="fg-floating-tray"
              onClick={() => {
                playClickPulse();
                setDrawerOpen(true);
              }}
              onMouseEnter={playHoverChime}
            >
              <Heart size={15} strokeWidth={2.2} fill="currentColor" aria-hidden="true" />
              <span>
                {String(favorites.length).padStart(2, '0')} {gCopy.favoritesBtn}
              </span>
              <ArrowUpRight size={15} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Avant-Garde Interactive Full-Screen Lightbox */}
      {activeFrame && (
        <div
          className="fg-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={activeFrame.title}
          onClick={closeLightbox}
        >
          {isSlideshow && (
            <div className="fg-slideshow-bar" aria-hidden="true">
              <div key={activeFrame.id} className="fg-slideshow-progress" />
            </div>
          )}

          <div className="fg-lightbox-shell" onClick={(e) => e.stopPropagation()}>
            {/* Top Glass HUD Bar */}
            <div className="fg-lb-topbar">
              <div className="fg-lb-counter">
                <span className="fg-lb-index">
                  {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                  {String(lightboxList.length).padStart(2, '0')}
                </span>
                <span className="fg-lb-tag">{activeFrame.tag}</span>
                <span className="fg-lb-meta">{activeFrame.meta}</span>
              </div>

              <div className="fg-lb-tools">
                <button
                  type="button"
                  className={`fg-lb-btn ${copiedLink ? 'is-active' : ''}`}
                  onClick={handleCopyFrameLink}
                  title={copiedLink ? gCopy.linkCopied || 'Link copied' : gCopy.copyFrameLink || 'Copy frame link'}
                  aria-label={gCopy.copyFrameLink || 'Copy frame link'}
                >
                  {copiedLink ? <Check size={16} strokeWidth={2.2} /> : <Link2 size={16} strokeWidth={2} />}
                </button>

                <button
                  type="button"
                  className={`fg-lb-btn ${isSlideshow ? 'is-active' : ''}`}
                  onClick={() => {
                    playClickPulse();
                    setIsSlideshow((s) => !s);
                  }}
                  title={isSlideshow ? gCopy.slideshowPause : gCopy.slideshowStart}
                  aria-label={isSlideshow ? gCopy.slideshowPause : gCopy.slideshowStart}
                >
                  {isSlideshow ? <Pause size={16} strokeWidth={2} /> : <Play size={16} strokeWidth={2} />}
                </button>

                <button
                  type="button"
                  className={`fg-lb-btn ${isZoomed ? 'is-active' : ''}`}
                  onClick={() => {
                    playClickPulse();
                    setIsZoomed((z) => !z);
                  }}
                  title={isZoomed ? gCopy.zoomOut : gCopy.zoomIn}
                  aria-label={isZoomed ? gCopy.zoomOut : gCopy.zoomIn}
                >
                  {isZoomed ? <ZoomOut size={16} strokeWidth={2} /> : <ZoomIn size={16} strokeWidth={2} />}
                </button>

                <button
                  type="button"
                  className={`fg-lb-btn ${favorites.includes(activeFrame.id) ? 'is-favorited' : ''}`}
                  onClick={() => toggleFavorite(activeFrame.id)}
                  title={
                    favorites.includes(activeFrame.id) ? gCopy.favoriteRemove : gCopy.favoriteAdd
                  }
                  aria-label={
                    favorites.includes(activeFrame.id) ? gCopy.favoriteRemove : gCopy.favoriteAdd
                  }
                >
                  <Heart
                    size={16}
                    strokeWidth={2}
                    fill={favorites.includes(activeFrame.id) ? 'currentColor' : 'none'}
                  />
                </button>

                <button
                  type="button"
                  className={`fg-lb-btn ${showHud ? 'is-active' : ''}`}
                  onClick={() => {
                    playClickPulse();
                    setShowHud((h) => !h);
                  }}
                  title={gCopy.infoToggle}
                  aria-label={gCopy.infoToggle}
                >
                  <Info size={16} strokeWidth={2} />
                </button>

                <button
                  type="button"
                  className="fg-lb-btn fg-lb-btn--close"
                  onClick={closeLightbox}
                  title={photoCopy.closeLightbox}
                  aria-label={photoCopy.closeLightbox}
                >
                  <X size={18} strokeWidth={2.1} />
                </button>
              </div>
            </div>

            {/* Main Lightbox Stage + Optional Glass Inspector HUD */}
            <div className={`fg-lb-body ${showHud ? 'with-hud' : ''}`}>
              <div
                className="fg-lb-stage"
                onTouchStart={handleStageTouchStart}
                onTouchEnd={handleStageTouchEnd}
              >
                <button
                  type="button"
                  className="fg-lb-nav fg-lb-nav--prev"
                  onClick={() => {
                    playClickPulse();
                    stepLightbox(-1);
                  }}
                  aria-label={photoCopy.prevFrame}
                >
                  <ArrowLeft size={20} strokeWidth={2} />
                </button>

                <div
                  className={`fg-lb-canvas ${isZoomed ? 'is-zoomed' : ''}`}
                  onClick={handleStageClick}
                  onMouseMove={handleStageMouseMove}
                >
                  <img
                    key={activeFrame.id}
                    src={activeFrame.src}
                    alt={activeFrame.title}
                    className="fg-lb-img"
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
                  className="fg-lb-nav fg-lb-nav--next"
                  onClick={() => {
                    playClickPulse();
                    stepLightbox(1);
                  }}
                  aria-label={photoCopy.nextFrame}
                >
                  <ArrowRight size={20} strokeWidth={2} />
                </button>
              </div>

              {showHud && (
                <aside className="fg-lb-hud">
                  <span className="fg-hud-kicker">
                    {activeFrame.tag} · {activeFrame.year}
                  </span>
                  <h2 className="fg-hud-title">{activeFrame.title}</h2>
                  <p className="fg-hud-narrative">
                    {activeFrame.narrative || activeFrame.caption}
                  </p>
                  <div className="fg-hud-chips">
                    <span>{activeFrame.meta}</span>
                    <span>{activeFrame.region}</span>
                  </div>

                  <div className="fg-hud-note-box">
                    <textarea
                      rows="3"
                      value={frameNotes[activeFrame.id] || ''}
                      onChange={(e) => updateFrameNote(activeFrame.id, e.target.value)}
                      placeholder={gCopy.notePlaceholder}
                    />
                  </div>

                  <button
                    type="button"
                    className="fg-hud-cta"
                    onClick={() => handleBookSimilar(activeFrame)}
                    onMouseEnter={playHoverChime}
                  >
                    <span>{gCopy.bookSimilar}</span>
                    <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
                  </button>

                  <p className="fg-hud-shortcuts">{gCopy.keyboardHint}</p>
                </aside>
              )}
            </div>

            {/* Bottom Filmstrip Scrubber Rail */}
            <div className="fg-lb-scrubber" ref={scrubberRef}>
              {lightboxList.map((f) => {
                const isCurrent = f.id === activeFrame.id;
                const isFav = favorites.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-active={isCurrent ? 'true' : 'false'}
                    className={`fg-scrubber-thumb ${isCurrent ? 'is-current' : ''}`}
                    onClick={() => {
                      playClickPulse();
                      setIsZoomed(false);
                      setLightboxId(f.id);
                      syncParams({ frame: f.id });
                    }}
                    aria-label={f.title}
                  >
                    <img src={f.src} alt="" loading="lazy" decoding="async" />
                    {isFav && <span className="fg-scrubber-fav" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Curated Selects / Proofing Liquid Glass Slide-Over Drawer */}
      <div
        className={`fg-drawer-backdrop ${drawerOpen ? 'is-open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={`fg-drawer ${drawerOpen ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!drawerOpen}
        aria-labelledby="fg-drawer-title"
      >
        <div className="fg-drawer-inner">
          <div className="fg-drawer-head">
            <div>
              <span className="fg-hud-kicker">
                {String(favoriteFrames.length).padStart(2, '0')} {gCopy.framesUnit}
              </span>
              <h2 id="fg-drawer-title">{gCopy.selectionDrawerTitle}</h2>
              <p className="fg-drawer-sub">{gCopy.selectionDrawerSub}</p>
            </div>
            <button
              type="button"
              className="fg-drawer-close"
              onClick={() => {
                playClickPulse();
                setDrawerOpen(false);
              }}
              aria-label={photoCopy.closeLightbox}
            >
              <X size={18} strokeWidth={2} />
            </button>
          </div>

          {favoriteFrames.length === 0 ? (
            <div className="fg-drawer-empty">
              <Heart size={26} strokeWidth={1.6} aria-hidden="true" />
              <p>{gCopy.emptyFavorites}</p>
            </div>
          ) : (
            <>
              <div className="fg-drawer-actions-row">
                <button type="button" className="fg-mini-btn" onClick={handleCopySelection}>
                  {copiedList ? <Check size={13} strokeWidth={2.4} /> : <Copy size={13} strokeWidth={2.1} />}
                  <span>{copiedList ? gCopy.copied : gCopy.copyList}</span>
                </button>
                <button
                  type="button"
                  className="fg-mini-btn fg-mini-btn--danger"
                  onClick={clearAllFavorites}
                >
                  <Trash2 size={13} strokeWidth={2.1} />
                  <span>{gCopy.clearSelection}</span>
                </button>
              </div>

              <div className="fg-drawer-list">
                {favoriteFrames.map((frame) => (
                  <div key={frame.id} className="fg-select-item">
                    <button
                      type="button"
                      className="fg-select-thumb"
                      onClick={() => {
                        setDrawerOpen(false);
                        openLightbox(frame.id, false);
                      }}
                    >
                      <img src={frame.src} alt={frame.title} loading="lazy" decoding="async" />
                    </button>
                    <div className="fg-select-body">
                      <div className="fg-select-row">
                        <div>
                          <h4>{frame.title}</h4>
                          <span>{frame.tag}</span>
                        </div>
                        <button
                          type="button"
                          className="fg-select-remove"
                          onClick={() => toggleFavorite(frame.id)}
                          aria-label={gCopy.favoriteRemove}
                        >
                          <X size={14} strokeWidth={2.2} />
                        </button>
                      </div>
                      <input
                        type="text"
                        className="fg-select-note-input"
                        value={frameNotes[frame.id] || ''}
                        onChange={(e) => updateFrameNote(frame.id, e.target.value)}
                        placeholder={gCopy.notePlaceholder}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <form className="fg-drawer-form" onSubmit={handleSendSelection}>
                <div className="fg-form-row">
                  <label htmlFor="fg-client-name">{gCopy.clientNameLabel}</label>
                  <input
                    id="fg-client-name"
                    type="text"
                    value={clientForm.name}
                    onChange={(e) => setClientForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder={gCopy.clientNamePlaceholder}
                  />
                </div>
                <div className="fg-form-row">
                  <label htmlFor="fg-client-contact">{gCopy.clientContactLabel}</label>
                  <input
                    id="fg-client-contact"
                    type="text"
                    required
                    value={clientForm.contact}
                    onChange={(e) => setClientForm((prev) => ({ ...prev, contact: e.target.value }))}
                    placeholder={gCopy.clientContactPlaceholder}
                  />
                </div>
                <button
                  type="submit"
                  className="fg-hud-cta"
                  disabled={sendStatus === 'loading'}
                >
                  <Send size={15} strokeWidth={2.1} aria-hidden="true" />
                  <span>
                    {sendStatus === 'loading' ? gCopy.sendingSelection : gCopy.sendSelectionCta}
                  </span>
                </button>
                {sendStatus === 'success' && (
                  <p className="fg-form-feedback is-ok">{gCopy.selectionSent}</p>
                )}
                {sendStatus === 'error' && (
                  <p className="fg-form-feedback is-err">{gCopy.selectionError}</p>
                )}
              </form>
            </>
          )}
        </div>
      </aside>

      <Footer />
    </>
  );
};

export default PhotographyGallery;
