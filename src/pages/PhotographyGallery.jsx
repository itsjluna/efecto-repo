import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Heart,
  Link2,
  Pause,
  Play,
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
import { pickLocalized } from '../lib/cms';
import { EDITORIAL_GALLERIES } from '../data/editorialPhotos';
import './PhotographyGallery.css';

const STORAGE_KEY = 'efecto_gallery_selects_v1';
const SLIDESHOW_MS = 4500;

const UI_COPY = {
  en: {
    pageTitle: 'Gallery',
    allGalleries: 'All Galleries',
    openGallery: 'Open Gallery',
    otherGalleries: 'Other Galleries',
    photosWord: 'photos',
    backToGalleries: 'All Galleries',
    backToPhoto: 'Photography',
    favorites: 'Favorites',
    selects: 'Selects',
    slideshow: 'Slideshow',
    pause: 'Pause',
    emptyFavs: 'No photos saved yet. Tap the heart on any photograph to build your selection.',
  },
  es: {
    pageTitle: 'Galería',
    allGalleries: 'Todas las Galerías',
    openGallery: 'Ver Galería',
    otherGalleries: 'Otras Galerías',
    photosWord: 'fotos',
    backToGalleries: 'Todas las Galerías',
    backToPhoto: 'Fotografía',
    favorites: 'Favoritos',
    selects: 'Selección',
    slideshow: 'Proyección',
    pause: 'Pausar',
    emptyFavs: 'Aún no has guardado favoritos. Toca el corazón en cualquier foto para armar tu selección.',
  },
  fr: {
    pageTitle: 'Galerie',
    allGalleries: 'Toutes les Galeries',
    openGallery: 'Voir la Galerie',
    otherGalleries: 'Autres Galeries',
    photosWord: 'photos',
    backToGalleries: 'Toutes les Galeries',
    backToPhoto: 'Photographie',
    favorites: 'Favoris',
    selects: 'Sélection',
    slideshow: 'Diaporama',
    pause: 'Pause',
    emptyFavs: 'Aucun favori pour le moment. Touchez le cœur sur une photo pour créer votre sélection.',
  },
};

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
  const [searchParams, setSearchParams] = useSearchParams();

  const photoCopy = t.photography;
  const gCopy = photoCopy.fullGallery;
  const ui = UI_COPY[lang] || UI_COPY.en;

  const galleries = useMemo(() => {
    return EDITORIAL_GALLERIES.map((gal) => {
      const galTitle = pickLocalized(gal.title, lang, gal.id);
      return {
        id: gal.id,
        title: galTitle,
        subtitle: pickLocalized(gal.subtitle, lang, ''),
        cover: gal.cover,
        photos: gal.photos.map((p, idx) => ({
          ...p,
          galleryId: gal.id,
          galleryTitle: galTitle,
          plateNumber: String(idx + 1).padStart(2, '0'),
        })),
      };
    });
  }, [lang]);

  const allPhotos = useMemo(() => galleries.flatMap((g) => g.photos), [galleries]);

  const activeGalleryParam = searchParams.get('gallery') || '';
  const activeGallery = useMemo(
    () => galleries.find((g) => g.id === activeGalleryParam) || null,
    [galleries, activeGalleryParam]
  );
  const isFavoritesView = activeGalleryParam === 'favorites';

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
  const [isSlideshow, setIsSlideshow] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedList, setCopiedList] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sendStatus, setSendStatus] = useState('idle');
  const [clientForm, setClientForm] = useState({ name: '', contact: '' });

  const scrubberRef = useRef(null);
  const touchStartRef = useRef(null);

  const syncParams = useCallback(
    (updates) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([k, v]) => {
            if (!v) next.delete(k);
            else next.set(k, v);
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const favoritePhotos = useMemo(() => {
    const favSet = new Set(favorites);
    return allPhotos.filter((p) => favSet.has(p.id));
  }, [allPhotos, favorites]);

  const displayedPhotos = useMemo(() => {
    if (isFavoritesView) return favoritePhotos;
    if (activeGallery) return activeGallery.photos;
    return [];
  }, [activeGallery, isFavoritesView, favoritePhotos]);

  const lightboxList = useMemo(() => {
    if (!lightboxId) return displayedPhotos;
    if (displayedPhotos.some((p) => p.id === lightboxId)) return displayedPhotos;
    const owner = galleries.find((g) => g.photos.some((p) => p.id === lightboxId));
    return owner ? owner.photos : allPhotos;
  }, [lightboxId, displayedPhotos, galleries, allPhotos]);

  const lightboxIndex = useMemo(() => {
    if (!lightboxId) return -1;
    return lightboxList.findIndex((p) => p.id === lightboxId);
  }, [lightboxId, lightboxList]);

  const activePhoto = lightboxIndex >= 0 ? lightboxList[lightboxIndex] : null;

  const selectGallery = (galleryId) => {
    setIsZoomed(false);
    setLightboxId(null);
    setIsSlideshow(false);
    syncParams({ gallery: galleryId || '', frame: '' });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const toggleFavorite = useCallback((photoId, e) => {
    if (e) e.stopPropagation();
    setSavedState((prev) => {
      const exists = prev.favorites.includes(photoId);
      const nextFavs = exists
        ? prev.favorites.filter((id) => id !== photoId)
        : [...prev.favorites, photoId];
      return { ...prev, favorites: nextFavs };
    });
  }, []);

  const updateFrameNote = (photoId, value) => {
    setSavedState((prev) => {
      const hasFav = prev.favorites.includes(photoId);
      const nextFavs = value.trim() && !hasFav ? [...prev.favorites, photoId] : prev.favorites;
      return {
        favorites: nextFavs,
        notes: { ...prev.notes, [photoId]: value },
      };
    });
  };

  const openLightbox = (photoId, startSlideshow = false) => {
    setIsZoomed(false);
    setLightboxId(photoId);
    setIsSlideshow(startSlideshow);
    syncParams({ frame: photoId });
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
        const idx = lightboxList.findIndex((p) => p.id === prevId);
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
    if (!isSlideshow || !activePhoto) return;
    const timer = setInterval(() => stepLightbox(1), SLIDESHOW_MS);
    return () => clearInterval(timer);
  }, [isSlideshow, activePhoto, stepLightbox]);

  useEffect(() => {
    if (!activePhoto || !scrubberRef.current) return;
    const activeThumb = scrubberRef.current.querySelector('[data-active="true"]');
    if (activeThumb) {
      activeThumb.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
    }
  }, [activePhoto]);

  useEffect(() => {
    if (!activePhoto && !drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      const tagName = event.target?.tagName;
      const isTyping = tagName === 'INPUT' || tagName === 'TEXTAREA';

      if (event.key === 'Escape') {
        if (activePhoto) closeLightbox();
        else if (drawerOpen) setDrawerOpen(false);
        return;
      }

      if (!activePhoto || isTyping) return;

      if (event.key === 'ArrowRight') stepLightbox(1);
      else if (event.key === 'ArrowLeft') stepLightbox(-1);
      else if (event.key === 'f' || event.key === 'F') toggleFavorite(activePhoto.id);
      else if (event.key === 'z' || event.key === 'Z') setIsZoomed((z) => !z);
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
  }, [activePhoto, drawerOpen, closeLightbox, stepLightbox, toggleFavorite]);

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
    if (!activePhoto) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('gallery', activePhoto.galleryId);
      url.searchParams.set('frame', activePhoto.id);
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const formatSelectionSummary = () => {
    return favoritePhotos
      .map((p, idx) => {
        const note = frameNotes[p.id]?.trim();
        return `${String(idx + 1).padStart(2, '0')}. ${p.galleryTitle} #${p.plateNumber}${note ? ` — ${note}` : ''}`;
      })
      .join('\n');
  };

  const handleCopySelection = async () => {
    if (!favoritePhotos.length) return;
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
    if (!favoritePhotos.length || !clientForm.contact.trim()) return;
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
          message: `Selected Photos (${favoritePhotos.length}):\n\n${formatSelectionSummary()}`,
        }),
      });
      if (!response.ok) throw new Error('Failed to send selection');
      setSendStatus('success');
      setClientForm({ name: '', contact: '' });
    } catch {
      setSendStatus('error');
    }
  };

  return (
    <div className="ed-shell ed-gallery-page">
      <EditorialPhotoHeader />

      <main className="ed-main">
        {/* Clean, Direct Gallery Header */}
        <section className="edg-top">
          <div className="ed-container">
            <div className="edg-top-row">
              {activeGallery || isFavoritesView ? (
                <button
                  type="button"
                  className="edg-back-link"
                  onClick={() => selectGallery('')}
                >
                  <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>{ui.backToGalleries}</span>
                </button>
              ) : (
                <Link to="/photography" className="edg-back-link">
                  <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>{ui.backToPhoto}</span>
                </Link>
              )}

              <div className="edg-top-actions">
                {displayedPhotos.length > 0 && (
                  <button
                    type="button"
                    className="edg-action-btn"
                    onClick={() => openLightbox(displayedPhotos[0].id, true)}
                  >
                    <Play size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{ui.slideshow}</span>
                  </button>
                )}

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
                    {ui.selects} ({String(favorites.length).padStart(2, '0')})
                  </span>
                </button>
              </div>
            </div>

            <div className="edg-heading-block">
              <h1 className="edg-title">
                {isFavoritesView
                  ? ui.favorites
                  : activeGallery
                    ? activeGallery.title
                    : ui.pageTitle}
              </h1>
              {activeGallery && (
                <p className="edg-subtitle">
                  {activeGallery.subtitle} · {String(activeGallery.photos.length).padStart(2, '0')}{' '}
                  {ui.photosWord}
                </p>
              )}
            </div>

            {/* Single-Row Clean Independent Gallery Tabs */}
            <nav className="edg-gallery-tabs" aria-label={ui.pageTitle}>
              <button
                type="button"
                className={`edg-tab ${!activeGallery && !isFavoritesView ? 'is-active' : ''}`}
                onClick={() => selectGallery('')}
              >
                <span>{ui.allGalleries}</span>
                <span className="edg-tab-count">{String(galleries.length).padStart(2, '0')}</span>
              </button>

              {galleries.map((gal) => {
                const isActive = activeGallery?.id === gal.id;
                return (
                  <button
                    key={gal.id}
                    type="button"
                    className={`edg-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => selectGallery(gal.id)}
                  >
                    <span>{gal.title}</span>
                    <span className="edg-tab-count">
                      {String(gal.photos.length).padStart(2, '0')}
                    </span>
                  </button>
                );
              })}

              {favorites.length > 0 && (
                <button
                  type="button"
                  className={`edg-tab ${isFavoritesView ? 'is-active' : ''}`}
                  onClick={() => selectGallery('favorites')}
                >
                  <span>{ui.favorites}</span>
                  <span className="edg-tab-count">
                    {String(favorites.length).padStart(2, '0')}
                  </span>
                </button>
              )}
            </nav>
          </div>
        </section>

        {/* LEVEL 1: Independent Event / Category Galleries Directory */}
        {!activeGallery && !isFavoritesView ? (
          <section className="edg-directory-section">
            <div className="ed-container">
              <div className="edg-directory-grid">
                {galleries.map((gal) => (
                  <button
                    key={gal.id}
                    type="button"
                    className="edg-album-card"
                    onClick={() => selectGallery(gal.id)}
                  >
                    <div className="edg-album-cover">
                      <img src={gal.cover} alt={gal.title} loading="lazy" decoding="async" />
                    </div>
                    <div className="edg-album-meta">
                      <div>
                        <h2>{gal.title}</h2>
                        <p>{gal.subtitle}</p>
                      </div>
                      <span className="edg-album-count">
                        {String(gal.photos.length).padStart(2, '0')} {ui.photosWord}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        ) : (
          /* LEVEL 2: Inside an Independent Event Gallery (Tight, Clean Photo Wall) */
          <section className="edg-photos-section">
            <div className="ed-container">
              {displayedPhotos.length === 0 ? (
                <div className="edg-empty">
                  <p>{ui.emptyFavs}</p>
                  <button
                    type="button"
                    className="ed-btn ed-btn--line"
                    onClick={() => selectGallery('')}
                  >
                    {ui.allGalleries}
                  </button>
                </div>
              ) : (
                <div
                  className={`edg-tight-grid ${isFavoritesView ? 'edg-tight-grid--favorites' : ''}`}
                >
                  {displayedPhotos.map((photo) => {
                    const isFav = favorites.includes(photo.id);
                    return (
                      <div
                        key={photo.id}
                        className={`edg-photo-tile edg-photo-tile--${photo.aspect || 'landscape'}`}
                      >
                        <button
                          type="button"
                          className="ed-plate-trigger edg-photo-btn"
                          onClick={() => openLightbox(photo.id, false)}
                          aria-label={`${photo.galleryTitle} ${photo.plateNumber}`}
                        >
                          <img
                            src={photo.src}
                            alt={`${photo.galleryTitle} ${photo.plateNumber}`}
                            loading="lazy"
                            decoding="async"
                          />
                        </button>

                        <button
                          type="button"
                          className={`edg-tile-heart ${isFav ? 'is-favorited' : ''}`}
                          onClick={(e) => toggleFavorite(photo.id, e)}
                          aria-label={isFav ? gCopy.favoriteRemove : gCopy.favoriteAdd}
                          title={isFav ? gCopy.favoriteRemove : gCopy.favoriteAdd}
                        >
                          <Heart
                            size={14}
                            strokeWidth={1.8}
                            fill={isFav ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Quick Switcher to Other Independent Galleries */}
              {activeGallery && (
                <div className="edg-other-galleries">
                  <span className="ed-kicker">{ui.otherGalleries}</span>
                  <div className="edg-other-links">
                    {galleries
                      .filter((g) => g.id !== activeGallery.id)
                      .map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          className="edg-other-btn"
                          onClick={() => selectGallery(g.id)}
                        >
                          {g.title} ({String(g.photos.length).padStart(2, '0')})
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Pure White Museum Lightbox */}
      {activePhoto && (
        <div
          className="edg-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${activePhoto.galleryTitle} ${activePhoto.plateNumber}`}
          onClick={closeLightbox}
        >
          <div className="edg-lb-inner" onClick={(e) => e.stopPropagation()}>
            <div className="edg-lb-topbar">
              <div className="edg-lb-meta">
                <span>{activePhoto.galleryTitle}</span>
                <span>
                  {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                  {String(lightboxList.length).padStart(2, '0')}
                </span>
              </div>

              <div className="edg-lb-tools">
                <button
                  type="button"
                  className={`edg-lb-btn ${copiedLink ? 'is-active' : ''}`}
                  onClick={handleCopyFrameLink}
                  title={copiedLink ? gCopy.linkCopied : gCopy.copyFrameLink}
                  aria-label={gCopy.copyFrameLink}
                >
                  {copiedLink ? <Check size={15} strokeWidth={1.6} /> : <Link2 size={15} strokeWidth={1.5} />}
                </button>

                <button
                  type="button"
                  className={`edg-lb-btn ${isSlideshow ? 'is-active' : ''}`}
                  onClick={() => setIsSlideshow((s) => !s)}
                  title={isSlideshow ? ui.pause : ui.slideshow}
                  aria-label={isSlideshow ? ui.pause : ui.slideshow}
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
                  className={`edg-lb-btn ${favorites.includes(activePhoto.id) ? 'is-favorited' : ''}`}
                  onClick={() => toggleFavorite(activePhoto.id)}
                  title={
                    favorites.includes(activePhoto.id) ? gCopy.favoriteRemove : gCopy.favoriteAdd
                  }
                  aria-label={
                    favorites.includes(activePhoto.id) ? gCopy.favoriteRemove : gCopy.favoriteAdd
                  }
                >
                  <Heart
                    size={15}
                    strokeWidth={1.5}
                    fill={favorites.includes(activePhoto.id) ? 'currentColor' : 'none'}
                  />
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
                  src={activePhoto.src}
                  alt={`${activePhoto.galleryTitle} ${activePhoto.plateNumber}`}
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

            <div className="edg-lb-scrubber" ref={scrubberRef}>
              {lightboxList.map((p) => {
                const isCurrent = p.id === activePhoto.id;
                const isFav = favorites.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-active={isCurrent ? 'true' : 'false'}
                    className={`edg-scrubber-item ${isCurrent ? 'is-current' : ''}`}
                    onClick={() => {
                      setIsZoomed(false);
                      setLightboxId(p.id);
                      syncParams({ frame: p.id });
                    }}
                    aria-label={`${p.galleryTitle} ${p.plateNumber}`}
                  >
                    <img src={p.src} alt="" loading="lazy" decoding="async" />
                    {isFav && <span className="edg-scrubber-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Archival Selects Drawer */}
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
                  {String(favoritePhotos.length).padStart(2, '0')} {ui.photosWord}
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

            {favoritePhotos.length === 0 ? (
              <div className="edg-drawer-empty">
                <p>{ui.emptyFavs}</p>
              </div>
            ) : (
              <>
                <div className="edg-drawer-bar">
                  <button type="button" className="ed-text-action" onClick={handleCopySelection}>
                    {copiedList ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedList ? gCopy.copied : gCopy.copyList}</span>
                  </button>
                  <button
                    type="button"
                    className="ed-text-action"
                    onClick={() => setSavedState({ favorites: [], notes: {} })}
                  >
                    <Trash2 size={12} />
                    <span>{gCopy.clearSelection}</span>
                  </button>
                </div>

                <div className="edg-drawer-list">
                  {favoritePhotos.map((photo) => (
                    <div key={photo.id} className="edg-select-row">
                      <button
                        type="button"
                        className="edg-select-thumb"
                        onClick={() => {
                          setDrawerOpen(false);
                          openLightbox(photo.id, false);
                        }}
                      >
                        <img
                          src={photo.src}
                          alt={`${photo.galleryTitle} ${photo.plateNumber}`}
                          loading="lazy"
                          decoding="async"
                        />
                      </button>
                      <div className="edg-select-meta">
                        <div className="edg-select-head">
                          <div>
                            <h4>
                              {photo.galleryTitle} · {photo.plateNumber}
                            </h4>
                          </div>
                          <button
                            type="button"
                            className="ed-icon-close"
                            onClick={() => toggleFavorite(photo.id)}
                            aria-label={gCopy.favoriteRemove}
                          >
                            <X size={14} strokeWidth={1.6} />
                          </button>
                        </div>
                        <input
                          type="text"
                          className="edg-select-note"
                          value={frameNotes[photo.id] || ''}
                          onChange={(e) => updateFrameNote(photo.id, e.target.value)}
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
