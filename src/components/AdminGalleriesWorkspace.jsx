import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  FolderOpen,
  Globe,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  GALLERY_CATEGORIES,
  GALLERY_STORAGE_BUCKET,
  PHOTO_ASPECTS,
  buildInviteUrl,
  galleryClient,
  slugifyGallery,
} from '../lib/galleries';

const LANG_TABS = ['en', 'es', 'fr'];

function toLocalDatetimeInput(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function makeBlankAlbum(sortOrder) {
  return {
    id: null,
    slug: '',
    category: 'weddings',
    title: { en: '', es: '', fr: '' },
    subtitle: { en: '', es: '', fr: '' },
    event_date: '',
    location: '',
    cover_url: '',
    visibility: 'private',
    invite_token: '',
    invite_passcode: '',
    invite_expires_at: '',
    allow_downloads: true,
    featured_on_home: true,
    sort_order: sortOrder,
    published: true,
    photos: [],
  };
}

function cloneAlbumForEditor(gal) {
  return {
    id: gal.id,
    slug: gal.slug || '',
    category: gal.category || 'weddings',
    title: { en: '', es: '', fr: '', ...(gal.title || {}) },
    subtitle: { en: '', es: '', fr: '', ...(gal.subtitle || {}) },
    event_date: gal.event_date ? String(gal.event_date).slice(0, 10) : '',
    location: gal.location || '',
    cover_url: gal.cover_url || gal.cover || '',
    visibility: gal.visibility === 'private' ? 'private' : 'public',
    invite_token: gal.invite_token || '',
    invite_passcode: gal.invite_passcode || '',
    invite_expires_at: toLocalDatetimeInput(gal.invite_expires_at),
    allow_downloads: gal.allow_downloads !== false,
    featured_on_home: gal.featured_on_home !== false,
    sort_order: typeof gal.sort_order === 'number' ? gal.sort_order : 1,
    published: gal.published !== false,
    photos: Array.isArray(gal.photos) ? [...gal.photos] : [],
  };
}

const AdminGalleriesWorkspace = ({ mode, showToast }) => {
  const [subTab, setSubTab] = useState('albums');
  const [galleries, setGalleries] = useState([]);
  const [selections, setSelections] = useState([]);
  const [isEmptyRemote, setIsEmptyRemote] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [editLang, setEditLang] = useState('en');
  const [draft, setDraft] = useState(() => makeBlankAlbum(1));
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [manualPhotoUrl, setManualPhotoUrl] = useState('');

  const bulkFileInputRef = useRef(null);
  const importInputRef = useRef(null);

  const loadGalleries = useCallback(async (keepSelectedId = null) => {
    setIsLoading(true);
    try {
      const state = await galleryClient.fetchAdminGalleries();
      setGalleries(state.galleries);
      setSelections(state.selections);
      setIsEmptyRemote(Boolean(state.isEmptyRemote));

      setDraft((prev) => {
        const targetId = keepSelectedId ?? prev.id;
        if (targetId) {
          const found = state.galleries.find((g) => String(g.id) === String(targetId));
          if (found) return cloneAlbumForEditor(found);
        }
        return state.galleries[0]
          ? cloneAlbumForEditor(state.galleries[0])
          : makeBlankAlbum(1);
      });
    } catch (err) {
      showToast(err.message || 'Failed to load photography galleries', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const state = await galleryClient.fetchAdminGalleries();
        if (!active) return;
        setGalleries(state.galleries);
        setSelections(state.selections);
        setIsEmptyRemote(Boolean(state.isEmptyRemote));
        if (state.galleries[0]) {
          setDraft(cloneAlbumForEditor(state.galleries[0]));
        }
      } catch (err) {
        if (!active) return;
        showToast(err.message || 'Failed to load photography galleries', 'error');
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showToast]);

  const counts = useMemo(() => {
    const pub = galleries.filter((g) => g.visibility !== 'private').length;
    const priv = galleries.filter((g) => g.visibility === 'private').length;
    return { all: galleries.length, public: pub, private: priv };
  }, [galleries]);

  const filteredGalleries = useMemo(() => {
    const sorted = [...galleries].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    if (visibilityFilter === 'public') return sorted.filter((g) => g.visibility !== 'private');
    if (visibilityFilter === 'private') return sorted.filter((g) => g.visibility === 'private');
    return sorted;
  }, [galleries, visibilityFilter]);

  const selectAlbum = (gal) => {
    setDraft(cloneAlbumForEditor(gal));
    setCopiedInvite(false);
  };

  const startNewAlbum = (defaultVisibility = 'public') => {
    const maxOrder = galleries.reduce((acc, g) => Math.max(acc, g.sort_order || 0), 0);
    setDraft({
      ...makeBlankAlbum(maxOrder + 1),
      visibility: defaultVisibility,
    });
    setCopiedInvite(false);
  };

  const updateLocalized = (field, value) => {
    setDraft((prev) => {
      const next = {
        ...prev,
        [field]: {
          ...(prev[field] || { en: '', es: '', fr: '' }),
          [editLang]: value,
        },
      };
      if (!prev.id && field === 'title' && editLang === 'en' && !prev.slug) {
        next.slug = slugifyGallery(value);
      }
      return next;
    });
  };

  const handleSaveAlbum = async (e) => {
    e.preventDefault();
    setIsBusy(true);
    try {
      const expiresIso = draft.invite_expires_at
        ? new Date(draft.invite_expires_at).toISOString()
        : null;

      const payload = {
        slug: draft.slug || slugifyGallery(draft.title?.en || 'album'),
        category: draft.category,
        title: draft.title,
        subtitle: draft.subtitle,
        event_date: draft.event_date || null,
        location: draft.location,
        cover_url: draft.cover_url,
        visibility: draft.visibility,
        invite_passcode: draft.invite_passcode,
        invite_expires_at: expiresIso,
        allow_downloads: draft.allow_downloads,
        featured_on_home: draft.visibility === 'public' ? draft.featured_on_home : false,
        sort_order: Number(draft.sort_order) || 1,
        published: draft.published,
      };

      if (draft.id) {
        const updated = await galleryClient.updateGallery(draft.id, payload);
        setGalleries((prev) =>
          prev
            .map((g) => (String(g.id) === String(updated.id) ? updated : g))
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        );
        setDraft(cloneAlbumForEditor(updated));
        showToast('Album updated');
      } else {
        const created = await galleryClient.createGallery(payload);
        setGalleries((prev) =>
          [...prev, created].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        );
        setDraft(cloneAlbumForEditor(created));
        setIsEmptyRemote(false);
        showToast(
          created.visibility === 'private'
            ? 'Private invite-only album created — ready to upload photos'
            : 'Public album created — ready to upload photos'
        );
      }
    } catch (err) {
      showToast(err.message || 'Failed to save album', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteAlbum = async (id) => {
    if (!id) return;
    setIsBusy(true);
    try {
      await galleryClient.deleteGallery(id);
      const remaining = galleries.filter((g) => String(g.id) !== String(id));
      setGalleries(remaining);
      if (String(draft.id) === String(id)) {
        setDraft(remaining[0] ? cloneAlbumForEditor(remaining[0]) : makeBlankAlbum(1));
      }
      showToast('Album deleted');
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRotateInvite = async () => {
    if (!draft.id) return;
    setIsBusy(true);
    try {
      const updated = await galleryClient.regenerateInviteToken(draft.id);
      setGalleries((prev) =>
        prev.map((g) => (String(g.id) === String(updated.id) ? updated : g))
      );
      setDraft(cloneAlbumForEditor(updated));
      showToast('Generated new private invitation link (previous link revoked)');
    } catch (err) {
      showToast(err.message || 'Failed to rotate invite link', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const inviteUrl = draft.invite_token ? buildInviteUrl(draft.invite_token) : '';

  const handleCopyInviteLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      showToast('Invitation link copied');
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      showToast('Unable to copy link', 'error');
    }
  };

  const syncPhotosLocally = (galleryId, nextPhotos, nextCover) => {
    setGalleries((prev) =>
      prev.map((g) => {
        if (String(g.id) !== String(galleryId)) return g;
        return {
          ...g,
          cover_url: nextCover ?? g.cover_url,
          cover: nextCover ?? g.cover,
          photos: nextPhotos,
        };
      })
    );
    setDraft((prev) => {
      if (String(prev.id) !== String(galleryId)) return prev;
      return {
        ...prev,
        cover_url: nextCover ?? prev.cover_url,
        photos: nextPhotos,
      };
    });
  };

  const handleBulkUpload = async (fileList) => {
    if (!draft.id || !fileList?.length) return;
    setIsUploading(true);
    try {
      const startOrder = (draft.photos || []).length + 1;
      const added = await galleryClient.uploadGalleryPhotos(draft.id, fileList, startOrder);
      const nextPhotos = [...(draft.photos || []), ...added];
      let nextCover = draft.cover_url;

      if (!nextCover && added[0]?.image_url) {
        nextCover = added[0].image_url;
        await galleryClient.updateGallery(draft.id, {
          ...draft,
          cover_url: nextCover,
          invite_expires_at: draft.invite_expires_at
            ? new Date(draft.invite_expires_at).toISOString()
            : null,
        });
      }

      syncPhotosLocally(draft.id, nextPhotos, nextCover);
      showToast(`Uploaded ${added.length} photo${added.length === 1 ? '' : 's'} to album`);
    } catch (err) {
      showToast(err.message || 'Photo upload failed', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddPhotoByUrl = async () => {
    const cleanUrl = manualPhotoUrl.trim();
    if (!draft.id || !cleanUrl) return;
    setIsBusy(true);
    try {
      const photo = await galleryClient.addGalleryPhotoByUrl(draft.id, {
        image_url: cleanUrl,
        aspect: 'landscape',
        sort_order: (draft.photos || []).length + 1,
      });
      const nextPhotos = [...(draft.photos || []), photo];
      const nextCover = draft.cover_url || photo.image_url;
      syncPhotosLocally(draft.id, nextPhotos, nextCover);
      setManualPhotoUrl('');
      showToast('Photo added to album');
    } catch (err) {
      showToast(err.message || 'Failed to add photo', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdatePhoto = async (photo, patch) => {
    try {
      const updated = await galleryClient.updateGalleryPhoto(photo.id, patch);
      const nextPhotos = (draft.photos || []).map((p) =>
        String(p.id) === String(photo.id) ? updated : p
      );
      syncPhotosLocally(draft.id, nextPhotos);
    } catch (err) {
      showToast(err.message || 'Failed to update photo', 'error');
    }
  };

  const handleSetCover = async (photo) => {
    if (!draft.id) return;
    try {
      const nextCover = photo.image_url || photo.src;
      await galleryClient.updateGallery(draft.id, {
        ...draft,
        cover_url: nextCover,
        invite_expires_at: draft.invite_expires_at
          ? new Date(draft.invite_expires_at).toISOString()
          : null,
      });
      syncPhotosLocally(draft.id, draft.photos, nextCover);
      showToast('Album cover updated');
    } catch (err) {
      showToast(err.message || 'Failed to update cover', 'error');
    }
  };

  const handleMovePhoto = async (index, delta) => {
    const photos = [...(draft.photos || [])];
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const [item] = photos.splice(index, 1);
    photos.splice(target, 0, item);
    const reindexed = photos.map((p, idx) => ({ ...p, sort_order: idx + 1 }));
    syncPhotosLocally(draft.id, reindexed);
    try {
      await galleryClient.reorderGalleryPhotos(
        draft.id,
        reindexed.map((p) => p.id)
      );
    } catch (err) {
      showToast(err.message || 'Failed to save photo order', 'error');
    }
  };

  const handleDeletePhoto = async (photo) => {
    try {
      await galleryClient.deleteGalleryPhoto(photo.id, photo.storage_path);
      const nextPhotos = (draft.photos || []).filter((p) => String(p.id) !== String(photo.id));
      syncPhotosLocally(draft.id, nextPhotos);
      showToast('Photo removed from album');
    } catch (err) {
      showToast(err.message || 'Failed to delete photo', 'error');
    }
  };

  const handleSelectionStatus = async (id, status) => {
    try {
      const updated = await galleryClient.updateSelectionStatus(id, status);
      setSelections((prev) =>
        prev.map((s) => (String(s.id) === String(id) ? { ...s, status: updated.status } : s))
      );
      showToast(`Marked selection as ${status}`);
    } catch (err) {
      showToast(err.message || 'Failed to update selection', 'error');
    }
  };

  const handleDeleteSelection = async (id) => {
    try {
      await galleryClient.deleteGallerySelection(id);
      setSelections((prev) => prev.filter((s) => String(s.id) !== String(id)));
      showToast('Selection deleted');
    } catch (err) {
      showToast(err.message || 'Failed to delete selection', 'error');
    }
  };

  const handleExportGalleries = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      domain: 'efecto-photography-galleries',
      galleries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `efecto-galleries-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported Photography Galleries JSON');
  };

  const handleImportGalleries = async (file) => {
    if (!file) return;
    setIsBusy(true);
    try {
      const parsed = JSON.parse(await file.text());
      const state = await galleryClient.importGalleriesSnapshot(parsed);
      setGalleries(state.galleries);
      setSelections(state.selections);
      setIsEmptyRemote(false);
      if (state.galleries[0]) setDraft(cloneAlbumForEditor(state.galleries[0]));
      showToast('Imported Photography Galleries snapshot');
    } catch (err) {
      showToast(err.message || 'Invalid galleries JSON', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSeedGalleries = async () => {
    setIsBusy(true);
    try {
      const state = await galleryClient.seedDefaultGalleries();
      setGalleries(state.galleries);
      setSelections(state.selections);
      setIsEmptyRemote(false);
      if (state.galleries[0]) setDraft(cloneAlbumForEditor(state.galleries[0]));
      showToast('Seeded 4 starter photography galleries');
    } catch (err) {
      showToast(err.message || 'Seed failed', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="admin-galleries-workspace">
      {/* Sub-navigation strictly scoped to Photography Galleries */}
      <div className="admin-subtabs-row">
        <div className="admin-tabs-bar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`admin-tab ${subTab === 'albums' ? 'is-active' : ''}`}
            onClick={() => setSubTab('albums')}
          >
            <ImageIcon size={15} />
            <span>
              Albums ({counts.all} · {counts.private} Private)
            </span>
          </button>
          <button
            type="button"
            className={`admin-tab ${subTab === 'selections' ? 'is-active' : ''}`}
            onClick={() => setSubTab('selections')}
          >
            <Heart size={15} />
            <span>Client Selections ({selections.length})</span>
          </button>
          <button
            type="button"
            className={`admin-tab ${subTab === 'gallery-db' ? 'is-active' : ''}`}
            onClick={() => setSubTab('gallery-db')}
          >
            <Database size={15} />
            <span>Galleries DB & Seed</span>
          </button>
        </div>

        <span className="admin-isolation-tag">
          <Lock size={12} />
          <span>
            Isolated Storage: <code>{GALLERY_STORAGE_BUCKET}</code> ·{' '}
            <code>efecto_photo_galleries</code>
          </span>
        </span>
      </div>

      {/* SUB-TAB 1: ALBUMS & PHOTOS */}
      {subTab === 'albums' && (
        <section className="admin-works-layout">
          {/* Left Rail: Album Directory */}
          <div className="admin-panel admin-works-rail">
            <div className="admin-gal-filter-pills">
              <button
                type="button"
                className={`admin-chip-toggle ${visibilityFilter === 'all' ? 'is-on' : ''}`}
                onClick={() => setVisibilityFilter('all')}
              >
                All ({counts.all})
              </button>
              <button
                type="button"
                className={`admin-chip-toggle ${visibilityFilter === 'public' ? 'is-on' : ''}`}
                onClick={() => setVisibilityFilter('public')}
              >
                Public ({counts.public})
              </button>
              <button
                type="button"
                className={`admin-chip-toggle ${visibilityFilter === 'private' ? 'is-on' : ''}`}
                onClick={() => setVisibilityFilter('private')}
              >
                Private ({counts.private})
              </button>
            </div>

            <div className="admin-gal-create-row">
              <button
                type="button"
                className="admin-primary-btn"
                style={{ flex: 1 }}
                onClick={() => startNewAlbum('public')}
              >
                <Plus size={14} />
                <span>Public Album</span>
              </button>
              <button
                type="button"
                className="admin-secondary-btn"
                style={{ flex: 1 }}
                onClick={() => startNewAlbum('private')}
              >
                <Lock size={14} />
                <span>Private Invite</span>
              </button>
            </div>

            {isLoading ? (
              <p className="admin-panel-desc">Loading albums...</p>
            ) : filteredGalleries.length === 0 ? (
              <p className="admin-panel-desc">
                No albums match this filter yet. Create one above or seed starter albums.
              </p>
            ) : (
              <div className="admin-works-list">
                {filteredGalleries.map((gal) => {
                  const isSelected = String(draft.id) === String(gal.id);
                  const isPrivate = gal.visibility === 'private';
                  return (
                    <div
                      key={gal.id}
                      className={`admin-work-item ${isSelected ? 'is-selected' : ''} ${gal.published === false ? 'is-draft' : ''}`}
                      onClick={() => selectAlbum(gal)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') selectAlbum(gal);
                      }}
                    >
                      {gal.cover_url ? (
                        <img src={gal.cover_url} alt="" className="admin-work-thumb" />
                      ) : (
                        <div className="admin-work-thumb admin-thumb-placeholder">
                          <ImageIcon size={16} />
                        </div>
                      )}
                      <div className="admin-work-meta">
                        <strong>{gal.title?.en || gal.slug || 'Untitled Album'}</strong>
                        <div className="admin-work-tags">
                          <span className={isPrivate ? 'admin-badge-private' : 'admin-badge-public'}>
                            {isPrivate ? 'INVITE ONLY' : 'PUBLIC'}
                          </span>
                          <span>{(gal.photos || []).length} photos</span>
                          {gal.invite_passcode && <span>PIN</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="admin-icon-danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteAlbum(gal.id);
                        }}
                        title="Delete album"
                        aria-label="Delete album"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Panel: Album Settings + Invite Controls + Photo Manager */}
          <div className="admin-stack">
            <form className="admin-panel admin-work-editor" onSubmit={handleSaveAlbum}>
              <div className="admin-editor-header">
                <div>
                  <h2>{draft.id ? 'Edit Photography Album' : 'Create New Photography Album'}</h2>
                  <p className="admin-panel-desc" style={{ marginBottom: 0 }}>
                    Stored strictly in <code>efecto_photo_galleries</code> — isolated from agency works &amp; site copy.
                  </p>
                </div>
                <label className="admin-switch">
                  <input
                    type="checkbox"
                    checked={draft.published !== false}
                    onChange={(e) => setDraft((p) => ({ ...p, published: e.target.checked }))}
                  />
                  <span>Published</span>
                </label>
              </div>

              {/* Access & Privacy Card */}
              <div className={`admin-privacy-card ${draft.visibility === 'private' ? 'is-private' : ''}`}>
                <div className="admin-privacy-top">
                  <div>
                    <span className="admin-privacy-label">Album Access &amp; Visibility</span>
                    <p className="admin-privacy-hint">
                      {draft.visibility === 'private'
                        ? 'Hidden from /photography and public listings. Only reachable with the invitation link below.'
                        : 'Visible publicly in the Photography showcase and Gallery directory.'}
                    </p>
                  </div>
                  <div className="admin-visibility-toggle" role="radiogroup" aria-label="Album visibility">
                    <button
                      type="button"
                      className={`admin-vis-btn ${draft.visibility === 'public' ? 'is-active' : ''}`}
                      onClick={() => setDraft((p) => ({ ...p, visibility: 'public' }))}
                    >
                      <Globe size={14} />
                      <span>Public</span>
                    </button>
                    <button
                      type="button"
                      className={`admin-vis-btn ${draft.visibility === 'private' ? 'is-active is-private' : ''}`}
                      onClick={() => setDraft((p) => ({ ...p, visibility: 'private' }))}
                    >
                      <Lock size={14} />
                      <span>Private (Invite Only)</span>
                    </button>
                  </div>
                </div>

                {/* Invite Link + Passcode + Expiry */}
                {draft.visibility === 'private' && (
                  <div className="admin-invite-controls">
                    {draft.id && draft.invite_token ? (
                      <div className="admin-invite-link-box">
                        <span className="admin-invite-sublabel">Client Invitation Link</span>
                        <div className="admin-invite-url-row">
                          <input type="text" value={inviteUrl} readOnly />
                          <button
                            type="button"
                            className="admin-primary-btn"
                            onClick={handleCopyInviteLink}
                          >
                            {copiedInvite ? <Check size={14} /> : <Copy size={14} />}
                            <span>{copiedInvite ? 'Copied' : 'Copy Link'}</span>
                          </button>
                          <a
                            href={inviteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="admin-secondary-btn"
                            title="Preview private album"
                          >
                            <ExternalLink size={14} />
                            <span>Preview</span>
                          </a>
                          <button
                            type="button"
                            className="admin-secondary-btn"
                            onClick={handleRotateInvite}
                            disabled={isBusy}
                            title="Revoke old link and generate a new token"
                          >
                            <RefreshCw size={14} />
                            <span>Rotate</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="admin-invite-pending-note">
                        Save this album first to generate its unique private invitation link.
                      </p>
                    )}

                    <div className="admin-grid-2">
                      <label className="admin-field">
                        <span>
                          <KeyRound size={11} style={{ display: 'inline', marginRight: 4 }} />
                          Optional Passcode / PIN
                        </span>
                        <input
                          type="text"
                          value={draft.invite_passcode || ''}
                          onChange={(e) =>
                            setDraft((p) => ({ ...p, invite_passcode: e.target.value }))
                          }
                          placeholder="Leave empty for link-only access"
                        />
                      </label>
                      <label className="admin-field">
                        <span>Optional Link Expiration</span>
                        <input
                          type="datetime-local"
                          value={draft.invite_expires_at || ''}
                          onChange={(e) =>
                            setDraft((p) => ({ ...p, invite_expires_at: e.target.value }))
                          }
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Tri-Lingual Title & Subtitle */}
              <div className="admin-lang-bar">
                <span>Album Copy:</span>
                {LANG_TABS.map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`admin-lang-btn ${editLang === code ? 'is-active' : ''}`}
                    onClick={() => setEditLang(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>Album Title ({editLang.toUpperCase()})</span>
                  <input
                    type="text"
                    value={draft.title?.[editLang] || ''}
                    onChange={(e) => updateLocalized('title', e.target.value)}
                    placeholder="e.g. Sofia & Mateo Wedding"
                    required={editLang === 'en'}
                  />
                </label>

                <label className="admin-field">
                  <span>Subtitle / Event Summary ({editLang.toUpperCase()})</span>
                  <input
                    type="text"
                    value={draft.subtitle?.[editLang] || ''}
                    onChange={(e) => updateLocalized('subtitle', e.target.value)}
                    placeholder="e.g. Ceremony, portraits & candlelit reception"
                  />
                </label>
              </div>

              <div className="admin-grid-4">
                <label className="admin-field">
                  <span>URL Slug</span>
                  <input
                    type="text"
                    value={draft.slug || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, slug: e.target.value }))}
                    placeholder="sofia-mateo-wedding"
                  />
                </label>

                <label className="admin-field">
                  <span>Category</span>
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
                  >
                    {GALLERY_CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="admin-field">
                  <span>Event Date</span>
                  <input
                    type="date"
                    value={draft.event_date || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, event_date: e.target.value }))}
                  />
                </label>

                <label className="admin-field">
                  <span>Order</span>
                  <input
                    type="number"
                    value={draft.sort_order ?? 1}
                    onChange={(e) => setDraft((p) => ({ ...p, sort_order: Number(e.target.value) }))}
                  />
                </label>
              </div>

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>Location (Optional)</span>
                  <input
                    type="text"
                    value={draft.location || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))}
                    placeholder="e.g. Montreal, QC · Botanical Conservatory"
                  />
                </label>

                <label className="admin-field">
                  <span>Cover Image URL (auto-set from photos)</span>
                  <input
                    type="text"
                    value={draft.cover_url || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, cover_url: e.target.value }))}
                    placeholder="/editorial/wedding04.jpg or https://..."
                  />
                </label>
              </div>

              <div className="admin-gal-toggles-row">
                <label className="admin-switch">
                  <input
                    type="checkbox"
                    checked={draft.allow_downloads !== false}
                    onChange={(e) => setDraft((p) => ({ ...p, allow_downloads: e.target.checked }))}
                  />
                  <span>Allow Client Photo Downloads</span>
                </label>

                {draft.visibility === 'public' && (
                  <label className="admin-switch">
                    <input
                      type="checkbox"
                      checked={draft.featured_on_home !== false}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, featured_on_home: e.target.checked }))
                      }
                    />
                    <span>Show on /photography Showcase</span>
                  </label>
                )}
              </div>

              <div className="admin-editor-actions">
                <button
                  type="submit"
                  className="admin-primary-btn"
                  disabled={isBusy || mode === 'static'}
                >
                  <Save size={15} />
                  <span>{isBusy ? 'Saving...' : draft.id ? 'Save Album Settings' : 'Create Album'}</span>
                </button>
              </div>
            </form>

            {/* Photo Uploader & Grid Manager (strictly for the selected album) */}
            <div className="admin-panel">
              <div className="admin-editor-header" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <h2>Album Photographs ({(draft.photos || []).length})</h2>
                  <p className="admin-panel-desc" style={{ marginBottom: 0 }}>
                    {draft.id
                      ? 'Drag and drop multiple photos to upload straight into this album.'
                      : 'Create and save the album above to unlock bulk photo uploading.'}
                  </p>
                </div>
                {draft.id && (
                  <button
                    type="button"
                    className="admin-primary-btn"
                    onClick={() => bulkFileInputRef.current?.click()}
                    disabled={isUploading || mode === 'static'}
                  >
                    <Upload size={15} />
                    <span>{isUploading ? 'Uploading Photos...' : 'Upload Photos'}</span>
                  </button>
                )}
              </div>

              {draft.id && (
                <>
                  <div
                    className="admin-bulk-dropzone"
                    onClick={() => bulkFileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files?.length) {
                        handleBulkUpload(e.dataTransfer.files);
                      }
                    }}
                  >
                    <Upload size={22} />
                    <strong>
                      {isUploading
                        ? 'Uploading to gallery storage...'
                        : 'Drop multiple JPG / PNG / WebP files here or click to browse'}
                    </strong>
                    <span>
                      Uploads go to isolated bucket <code>{GALLERY_STORAGE_BUCKET}</code>
                    </span>
                    <input
                      ref={bulkFileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={(e) => {
                        handleBulkUpload(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </div>

                  <div className="admin-add-row" style={{ marginTop: '0.85rem' }}>
                    <input
                      type="text"
                      value={manualPhotoUrl}
                      onChange={(e) => setManualPhotoUrl(e.target.value)}
                      placeholder="Or attach an existing image URL (/editorial/... or https://...)"
                    />
                    <button
                      type="button"
                      className="admin-secondary-btn"
                      onClick={handleAddPhotoByUrl}
                      disabled={isBusy || !manualPhotoUrl.trim() || mode === 'static'}
                    >
                      <Plus size={14} />
                      <span>Add URL</span>
                    </button>
                  </div>

                  {(draft.photos || []).length === 0 ? (
                    <p className="admin-panel-desc" style={{ marginTop: '1rem', marginBottom: 0 }}>
                      No photographs in this album yet. Upload photos above to populate it.
                    </p>
                  ) : (
                    <div className="admin-photo-grid">
                      {(draft.photos || []).map((photo, idx) => {
                        const isCover = draft.cover_url === (photo.image_url || photo.src);
                        return (
                          <div key={photo.id} className="admin-photo-card">
                            <div className="admin-photo-thumb-wrap">
                              <img
                                src={photo.image_url || photo.src}
                                alt={`Plate ${idx + 1}`}
                                loading="lazy"
                              />
                              <span className="admin-photo-index">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                              <div className="admin-photo-badges">
                                {isCover && <span className="admin-photo-badge is-cover">COVER</span>}
                                {photo.is_hero_plate && draft.visibility === 'public' && (
                                  <span className="admin-photo-badge is-hero">HERO</span>
                                )}
                              </div>
                            </div>

                            <div className="admin-photo-controls">
                              <select
                                value={photo.aspect || 'landscape'}
                                onChange={(e) =>
                                  handleUpdatePhoto(photo, { aspect: e.target.value })
                                }
                                aria-label="Grid aspect layout"
                              >
                                {PHOTO_ASPECTS.map((a) => (
                                  <option key={a.key} value={a.key}>
                                    {a.label}
                                  </option>
                                ))}
                              </select>

                              <div className="admin-photo-actions">
                                <button
                                  type="button"
                                  className={isCover ? 'is-active' : ''}
                                  onClick={() => handleSetCover(photo)}
                                  title="Set as album cover"
                                  aria-label="Set as album cover"
                                >
                                  <Star size={13} />
                                </button>
                                {draft.visibility === 'public' && (
                                  <button
                                    type="button"
                                    className={photo.is_hero_plate ? 'is-active' : ''}
                                    onClick={() =>
                                      handleUpdatePhoto(photo, {
                                        is_hero_plate: !photo.is_hero_plate,
                                      })
                                    }
                                    title="Feature in Photography Hero carousel"
                                    aria-label="Feature in Photography Hero carousel"
                                  >
                                    <Eye size={13} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleMovePhoto(idx, -1)}
                                  disabled={idx === 0}
                                  title="Move earlier"
                                  aria-label="Move earlier"
                                >
                                  <ArrowLeft size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMovePhoto(idx, 1)}
                                  disabled={idx === draft.photos.length - 1}
                                  title="Move later"
                                  aria-label="Move later"
                                >
                                  <ArrowRight size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="admin-icon-danger"
                                  onClick={() => handleDeletePhoto(photo)}
                                  title="Delete photo"
                                  aria-label="Delete photo"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* SUB-TAB 2: CLIENT PROOFING SELECTIONS */}
      {subTab === 'selections' && (
        <section className="admin-panel">
          <div className="admin-editor-header" style={{ marginBottom: '1rem' }}>
            <div>
              <h2>Client Proofing Selections</h2>
              <p className="admin-panel-desc" style={{ marginBottom: 0 }}>
                Favorites &amp; retouching notes submitted by clients from public or private albums (<code>efecto_gallery_selections</code>).
              </p>
            </div>
            <button
              type="button"
              className="admin-secondary-btn"
              onClick={() => loadGalleries(draft.id)}
            >
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
          </div>

          {selections.length === 0 ? (
            <p className="admin-panel-desc">No client selections recorded yet.</p>
          ) : (
            <div className="admin-records-list">
              {selections.map((sel) => {
                const noteEntries = Object.entries(sel.notes || {}).filter(
                  ([, val]) => String(val || '').trim() !== ''
                );
                return (
                  <div key={sel.id} className="admin-record-card">
                    <div className="admin-record-top">
                      <div>
                        <strong>{sel.client_name || 'Gallery Client'}</strong>
                        <span className="admin-record-sub">
                          {sel.client_contact} · Album: <code>{sel.gallery_slug || 'mixed'}</code> ·{' '}
                          {(sel.photo_ids || []).length} selected
                        </span>
                      </div>
                      <div className="admin-record-actions">
                        <select
                          value={sel.status || 'new'}
                          onChange={(e) => handleSelectionStatus(sel.id, e.target.value)}
                          aria-label="Selection status"
                        >
                          <option value="new">New</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="archived">Archived</option>
                        </select>
                        <button
                          type="button"
                          className="admin-icon-danger"
                          onClick={() => handleDeleteSelection(sel.id)}
                          aria-label="Delete selection"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {noteEntries.length > 0 && (
                      <div className="admin-record-notes">
                        {noteEntries.map(([photoId, note]) => (
                          <div key={photoId} className="admin-record-note-row">
                            <code>{photoId}</code>
                            <span>{note}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 3: GALLERIES DATABASE & SEED */}
      {subTab === 'gallery-db' && (
        <section className="admin-grid-2-uneven">
          <div className="admin-panel">
            <h2>Photography Galleries Backup &amp; Seed</h2>
            <p className="admin-panel-desc">
              Completely independent from Site CMS data. Locally stored in{' '}
              <code>data/galleries-db.json</code>; in production synced to{' '}
              <code>efecto_photo_galleries</code>, <code>efecto_gallery_photos</code>, and{' '}
              <code>{GALLERY_STORAGE_BUCKET}</code>.
            </p>
            <div className="admin-sync-actions">
              <button
                type="button"
                className="admin-secondary-btn"
                onClick={handleExportGalleries}
              >
                <Download size={15} />
                <span>Export Galleries JSON</span>
              </button>

              <button
                type="button"
                className="admin-secondary-btn"
                onClick={() => importInputRef.current?.click()}
                disabled={isBusy || mode === 'static'}
              >
                <FolderOpen size={15} />
                <span>Import Galleries JSON</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json"
                hidden
                onChange={(e) => handleImportGalleries(e.target.files?.[0])}
              />

              {(isEmptyRemote || mode === 'supabase' || mode === 'local') && (
                <button
                  type="button"
                  className="admin-primary-btn"
                  onClick={handleSeedGalleries}
                  disabled={isBusy || mode === 'static'}
                >
                  <Database size={15} />
                  <span>Seed 4 Starter Galleries (Weddings, Family, Events, Celebrations)</span>
                </button>
              )}

              <button
                type="button"
                className="admin-secondary-btn"
                onClick={() => loadGalleries(draft.id)}
              >
                <RefreshCw size={14} />
                <span>Reload Galleries DB</span>
              </button>
            </div>
          </div>

          <div className="admin-panel">
            <h2>Private Album Security Architecture</h2>
            <ol className="admin-checklist">
              <li>
                <strong>Row Level Security (RLS)</strong> blocks anonymous <code>SELECT</code> on
                all rows in <code>efecto_photo_galleries</code> and <code>efecto_gallery_photos</code> where{' '}
                <code>visibility = &apos;private&apos;</code>.
              </li>
              <li>
                Invited clients unlock private albums strictly through the{' '}
                <code>efecto_get_gallery_by_invite(p_token, p_passcode)</code> Supabase RPC function.
              </li>
              <li>
                Each private album gets a cryptographically random 32-character{' '}
                <code>invite_token</code>, plus optional <strong>Passcode / PIN</strong> and{' '}
                <strong>Expiration Date</strong>.
              </li>
              <li>
                Rotating an album&apos;s invite link immediately invalidates any previously shared URL.
              </li>
            </ol>
          </div>
        </section>
      )}
    </div>
  );
};

export default AdminGalleriesWorkspace;
