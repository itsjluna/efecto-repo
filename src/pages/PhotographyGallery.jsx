import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Heart,
  KeyRound,
  Link2,
  Lock,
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
import {
  extractInviteToken,
  galleryClient,
  getDefaultSeedGalleries,
} from '../lib/galleries';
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
    download: 'Download',
    emptyFavs: 'No photos saved yet. Tap the heart on any photograph to build your selection.',
    privateAlbumBtn: 'Private Album',
    privateBadge: 'Private Invitation',
    privateModalTitle: 'Open a Private Album',
    privateModalSub: 'Paste the invitation link or access code shared by Efecto Studio.',
    privateCodeLabel: 'Invitation Code or Link',
    privateCodePlaceholder: 'Paste invite link or code...',
    privateOpenCta: 'Open Album',
    passcodeKicker: 'Protected Client Album',
    passcodeTitle: 'Enter Invitation Passcode',
    passcodeSub: 'This private collection is protected with a passcode.',
    passcodeLabel: 'Passcode',
    passcodePlaceholder: 'Enter passcode...',
    passcodeUnlock: 'Unlock Album',
    passcodeChecking: 'Verifying...',
    passcodeInvalid: 'Incorrect passcode. Please try again.',
    inviteLoading: 'Opening private invitation...',
    inviteExpiredTitle: 'Invitation Expired',
    inviteExpiredBody: 'This private album invitation has expired. Please contact Efecto Studio for a new link.',
    inviteNotFoundTitle: 'Invitation Not Found',
    inviteNotFoundBody: 'We could not find a private album matching this invitation code.',
    tryAnotherCode: 'Try Another Code',
    publicGalleriesLink: 'Public Galleries',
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
    download: 'Descargar',
    emptyFavs: 'Aún no has guardado favoritos. Toca el corazón en cualquier foto para armar tu selección.',
    privateAlbumBtn: 'Álbum Privado',
    privateBadge: 'Invitación Privada',
    privateModalTitle: 'Abrir Álbum Privado',
    privateModalSub: 'Pega el enlace de invitación o código compartido por Efecto Studio.',
    privateCodeLabel: 'Código o Enlace de Invitación',
    privateCodePlaceholder: 'Pega tu enlace o código...',
    privateOpenCta: 'Abrir Álbum',
    passcodeKicker: 'Álbum Privado de Cliente',
    passcodeTitle: 'Ingresa el Código de Acceso',
    passcodeSub: 'Esta colección privada está protegida con contraseña.',
    passcodeLabel: 'Contraseña / PIN',
    passcodePlaceholder: 'Ingresa la contraseña...',
    passcodeUnlock: 'Desbloquear Álbum',
    passcodeChecking: 'Verificando...',
    passcodeInvalid: 'Contraseña incorrecta. Intenta de nuevo.',
    inviteLoading: 'Abriendo invitación privada...',
    inviteExpiredTitle: 'Invitación Expirada',
    inviteExpiredBody: 'Esta invitación ha expirado. Contacta a Efecto Studio para recibir un nuevo enlace.',
    inviteNotFoundTitle: 'Invitación No Encontrada',
    inviteNotFoundBody: 'No encontramos un álbum privado con este código de invitación.',
    tryAnotherCode: 'Intentar Otro Código',
    publicGalleriesLink: 'Galerías Públicas',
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
    download: 'Télécharger',
    emptyFavs: 'Aucun favori pour le moment. Touchez le cœur sur une photo pour créer votre sélection.',
    privateAlbumBtn: 'Album Privé',
    privateBadge: 'Invitation Privée',
    privateModalTitle: 'Ouvrir un Album Privé',
    privateModalSub: 'Collez le lien d’invitation ou le code partagé par Efecto Studio.',
    privateCodeLabel: 'Code ou Lien d’Invitation',
    privateCodePlaceholder: 'Collez le lien ou le code...',
    privateOpenCta: 'Ouvrir l’Album',
    passcodeKicker: 'Album Client Protégé',
    passcodeTitle: 'Entrez le Code d’Accès',
    passcodeSub: 'Cette collection privée est protégée par un code.',
    passcodeLabel: 'Code d’Accès',
    passcodePlaceholder: 'Entrez le code...',
    passcodeUnlock: 'Déverrouiller',
    passcodeChecking: 'Vérification...',
    passcodeInvalid: 'Code incorrect. Veuillez réessayer.',
    inviteLoading: 'Ouverture de l’invitation privée...',
    inviteExpiredTitle: 'Invitation Expirée',
    inviteExpiredBody: 'Cette invitation a expiré. Veuillez contacter Efecto Studio pour un nouveau lien.',
    inviteNotFoundTitle: 'Invitation Introuvable',
    inviteNotFoundBody: 'Aucun album privé ne correspond à ce code d’invitation.',
    tryAnotherCode: 'Essayer un Autre Code',
    publicGalleriesLink: 'Galeries Publiques',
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

function formatGalleryForView(gal, lang) {
  const galSlug = gal.slug || gal.id;
  const galTitle = pickLocalized(gal.title, lang, galSlug);
  return {
    id: galSlug,
    dbId: gal.id,
    slug: galSlug,
    title: galTitle,
    subtitle: pickLocalized(gal.subtitle, lang, ''),
    eventDate: gal.event_date || '',
    location: gal.location || '',
    visibility: gal.visibility === 'private' ? 'private' : 'public',
    allowDownloads: gal.allow_downloads !== false,
    cover: gal.cover || gal.cover_url || gal.photos?.[0]?.src || '',
    photos: (gal.photos || []).map((p, idx) => ({
      ...p,
      src: p.src || p.image_url,
      galleryId: galSlug,
      galleryTitle: galTitle,
      allowDownloads: gal.allow_downloads !== false,
      plateNumber: String(idx + 1).padStart(2, '0'),
    })),
  };
}

const PhotographyGallery = () => {
  const { lang, t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const photoCopy = t.photography;
  const gCopy = photoCopy.fullGallery;
  const ui = UI_COPY[lang] || UI_COPY.en;

  // Dynamic public galleries (instant seed fallback, synced with Supabase / Local DB)
  const [rawPublicGalleries, setRawPublicGalleries] = useState(getDefaultSeedGalleries);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await galleryClient.fetchPublicGalleries();
        if (active && Array.isArray(res.galleries) && res.galleries.length > 0) {
          setRawPublicGalleries(res.galleries);
        }
      } catch {
        // Keep starter galleries on error
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Private Invitation Mode (?invite=<token>)
  const inviteToken = (searchParams.get('invite') || '').trim();
  const [inviteState, setInviteState] = useState({
    token: '',
    status: 'idle',
    rawGallery: null,
    title: null,
    subtitle: null,
    invalidPasscode: false,
  });
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeSubmitting, setPasscodeSubmitting] = useState(false);

  // Private Code Entry Modal
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [codeModalInput, setCodeModalInput] = useState('');

  useEffect(() => {
    if (!inviteToken) return;
    let active = true;
    (async () => {
      try {
        const res = await galleryClient.unlockInvitedGallery(inviteToken, '');
        if (!active) return;
        setInviteState({
          token: inviteToken,
          status: res.status || 'not_found',
          rawGallery: res.gallery || null,
          title: res.title || null,
          subtitle: res.subtitle || null,
          invalidPasscode: Boolean(res.invalid_passcode),
        });
      } catch {
        if (!active) return;
        setInviteState({
          token: inviteToken,
          status: 'not_found',
          rawGallery: null,
          title: null,
          subtitle: null,
          invalidPasscode: false,
        });
      }
    })();
    return () => {
      active = false;
    };
  }, [inviteToken]);

  const effectiveInviteState = useMemo(() => {
    if (!inviteToken) {
      return { status: 'idle', rawGallery: null, title: null, subtitle: null, invalidPasscode: false };
    }
    if (inviteState.token !== inviteToken) {
      return {
        status: 'loading',
        rawGallery: null,
        title: null,
        subtitle: null,
        invalidPasscode: false,
      };
    }
    return inviteState;
  }, [inviteToken, inviteState]);

  const galleries = useMemo(
    () =>
      rawPublicGalleries
        .filter((gal) => gal.visibility !== 'private' && gal.published !== false)
        .map((gal) => formatGalleryForView(gal, lang)),
    [rawPublicGalleries, lang]
  );

  const invitedGallery = useMemo(() => {
    if (!inviteToken || effectiveInviteState.status !== 'ok' || !effectiveInviteState.rawGallery) {
      return null;
    }
    return formatGalleryForView(effectiveInviteState.rawGallery, lang);
  }, [inviteToken, effectiveInviteState, lang]);

  const isPrivateInviteMode = Boolean(inviteToken);

  const allKnownPhotos = useMemo(() => {
    const pubPhotos = galleries.flatMap((g) => g.photos);
    if (!invitedGallery) return pubPhotos;
    const seen = new Set(pubPhotos.map((p) => p.id));
    const extras = invitedGallery.photos.filter((p) => !seen.has(p.id));
    return [...invitedGallery.photos, ...pubPhotos.filter((p) => !extras.includes(p))];
  }, [galleries, invitedGallery]);

  const activeGalleryParam = searchParams.get('gallery') || '';
  const activeGallery = useMemo(() => {
    if (invitedGallery) return invitedGallery;
    return galleries.find((g) => g.id === activeGalleryParam) || null;
  }, [invitedGallery, galleries, activeGalleryParam]);

  const isFavoritesView = !isPrivateInviteMode && activeGalleryParam === 'favorites';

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
    const pool = invitedGallery ? invitedGallery.photos : allKnownPhotos;
    return pool.filter((p) => favSet.has(p.id));
  }, [allKnownPhotos, invitedGallery, favorites]);

  const displayedPhotos = useMemo(() => {
    if (isFavoritesView) return favoritePhotos;
    if (activeGallery) return activeGallery.photos;
    return [];
  }, [activeGallery, isFavoritesView, favoritePhotos]);

  const lightboxList = useMemo(() => {
    if (!lightboxId) return displayedPhotos;
    if (displayedPhotos.some((p) => p.id === lightboxId)) return displayedPhotos;
    if (invitedGallery?.photos.some((p) => p.id === lightboxId)) return invitedGallery.photos;
    const owner = galleries.find((g) => g.photos.some((p) => p.id === lightboxId));
    return owner ? owner.photos : allKnownPhotos;
  }, [lightboxId, displayedPhotos, invitedGallery, galleries, allKnownPhotos]);

  const lightboxIndex = useMemo(() => {
    if (!lightboxId) return -1;
    return lightboxList.findIndex((p) => p.id === lightboxId);
  }, [lightboxId, lightboxList]);

  const activePhoto = lightboxIndex >= 0 ? lightboxList[lightboxIndex] : null;

  const selectGallery = (galleryId) => {
    setIsZoomed(false);
    setLightboxId(null);
    setIsSlideshow(false);
    syncParams({ gallery: galleryId || '', invite: '', frame: '' });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenCodeSubmit = (e) => {
    e.preventDefault();
    const token = extractInviteToken(codeModalInput);
    if (!token) return;
    setCodeModalOpen(false);
    setCodeModalInput('');
    setPasscodeInput('');
    setLightboxId(null);
    syncParams({ invite: token, gallery: '', frame: '' });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handlePasscodeSubmit = async (e) => {
    e.preventDefault();
    if (!inviteToken || !passcodeInput.trim()) return;
    setPasscodeSubmitting(true);
    try {
      const res = await galleryClient.unlockInvitedGallery(inviteToken, passcodeInput.trim());
      setInviteState({
        token: inviteToken,
        status: res.status || 'not_found',
        rawGallery: res.gallery || null,
        title: res.title || null,
        subtitle: res.subtitle || null,
        invalidPasscode: Boolean(res.invalid_passcode),
      });
      if (res.status === 'ok') {
        setPasscodeInput('');
      }
    } catch {
      setInviteState((prev) => ({ ...prev, invalidPasscode: true }));
    } finally {
      setPasscodeSubmitting(false);
    }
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
    if (!activePhoto && !drawerOpen && !codeModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      const tagName = event.target?.tagName;
      const isTyping = tagName === 'INPUT' || tagName === 'TEXTAREA';

      if (event.key === 'Escape') {
        if (activePhoto) closeLightbox();
        else if (drawerOpen) setDrawerOpen(false);
        else if (codeModalOpen) setCodeModalOpen(false);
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
  }, [activePhoto, drawerOpen, codeModalOpen, closeLightbox, stepLightbox, toggleFavorite]);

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
      if (inviteToken) {
        url.searchParams.set('invite', inviteToken);
        url.searchParams.delete('gallery');
      } else {
        url.searchParams.set('gallery', activePhoto.galleryId);
      }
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

    const selectedNotes = {};
    favoritePhotos.forEach((p) => {
      if (frameNotes[p.id]?.trim()) {
        selectedNotes[p.id] = frameNotes[p.id].trim();
      }
    });

    try {
      // 1. Save structured selection record in isolated gallery_selections table
      await galleryClient
        .submitGallerySelection({
          gallery_id: activeGallery?.dbId || null,
          gallery_slug: activeGallery?.slug || 'mixed',
          client_name: clientForm.name.trim() || 'Gallery Visitor',
          client_contact: clientForm.contact.trim(),
          photo_ids: favoritePhotos.map((p) => p.id),
          notes: selectedNotes,
        })
        .catch(() => {});

      // 2. Notify photographer via Resend contact endpoint
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: invitedGallery ? `Private Gallery Selection (${invitedGallery.title})` : 'Gallery Selection',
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
              {isPrivateInviteMode || activeGallery || isFavoritesView ? (
                <button
                  type="button"
                  className="edg-back-link"
                  onClick={() => selectGallery('')}
                >
                  <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>{isPrivateInviteMode ? ui.publicGalleriesLink : ui.backToGalleries}</span>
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
                  className="edg-action-btn"
                  onClick={() => setCodeModalOpen(true)}
                >
                  <Lock size={12} strokeWidth={1.6} aria-hidden="true" />
                  <span>{ui.privateAlbumBtn}</span>
                </button>

                <button
                  type="button"
                  className={`edg-action-btn ${favoritePhotos.length > 0 ? 'is-ink' : ''}`}
                  onClick={() => setDrawerOpen(true)}
                >
                  <Heart
                    size={12}
                    strokeWidth={1.6}
                    fill={favoritePhotos.length > 0 ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span>
                    {ui.selects} ({String(favoritePhotos.length).padStart(2, '0')})
                  </span>
                </button>
              </div>
            </div>

            {/* Heading block (Public mode OR unlocked Private Invitation mode) */}
            {(!isPrivateInviteMode || invitedGallery) && (
              <div className="edg-heading-block">
                {invitedGallery && (
                  <span className="edg-private-pill">
                    <Lock size={11} strokeWidth={1.6} aria-hidden="true" />
                    <span>{ui.privateBadge}</span>
                  </span>
                )}
                <h1 className="edg-title">
                  {isFavoritesView
                    ? ui.favorites
                    : activeGallery
                      ? activeGallery.title
                      : ui.pageTitle}
                </h1>
                {activeGallery && (
                  <p className="edg-subtitle">
                    {[
                      activeGallery.subtitle,
                      activeGallery.location,
                      activeGallery.eventDate,
                      `${String(activeGallery.photos.length).padStart(2, '0')} ${ui.photosWord}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
            )}

            {/* Single-Row Clean Independent Gallery Tabs (hidden inside Private Invitation mode) */}
            {!isPrivateInviteMode && (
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
            )}
          </div>
        </section>

        {/* PRIVATE INVITATION STATES (Loading / Passcode Gate / Expired / Not Found) */}
        {isPrivateInviteMode && effectiveInviteState.status !== 'ok' ? (
          <section className="edg-invite-gate-section">
            <div className="ed-container ed-container--narrow">
              {effectiveInviteState.status === 'loading' && (
                <div className="edg-invite-gate-card">
                  <span className="ed-kicker">{ui.privateBadge}</span>
                  <p className="edg-invite-status-copy">{ui.inviteLoading}</p>
                </div>
              )}

              {effectiveInviteState.status === 'passcode_required' && (
                <div className="edg-invite-gate-card">
                  <span className="edg-private-pill">
                    <KeyRound size={11} strokeWidth={1.6} aria-hidden="true" />
                    <span>{ui.passcodeKicker}</span>
                  </span>
                  <h1 className="edg-gate-title">
                    {pickLocalized(effectiveInviteState.title, lang, ui.passcodeTitle)}
                  </h1>
                  <p className="edg-gate-sub">
                    {pickLocalized(effectiveInviteState.subtitle, lang, ui.passcodeSub)}
                  </p>

                  <form className="edg-gate-form" onSubmit={handlePasscodeSubmit}>
                    <div className="ed-field">
                      <label htmlFor="edg-invite-passcode">{ui.passcodeLabel}</label>
                      <input
                        id="edg-invite-passcode"
                        type="password"
                        autoFocus
                        required
                        value={passcodeInput}
                        onChange={(e) => setPasscodeInput(e.target.value)}
                        placeholder={ui.passcodePlaceholder}
                      />
                    </div>
                    {effectiveInviteState.invalidPasscode && (
                      <p className="ed-form-msg is-err">{ui.passcodeInvalid}</p>
                    )}
                    <button
                      type="submit"
                      className="ed-btn ed-btn--ink ed-btn--full"
                      disabled={passcodeSubmitting}
                    >
                      {passcodeSubmitting ? ui.passcodeChecking : ui.passcodeUnlock}
                    </button>
                  </form>
                </div>
              )}

              {(effectiveInviteState.status === 'expired' ||
                effectiveInviteState.status === 'not_found') && (
                <div className="edg-invite-gate-card">
                  <span className="edg-private-pill">
                    <Lock size={11} strokeWidth={1.6} aria-hidden="true" />
                    <span>{ui.privateBadge}</span>
                  </span>
                  <h1 className="edg-gate-title">
                    {effectiveInviteState.status === 'expired'
                      ? ui.inviteExpiredTitle
                      : ui.inviteNotFoundTitle}
                  </h1>
                  <p className="edg-gate-sub">
                    {effectiveInviteState.status === 'expired'
                      ? ui.inviteExpiredBody
                      : ui.inviteNotFoundBody}
                  </p>
                  <div className="edg-gate-actions">
                    <button
                      type="button"
                      className="ed-btn ed-btn--ink"
                      onClick={() => setCodeModalOpen(true)}
                    >
                      {ui.tryAnotherCode}
                    </button>
                    <button
                      type="button"
                      className="ed-btn ed-btn--line"
                      onClick={() => selectGallery('')}
                    >
                      {ui.publicGalleriesLink}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : !activeGallery && !isFavoritesView ? (
          /* LEVEL 1: Independent Event / Category Galleries Directory */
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
          /* LEVEL 2: Inside an Independent Event Gallery OR Unlocked Private Invitation Album */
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

              {/* Quick Switcher to Other Independent Public Galleries (hidden for Private Invites) */}
              {activeGallery && !isPrivateInviteMode && (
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
                {activePhoto.allowDownloads !== false && (
                  <a
                    href={activePhoto.src}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="edg-lb-btn"
                    title={ui.download}
                    aria-label={ui.download}
                  >
                    <Download size={15} strokeWidth={1.5} />
                  </a>
                )}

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

      {/* Private Album Code / Link Entry Modal */}
      {codeModalOpen && (
        <div
          className="ed-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edg-private-modal-title"
          onClick={() => setCodeModalOpen(false)}
        >
          <div className="ed-modal-sheet edg-code-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ed-modal-top">
              <span className="edg-private-pill">
                <Lock size={11} strokeWidth={1.6} aria-hidden="true" />
                <span>{ui.privateBadge}</span>
              </span>
              <button
                type="button"
                className="ed-icon-close"
                onClick={() => setCodeModalOpen(false)}
                aria-label={photoCopy.closeLightbox}
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            <h2 id="edg-private-modal-title" className="ed-modal-title">
              {ui.privateModalTitle}
            </h2>
            <p className="ed-modal-summary">{ui.privateModalSub}</p>

            <form className="edg-gate-form" onSubmit={handleOpenCodeSubmit}>
              <div className="ed-field">
                <label htmlFor="edg-code-input">{ui.privateCodeLabel}</label>
                <input
                  id="edg-code-input"
                  type="text"
                  autoFocus
                  required
                  value={codeModalInput}
                  onChange={(e) => setCodeModalInput(e.target.value)}
                  placeholder={ui.privateCodePlaceholder}
                />
              </div>
              <button type="submit" className="ed-btn ed-btn--ink ed-btn--full">
                {ui.privateOpenCta}
              </button>
            </form>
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
