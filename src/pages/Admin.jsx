import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Database,
  Download,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  LogOut,
  Plus,
  Save,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { DEFAULT_CMS_DATA } from '../data/defaultCmsData';
import { isSupabaseConfigured, supabase } from '../lib/cms';
import './Admin.css';

const SECTION_OPTIONS = [
  { key: 'archive', label: 'Our Archive' },
  { key: 'photography', label: 'Photography' },
  { key: 'marketing', label: 'Digital & Marketing' },
  { key: 'development', label: 'Dev & Tech' },
  { key: 'weddings', label: 'Weddings' },
];

const CATEGORY_OPTIONS = [
  { key: 'photography', label: 'Photography' },
  { key: 'marketing', label: 'Digital & Marketing' },
  { key: 'development', label: 'Dev & Tech' },
  { key: 'weddings', label: 'Weddings' },
];

const BENTO_SIZES = ['small', 'medium', 'large', 'wide'];
const LANG_TABS = ['en', 'es', 'fr'];

function makeBlankWork(sortOrder) {
  return {
    id: null,
    sections: ['archive', 'photography'],
    category: 'photography',
    year: String(new Date().getFullYear()),
    region: 'US · Canada · Mexico',
    image_url: '/gallery1.jpg',
    bento_size: 'medium',
    sort_order: sortOrder,
    published: true,
    title: { en: '', es: '', fr: '' },
    summary: { en: '', es: '', fr: '' },
    narrative: { en: '', es: '', fr: '' },
    tag: { en: 'EDITORIAL', es: 'EDITORIAL', fr: 'ÉDITORIAL' },
    meta: { en: 'STUDIO', es: 'ESTUDIO', fr: 'STUDIO' },
    deliverables: { en: [], es: [], fr: [] },
  };
}

function cloneWorkForEditor(work) {
  return {
    ...work,
    sections: Array.isArray(work.sections) ? [...work.sections] : ['archive'],
    title: { en: '', es: '', fr: '', ...(work.title || {}) },
    summary: { en: '', es: '', fr: '', ...(work.summary || {}) },
    narrative: { en: '', es: '', fr: '', ...(work.narrative || {}) },
    tag: { en: '', es: '', fr: '', ...(work.tag || {}) },
    meta: { en: '', es: '', fr: '', ...(work.meta || {}) },
    deliverables: {
      en: Array.isArray(work.deliverables?.en) ? [...work.deliverables.en] : [],
      es: Array.isArray(work.deliverables?.es) ? [...work.deliverables.es] : [],
      fr: Array.isArray(work.deliverables?.fr) ? [...work.deliverables.fr] : [],
    },
  };
}

const Admin = () => {
  const {
    mode,
    isEmptyRemote,
    works,
    partners,
    sectionSettings,
    globalSettings,
    createWork,
    updateWork,
    deleteWork,
    savePartners,
    saveSectionSettings,
    uploadImage,
    importSnapshot,
    refresh,
  } = useContent();

  // Supabase Auth state (enforced automatically when Supabase env vars are configured)
  const [session, setSession] = useState(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard navigation & feedback
  const [activeTab, setActiveTab] = useState('works');
  const [toast, setToast] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  // Works editor state
  const [sectionFilter, setSectionFilter] = useState('all');
  const [editLang, setEditLang] = useState('en');
  const [draftWork, setDraftWork] = useState(() =>
    works[0] ? cloneWorkForEditor(works[0]) : makeBlankWork(1)
  );
  const [deliverablesInput, setDeliverablesInput] = useState(() =>
    (works[0]?.deliverables?.en || []).join(', ')
  );
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const importInputRef = useRef(null);

  // Partners editor state (null = synced directly with live DB partners)
  const [partnerEdits, setPartnerEdits] = useState(null);
  const partnerDrafts = partnerEdits ?? partners;
  const setPartnerDrafts = (updater) => {
    setPartnerEdits((prev) => {
      const base = prev ?? partners.map((p) => ({ ...p }));
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };
  const [newPartnerName, setNewPartnerName] = useState('');

  // Section & Global settings editor state (null = synced directly with live DB settings)
  const [globalEdits, setGlobalEdits] = useState(null);
  const globalDraft = globalEdits ?? globalSettings;
  const setGlobalDraft = (updater) => {
    setGlobalEdits((prev) => {
      const base = prev ?? { ...globalSettings };
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };
  const [activeCopySection, setActiveCopySection] = useState('landing');
  const [copyLang, setCopyLang] = useState('en');
  const [sectionEdits, setSectionEdits] = useState(null);
  const sectionDrafts = sectionEdits ?? sectionSettings;
  const setSectionDrafts = (updater) => {
    setSectionEdits((prev) => {
      const base = prev ?? { ...sectionSettings };
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };

  const showToast = (message, tone = 'success') => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 3800);
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session || null);
      setAuthChecked(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const filteredWorks = useMemo(() => {
    const sorted = [...works].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    if (sectionFilter === 'all') return sorted;
    return sorted.filter((w) => Array.isArray(w.sections) && w.sections.includes(sectionFilter));
  }, [works, sectionFilter]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });
      if (error) throw error;
      showToast('Signed in to Supabase Admin');
    } catch (err) {
      setAuthError(err.message || 'Invalid credentials');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    showToast('Signed out');
  };

  const selectWork = (work) => {
    const cloned = cloneWorkForEditor(work);
    setDraftWork(cloned);
    setDeliverablesInput((cloned.deliverables?.[editLang] || []).join(', '));
  };

  const startNewWork = () => {
    const maxOrder = works.reduce((acc, w) => Math.max(acc, w.sort_order || 0), 0);
    const blank = makeBlankWork(maxOrder + 1);
    setDraftWork(blank);
    setDeliverablesInput('');
  };

  const switchEditLang = (nextLang) => {
    const parsedDeliverables = deliverablesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setDraftWork((prev) => ({
      ...prev,
      deliverables: {
        ...prev.deliverables,
        [editLang]: parsedDeliverables,
      },
    }));
    setEditLang(nextLang);
    setDeliverablesInput((draftWork.deliverables?.[nextLang] || []).join(', '));
  };

  const toggleWorkSection = (sectionKey) => {
    setDraftWork((prev) => {
      const exists = prev.sections.includes(sectionKey);
      const next = exists
        ? prev.sections.filter((s) => s !== sectionKey)
        : [...prev.sections, sectionKey];
      return { ...prev, sections: next.length ? next : [sectionKey] };
    });
  };

  const updateLocalizedDraft = (field, value) => {
    setDraftWork((prev) => ({
      ...prev,
      [field]: {
        ...(prev[field] || { en: '', es: '', fr: '' }),
        [editLang]: value,
      },
    }));
  };

  const handleImageFile = async (file) => {
    if (!file) return;
    setIsUploading(true);
    try {
      const url = await uploadImage(file);
      setDraftWork((prev) => ({ ...prev, image_url: url }));
      showToast('Image uploaded');
    } catch (err) {
      showToast(err.message || 'Image upload failed', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveWork = async (e) => {
    e.preventDefault();
    setIsBusy(true);
    try {
      const parsedDeliverables = deliverablesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        ...draftWork,
        sort_order: Number(draftWork.sort_order) || 1,
        deliverables: {
          ...draftWork.deliverables,
          [editLang]: parsedDeliverables,
        },
      };

      if (draftWork.id) {
        const saved = await updateWork(draftWork.id, payload);
        const cloned = cloneWorkForEditor(saved);
        setDraftWork(cloned);
        setDeliverablesInput((cloned.deliverables?.[editLang] || []).join(', '));
        showToast('Work updated');
      } else {
        const created = await createWork(payload);
        const cloned = cloneWorkForEditor(created);
        setDraftWork(cloned);
        setDeliverablesInput((cloned.deliverables?.[editLang] || []).join(', '));
        showToast('Work created');
      }
    } catch (err) {
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteWork = async (id) => {
    if (!id) return;
    setIsBusy(true);
    try {
      await deleteWork(id);
      const remaining = works.filter((w) => String(w.id) !== String(id));
      const nextDraft = remaining[0] ? cloneWorkForEditor(remaining[0]) : makeBlankWork(1);
      setDraftWork(nextDraft);
      setDeliverablesInput((nextDraft.deliverables?.[editLang] || []).join(', '));
      showToast('Work deleted');
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddPartner = () => {
    const trimmed = newPartnerName.trim();
    if (!trimmed) return;
    setPartnerDrafts((prev) => [
      ...prev,
      { id: `p-${Date.now()}`, name: trimmed, url: '', sort_order: prev.length + 1, published: true },
    ]);
    setNewPartnerName('');
  };

  const movePartner = (index, delta) => {
    setPartnerDrafts((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleSavePartners = async () => {
    setIsBusy(true);
    try {
      await savePartners(partnerDrafts);
      setPartnerEdits(null);
      showToast('Partners saved');
    } catch (err) {
      showToast(err.message || 'Failed to save partners', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const updateSectionField = (sectionKey, field, value, isLocalized = true) => {
    setSectionDrafts((prev) => {
      const current = prev[sectionKey] || {};
      if (!isLocalized) {
        return { ...prev, [sectionKey]: { ...current, [field]: value } };
      }
      const existingLoc = typeof current[field] === 'object' && current[field] !== null
        ? current[field]
        : { en: '', es: '', fr: '' };
      return {
        ...prev,
        [sectionKey]: {
          ...current,
          [field]: { ...existingLoc, [copyLang]: value },
        },
      };
    });
  };

  const handleSaveSettings = async () => {
    setIsBusy(true);
    try {
      await saveSectionSettings('global', globalDraft);
      await saveSectionSettings(activeCopySection, sectionDrafts[activeCopySection] || {});
      setGlobalEdits(null);
      setSectionEdits(null);
      showToast('Page settings saved');
    } catch (err) {
      showToast(err.message || 'Failed to save settings', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      works,
      partners,
      section_settings: sectionSettings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `efecto-cms-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported JSON snapshot');
  };

  const handleImportFile = async (file) => {
    if (!file) return;
    setIsBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await importSnapshot(parsed);
      showToast('Imported snapshot into database');
    } catch (err) {
      showToast(err.message || 'Invalid JSON snapshot', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSeedRemote = async () => {
    setIsBusy(true);
    try {
      await importSnapshot(DEFAULT_CMS_DATA);
      showToast('Seeded database with starter works and partners');
    } catch (err) {
      showToast(err.message || 'Seed failed', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  // Auth Gate for Supabase Production Mode
  if (isSupabaseConfigured && !authChecked) {
    return (
      <div className="admin-auth-screen">
        <div className="admin-auth-card">Checking session...</div>
      </div>
    );
  }

  if (isSupabaseConfigured && !session) {
    return (
      <div className="admin-auth-screen">
        <div className="admin-auth-card">
          <div className="admin-auth-header">
            <span className="admin-auth-badge">
              <Lock size={14} />
              <span>EFECTO STUDIO CMS</span>
            </span>
            <h1>Admin Sign In</h1>
            <p>Sign in with your Supabase Admin email and password to manage live site content.</p>
          </div>

          <form className="admin-auth-form" onSubmit={handleSignIn}>
            <label>
              <span>Email</span>
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="admin@efectoagency.com"
                required
              />
            </label>
            <label>
              <span>Password</span>
              <input
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </label>
            {authError && <p className="admin-auth-error">{authError}</p>}
            <button type="submit" className="btn btn-primary admin-full-btn" disabled={authLoading}>
              {authLoading ? 'Signing In...' : 'Enter Dashboard'}
            </button>
          </form>

          <Link to="/" className="admin-back-link">
            <ArrowLeft size={15} />
            <span>Back to Site</span>
          </Link>
        </div>
      </div>
    );
  }

  const currentSectionDraft = sectionDrafts[activeCopySection] || {};

  return (
    <div className="admin-page">
      {toast && (
        <div className={`admin-toast admin-toast--${toast.tone}`} role="status">
          <Check size={15} />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Studio Header */}
      <header className="admin-topbar">
        <div className="admin-topbar-left">
          <Link to="/" className="admin-home-pill">
            <ArrowLeft size={15} />
            <span>Site</span>
          </Link>
          <div className="admin-brand">
            <span className="admin-brand-title">EFECTO CMS</span>
            <span className={`admin-mode-pill admin-mode--${mode}`}>
              <span className="admin-mode-dot" />
              {mode === 'local'
                ? 'Local Dev DB (data/cms-db.json)'
                : mode === 'supabase'
                  ? 'Supabase Connected'
                  : 'Read-Only Preview (Set Supabase Env)'}
            </span>
          </div>
        </div>

        <div className="admin-topbar-right">
          <div className="admin-preview-links">
            <Link to="/portfolio" target="_blank">Archive <ExternalLink size={12} /></Link>
            <Link to="/photography" target="_blank">Photography <ExternalLink size={12} /></Link>
            <Link to="/marketing" target="_blank">Marketing <ExternalLink size={12} /></Link>
            <Link to="/development" target="_blank">Dev & Tech <ExternalLink size={12} /></Link>
          </div>
          {isSupabaseConfigured && session && (
            <button type="button" className="admin-signout-btn" onClick={handleSignOut}>
              <LogOut size={15} />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Navigation Tabs */}
      <div className="admin-tabs-bar">
        <button
          type="button"
          className={`admin-tab ${activeTab === 'works' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('works')}
        >
          <ImageIcon size={16} />
          <span>Works & Media ({works.length})</span>
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === 'copy' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('copy')}
        >
          <Settings size={16} />
          <span>Pages & Landing</span>
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === 'partners' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('partners')}
        >
          <Users size={16} />
          <span>Partners ({partners.length})</span>
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === 'database' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('database')}
        >
          <Database size={16} />
          <span>Database & Sync</span>
        </button>
      </div>

      {/* TAB 1: WORKS & MEDIA */}
      {activeTab === 'works' && (
        <section className="admin-works-layout">
          {/* Left Rail: Filter + Works List */}
          <div className="admin-panel admin-works-rail">
            <div className="admin-rail-header">
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                aria-label="Filter works by section"
              >
                <option value="all">All Sections ({works.length})</option>
                {SECTION_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>{opt.label}</option>
                ))}
              </select>
              <button type="button" className="admin-primary-btn" onClick={startNewWork}>
                <Plus size={15} />
                <span>New Work</span>
              </button>
            </div>

            <div className="admin-works-list">
              {filteredWorks.map((work) => {
                const isSelected = String(draftWork.id) === String(work.id);
                return (
                  <div
                    key={work.id}
                    className={`admin-work-item ${isSelected ? 'is-selected' : ''} ${work.published === false ? 'is-draft' : ''}`}
                    onClick={() => selectWork(work)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') selectWork(work);
                    }}
                  >
                    <img src={work.image_url || '/gallery1.jpg'} alt="" className="admin-work-thumb" />
                    <div className="admin-work-meta">
                      <strong>{work.title?.en || 'Untitled Work'}</strong>
                      <div className="admin-work-tags">
                        {(work.sections || []).map((s) => (
                          <span key={s}>{s}</span>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="admin-icon-danger"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteWork(work.id);
                      }}
                      title="Delete work"
                      aria-label="Delete work"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Editor: Upload + Metadata + Tri-Lingual Fields */}
          <form className="admin-panel admin-work-editor" onSubmit={handleSaveWork}>
            <div className="admin-editor-header">
              <h2>{draftWork.id ? 'Edit Work' : 'New Work'}</h2>
              <label className="admin-switch">
                <input
                  type="checkbox"
                  checked={draftWork.published !== false}
                  onChange={(e) => setDraftWork((prev) => ({ ...prev, published: e.target.checked }))}
                />
                <span>Published</span>
              </label>
            </div>

            {/* Image Upload & Preview */}
            <div className="admin-media-row">
              <div
                className="admin-dropzone"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleImageFile(file);
                }}
              >
                {draftWork.image_url ? (
                  <img src={draftWork.image_url} alt="Preview" className="admin-preview-img" />
                ) : (
                  <div className="admin-dropzone-empty">
                    <Upload size={22} />
                    <span>Drop image or click to upload</span>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleImageFile(e.target.files?.[0])}
                />
              </div>

              <div className="admin-media-controls">
                <button
                  type="button"
                  className="admin-secondary-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                >
                  <Upload size={15} />
                  <span>{isUploading ? 'Uploading...' : 'Upload Image'}</span>
                </button>
                <label className="admin-field">
                  <span>Image URL / Path</span>
                  <input
                    type="text"
                    value={draftWork.image_url || ''}
                    onChange={(e) => setDraftWork((prev) => ({ ...prev, image_url: e.target.value }))}
                    placeholder="/uploads/photo.webp or https://..."
                  />
                </label>

                <div className="admin-field">
                  <span>Display On Pages</span>
                  <div className="admin-section-checks">
                    {SECTION_OPTIONS.map((opt) => {
                      const checked = (draftWork.sections || []).includes(opt.key);
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          className={`admin-chip-toggle ${checked ? 'is-on' : ''}`}
                          onClick={() => toggleWorkSection(opt.key)}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Core Metadata Grid */}
            <div className="admin-grid-4">
              <label className="admin-field">
                <span>Primary Category</span>
                <select
                  value={draftWork.category}
                  onChange={(e) => setDraftWork((prev) => ({ ...prev, category: e.target.value }))}
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                  ))}
                </select>
              </label>

              <label className="admin-field">
                <span>Bento Tile Size</span>
                <select
                  value={draftWork.bento_size}
                  onChange={(e) => setDraftWork((prev) => ({ ...prev, bento_size: e.target.value }))}
                >
                  {BENTO_SIZES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>

              <label className="admin-field">
                <span>Year</span>
                <input
                  type="text"
                  value={draftWork.year || ''}
                  onChange={(e) => setDraftWork((prev) => ({ ...prev, year: e.target.value }))}
                />
              </label>

              <label className="admin-field">
                <span>Order</span>
                <input
                  type="number"
                  value={draftWork.sort_order ?? 1}
                  onChange={(e) => setDraftWork((prev) => ({ ...prev, sort_order: Number(e.target.value) }))}
                />
              </label>
            </div>

            <label className="admin-field">
              <span>Market / Region (Archive Case Study Drawer)</span>
              <input
                type="text"
                value={draftWork.region || ''}
                onChange={(e) => setDraftWork((prev) => ({ ...prev, region: e.target.value }))}
              />
            </label>

            {/* Tri-Lingual Copy Tabs */}
            <div className="admin-lang-bar">
              <span>Language Copy:</span>
              {LANG_TABS.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`admin-lang-btn ${editLang === code ? 'is-active' : ''}`}
                  onClick={() => switchEditLang(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="admin-grid-2">
              <label className="admin-field">
                <span>Title ({editLang.toUpperCase()})</span>
                <input
                  type="text"
                  value={draftWork.title?.[editLang] || ''}
                  onChange={(e) => updateLocalizedDraft('title', e.target.value)}
                  required={editLang === 'en'}
                />
              </label>

              <label className="admin-field">
                <span>Summary / Caption ({editLang.toUpperCase()})</span>
                <input
                  type="text"
                  value={draftWork.summary?.[editLang] || ''}
                  onChange={(e) => updateLocalizedDraft('summary', e.target.value)}
                />
              </label>
            </div>

            <label className="admin-field">
              <span>Case Study Narrative ({editLang.toUpperCase()})</span>
              <textarea
                rows="3"
                value={draftWork.narrative?.[editLang] || ''}
                onChange={(e) => updateLocalizedDraft('narrative', e.target.value)}
              />
            </label>

            <div className="admin-grid-3">
              <label className="admin-field">
                <span>Filmstrip Tag ({editLang.toUpperCase()})</span>
                <input
                  type="text"
                  value={draftWork.tag?.[editLang] || ''}
                  onChange={(e) => updateLocalizedDraft('tag', e.target.value)}
                />
              </label>
              <label className="admin-field">
                <span>Filmstrip Meta ({editLang.toUpperCase()})</span>
                <input
                  type="text"
                  value={draftWork.meta?.[editLang] || ''}
                  onChange={(e) => updateLocalizedDraft('meta', e.target.value)}
                />
              </label>
              <label className="admin-field">
                <span>Deliverables (comma-separated)</span>
                <input
                  type="text"
                  value={deliverablesInput}
                  onChange={(e) => setDeliverablesInput(e.target.value)}
                  placeholder="Art Direction, WebGL, Photography"
                />
              </label>
            </div>

            <div className="admin-editor-actions">
              <button type="submit" className="admin-primary-btn" disabled={isBusy || mode === 'static'}>
                <Save size={15} />
                <span>{isBusy ? 'Saving...' : draftWork.id ? 'Save Changes' : 'Create Work'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 2: PAGES & LANDING COPY */}
      {activeTab === 'copy' && (
        <section className="admin-grid-2-uneven">
          <div className="admin-panel">
            <h2>Global Studio Contact</h2>
            <p className="admin-panel-desc">Updates Landing drawer, Header call orb, Footer, and Weddings link across the entire site.</p>
            <div className="admin-stack">
              <label className="admin-field">
                <span>Studio Email</span>
                <input
                  type="email"
                  value={globalDraft.email || ''}
                  onChange={(e) => setGlobalDraft((p) => ({ ...p, email: e.target.value }))}
                />
              </label>
              <label className="admin-field">
                <span>Phone Display</span>
                <input
                  type="text"
                  value={globalDraft.phone || ''}
                  onChange={(e) => setGlobalDraft((p) => ({ ...p, phone: e.target.value }))}
                />
              </label>
              <label className="admin-field">
                <span>Phone Link (tel:)</span>
                <input
                  type="text"
                  value={globalDraft.phoneHref || ''}
                  onChange={(e) => setGlobalDraft((p) => ({ ...p, phoneHref: e.target.value }))}
                />
              </label>
              <label className="admin-field">
                <span>Base Location</span>
                <input
                  type="text"
                  value={globalDraft.location || ''}
                  onChange={(e) => setGlobalDraft((p) => ({ ...p, location: e.target.value }))}
                />
              </label>
              <label className="admin-field">
                <span>Full Weddings Portfolio URL</span>
                <input
                  type="url"
                  value={globalDraft.weddingsPortfolioUrl || ''}
                  onChange={(e) => setGlobalDraft((p) => ({ ...p, weddingsPortfolioUrl: e.target.value }))}
                />
              </label>
            </div>
          </div>

          <div className="admin-panel">
            <div className="admin-editor-header">
              <h2>Page & Landing Copy Overrides</h2>
              <div className="admin-lang-bar">
                {LANG_TABS.map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`admin-lang-btn ${copyLang === code ? 'is-active' : ''}`}
                    onClick={() => setCopyLang(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="admin-section-checks" style={{ marginBottom: '1.25rem' }}>
              {['landing', 'portfolio', 'photography', 'marketing', 'development', 'weddings'].map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`admin-chip-toggle ${activeCopySection === key ? 'is-on' : ''}`}
                  onClick={() => setActiveCopySection(key)}
                >
                  {key}
                </button>
              ))}
            </div>

            {activeCopySection === 'landing' ? (
              <div className="admin-stack">
                <label className="admin-field">
                  <span>Brand Logo Wordmark</span>
                  <input
                    type="text"
                    value={currentSectionDraft.brandName || ''}
                    onChange={(e) => updateSectionField('landing', 'brandName', e.target.value, false)}
                    placeholder="EFECTO"
                  />
                </label>
                <label className="admin-field">
                  <span>Brand Subtitle ({copyLang.toUpperCase()})</span>
                  <input
                    type="text"
                    value={currentSectionDraft.brandSubtitle?.[copyLang] || ''}
                    onChange={(e) => updateSectionField('landing', 'brandSubtitle', e.target.value)}
                    placeholder="AGENCY"
                  />
                </label>
                <label className="admin-field">
                  <span>Main Menu Title ({copyLang.toUpperCase()})</span>
                  <input
                    type="text"
                    value={currentSectionDraft.menuTitle?.[copyLang] || ''}
                    onChange={(e) => updateSectionField('landing', 'menuTitle', e.target.value)}
                    placeholder="SEE BEYOND"
                  />
                </label>
                <label className="admin-field">
                  <span>Contact Drawer Title ({copyLang.toUpperCase()})</span>
                  <input
                    type="text"
                    value={currentSectionDraft.formTitle?.[copyLang] || ''}
                    onChange={(e) => updateSectionField('landing', 'formTitle', e.target.value)}
                    placeholder="We make it possible"
                  />
                </label>
                <label className="admin-field">
                  <span>Contact Drawer Subtitle ({copyLang.toUpperCase()})</span>
                  <input
                    type="text"
                    value={currentSectionDraft.formSubtitle?.[copyLang] || ''}
                    onChange={(e) => updateSectionField('landing', 'formSubtitle', e.target.value)}
                  />
                </label>
              </div>
            ) : (
              <div className="admin-stack">
                <p className="admin-panel-desc">Leave any field blank to keep the built-in {copyLang.toUpperCase()} copy.</p>
                <label className="admin-field">
                  <span>Hero Title Override ({copyLang.toUpperCase()})</span>
                  <input
                    type="text"
                    value={currentSectionDraft.heroTitle?.[copyLang] || ''}
                    onChange={(e) => updateSectionField(activeCopySection, 'heroTitle', e.target.value)}
                  />
                </label>
                <label className="admin-field">
                  <span>Hero Subtitle Override ({copyLang.toUpperCase()})</span>
                  <input
                    type="text"
                    value={currentSectionDraft.heroSubtitle?.[copyLang] || ''}
                    onChange={(e) => updateSectionField(activeCopySection, 'heroSubtitle', e.target.value)}
                  />
                </label>
                <label className="admin-field">
                  <span>Hero Intro Override ({copyLang.toUpperCase()})</span>
                  <textarea
                    rows="3"
                    value={currentSectionDraft.heroInfo?.[copyLang] || ''}
                    onChange={(e) => updateSectionField(activeCopySection, 'heroInfo', e.target.value)}
                  />
                </label>
              </div>
            )}

            <div className="admin-editor-actions">
              <button
                type="button"
                className="admin-primary-btn"
                onClick={handleSaveSettings}
                disabled={isBusy || mode === 'static'}
              >
                <Save size={15} />
                <span>{isBusy ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: PARTNERS */}
      {activeTab === 'partners' && (
        <section className="admin-panel">
          <div className="admin-editor-header">
            <div>
              <h2>Trusted By Partners</h2>
              <p className="admin-panel-desc">Rendered as Liquid Glass plaques on Our Archive (/portfolio).</p>
            </div>
            <button
              type="button"
              className="admin-primary-btn"
              onClick={handleSavePartners}
              disabled={isBusy || mode === 'static'}
            >
              <Save size={15} />
              <span>Save Partners</span>
            </button>
          </div>

          <div className="admin-add-row">
            <input
              type="text"
              placeholder="Add partner or client name..."
              value={newPartnerName}
              onChange={(e) => setNewPartnerName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddPartner();
                }
              }}
            />
            <button type="button" className="admin-secondary-btn" onClick={handleAddPartner}>
              <Plus size={15} />
              <span>Add</span>
            </button>
          </div>

          <div className="admin-partner-rows">
            {partnerDrafts.map((partner, idx) => (
              <div key={partner.id || idx} className="admin-partner-row">
                <input
                  type="text"
                  value={partner.name}
                  onChange={(e) =>
                    setPartnerDrafts((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p))
                    )
                  }
                  placeholder="Partner Name"
                />
                <input
                  type="url"
                  value={partner.url || ''}
                  onChange={(e) =>
                    setPartnerDrafts((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, url: e.target.value } : p))
                    )
                  }
                  placeholder="Optional URL (https://...)"
                />
                <div className="admin-partner-actions">
                  <button type="button" onClick={() => movePartner(idx, -1)} aria-label="Move up">
                    <ArrowUp size={14} />
                  </button>
                  <button type="button" onClick={() => movePartner(idx, 1)} aria-label="Move down">
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-danger"
                    onClick={() => setPartnerDrafts((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove partner"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: DATABASE & SYNC */}
      {activeTab === 'database' && (
        <section className="admin-grid-2-uneven">
          <div className="admin-panel">
            <h2>Backup, Import & Seeding</h2>
            <p className="admin-panel-desc">
              Edit locally in <code>data/cms-db.json</code>, export your snapshot, then import it straight into your Supabase database once deployed on Vercel.
            </p>
            <div className="admin-sync-actions">
              <button type="button" className="admin-secondary-btn" onClick={handleExportJson}>
                <Download size={15} />
                <span>Export JSON Snapshot</span>
              </button>

              <button
                type="button"
                className="admin-secondary-btn"
                onClick={() => importInputRef.current?.click()}
                disabled={isBusy || mode === 'static'}
              >
                <FolderOpen size={15} />
                <span>Import JSON Snapshot</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json"
                hidden
                onChange={(e) => handleImportFile(e.target.files?.[0])}
              />

              {(isEmptyRemote || mode === 'supabase') && (
                <button
                  type="button"
                  className="admin-primary-btn"
                  onClick={handleSeedRemote}
                  disabled={isBusy}
                >
                  <Database size={15} />
                  <span>Seed Supabase with Current Starter Data</span>
                </button>
              )}

              <button type="button" className="admin-secondary-btn" onClick={refresh}>
                <span>Reload From Database</span>
              </button>
            </div>
          </div>

          <div className="admin-panel">
            <h2>Vercel + Supabase Production Setup</h2>
            <ol className="admin-checklist">
              <li>Create a free project on <strong>supabase.com</strong> and open the <strong>SQL Editor</strong>.</li>
              <li>Paste and run <code>supabase/schema.sql</code> to create tables (<code>works</code>, <code>partners</code>, <code>section_settings</code>, <code>inquiries</code>), Row Level Security policies, and the public <code>efecto-media</code> storage bucket.</li>
              <li>Create your admin login under <strong>Authentication → Users → Add user</strong>.</li>
              <li>In Vercel Project Settings → Environment Variables, set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (plus optional <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> for logging inquiries from <code>api/contact.js</code>).</li>
              <li>Redeploy on Vercel, open <code>/admin</code>, sign in, and click <strong>Import JSON Snapshot</strong> or <strong>Seed Supabase</strong>.</li>
            </ol>
          </div>
        </section>
      )}
    </div>
  );
};

export default Admin;
