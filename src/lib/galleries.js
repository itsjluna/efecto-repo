import { CMS_MODE, isSupabaseConfigured, supabase } from './cms';
import { EDITORIAL_GALLERIES, EDITORIAL_HERO_PLATES } from '../data/editorialPhotos';

export const GALLERY_STORAGE_BUCKET =
  import.meta.env.VITE_GALLERY_STORAGE_BUCKET?.trim() || 'efecto-galleries';

export const GALLERY_MODE = CMS_MODE;

export const GALLERY_CATEGORIES = [
  { key: 'weddings', label: 'Weddings' },
  { key: 'family', label: 'Family' },
  { key: 'events', label: 'Events' },
  { key: 'celebrations', label: 'Celebrations' },
  { key: 'editorial', label: 'Editorial' },
  { key: 'portraits', label: 'Portraits' },
  { key: 'commercial', label: 'Commercial' },
];

export const PHOTO_ASPECTS = [
  { key: 'lead', label: 'Lead Wide (Full Row)' },
  { key: 'landscape', label: 'Landscape (Half Row)' },
  { key: 'portrait', label: 'Portrait (Tall 2-Row)' },
  { key: 'third', label: 'Third (3-Up Row)' },
  { key: 'wide', label: 'Panoramic (Uncropped)' },
];

export function slugifyGallery(input) {
  return (
    String(input || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64) || `album-${Date.now()}`
  );
}

export function generateInviteToken() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`;
}

export function buildInviteUrl(inviteToken) {
  const token = String(inviteToken || '').trim();
  if (!token) return '';
  const configuredOrigin = import.meta.env.VITE_SITE_URL?.trim().replace(/\/+$/, '');
  const origin =
    configuredOrigin || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${origin}/photography/gallery?invite=${encodeURIComponent(token)}`;
}

/**
 * Accepts either a raw invite token OR a full invitation URL containing `?invite=...`.
 */
export function extractInviteToken(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('?')) {
      const parsed = new URL(
        trimmed.startsWith('http') ? trimmed : `https://efecto.local/${trimmed.replace(/^\/+/, '')}`
      );
      const fromParam = parsed.searchParams.get('invite');
      if (fromParam) return fromParam.trim();
    }
  } catch {
    // Fall back to treating input as a direct token
  }
  return trimmed;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

function sortPhotos(photos = []) {
  return [...photos]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((p, idx) => ({
      id: p.id,
      gallery_id: p.gallery_id,
      storage_path: p.storage_path || '',
      src: p.image_url || p.src || '',
      image_url: p.image_url || p.src || '',
      aspect: p.aspect || 'landscape',
      caption: p.caption || { en: '', es: '', fr: '' },
      is_hero_plate: Boolean(p.is_hero_plate),
      sort_order: typeof p.sort_order === 'number' ? p.sort_order : idx + 1,
    }));
}

export function normalizeGallery(gal) {
  if (!gal) return null;
  const photos = sortPhotos(gal.efecto_gallery_photos || gal.gallery_photos || gal.photos || []);
  const coverUrl = gal.cover_url || gal.cover || photos[0]?.src || '';
  return {
    id: gal.id,
    slug: gal.slug || gal.id,
    category: gal.category || 'weddings',
    title:
      typeof gal.title === 'object' && gal.title !== null
        ? { en: '', es: '', fr: '', ...gal.title }
        : { en: String(gal.title || ''), es: String(gal.title || ''), fr: String(gal.title || '') },
    subtitle:
      typeof gal.subtitle === 'object' && gal.subtitle !== null
        ? { en: '', es: '', fr: '', ...gal.subtitle }
        : {
            en: String(gal.subtitle || ''),
            es: String(gal.subtitle || ''),
            fr: String(gal.subtitle || ''),
          },
    event_date: gal.event_date || '',
    location: gal.location || '',
    cover: coverUrl,
    cover_url: coverUrl,
    visibility: gal.visibility === 'private' ? 'private' : 'public',
    invite_token: gal.invite_token || '',
    invite_passcode: gal.invite_passcode || '',
    invite_expires_at: gal.invite_expires_at || '',
    allow_downloads: gal.allow_downloads !== false,
    featured_on_home: gal.featured_on_home !== false,
    sort_order: typeof gal.sort_order === 'number' ? gal.sort_order : 0,
    published: gal.published !== false,
    created_at: gal.created_at || null,
    updated_at: gal.updated_at || null,
    photos,
  };
}

export function getDefaultSeedGalleries() {
  const heroSrcSet = new Set(EDITORIAL_HERO_PLATES.map((p) => p.src));
  return EDITORIAL_GALLERIES.map((gal, galIdx) => ({
    id: gal.id,
    slug: gal.id,
    category: gal.id === 'birthdays' ? 'celebrations' : gal.id,
    title: { ...gal.title },
    subtitle: { ...gal.subtitle },
    event_date: '',
    location: '',
    cover: gal.cover,
    cover_url: gal.cover,
    visibility: 'public',
    invite_token: `starter-${gal.id}-invite`,
    invite_passcode: '',
    invite_expires_at: '',
    allow_downloads: true,
    featured_on_home: true,
    sort_order: galIdx + 1,
    published: true,
    photos: gal.photos.map((p, photoIdx) => ({
      id: p.id,
      gallery_id: gal.id,
      storage_path: '',
      src: p.src,
      image_url: p.src,
      aspect: p.aspect || 'landscape',
      caption: { en: '', es: '', fr: '' },
      is_hero_plate: heroSrcSet.has(p.src),
      sort_order: photoIdx + 1,
    })),
  }));
}

export function deriveHeroPlatesFromGalleries(galleries) {
  const heroPlates = [];
  for (const gal of galleries || []) {
    if (gal.visibility === 'private' || gal.published === false) continue;
    for (const photo of gal.photos || []) {
      if (photo.is_hero_plate && photo.src) {
        heroPlates.push({
          id: photo.id,
          galleryId: gal.slug || gal.id,
          src: photo.src,
        });
      }
    }
  }
  if (heroPlates.length > 0) return heroPlates;

  const fallbackFromCovers = (galleries || [])
    .filter((g) => g.visibility !== 'private' && g.published !== false && g.cover)
    .slice(0, 5)
    .map((g, idx) => ({
      id: `cover-hero-${idx + 1}`,
      galleryId: g.slug || g.id,
      src: g.cover,
    }));

  return fallbackFromCovers.length > 0 ? fallbackFromCovers : EDITORIAL_HERO_PLATES;
}

export const galleryClient = {
  mode: GALLERY_MODE,

  async fetchPublicGalleries() {
    if (GALLERY_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_photo_galleries')
        .select('*, efecto_gallery_photos(*)')
        .eq('published', true)
        .eq('visibility', 'public')
        .order('sort_order', { ascending: true });

      if (error) throw error;
      const rows = (data || []).map(normalizeGallery);
      if (rows.length === 0) {
        const seed = getDefaultSeedGalleries();
        return {
          mode: 'supabase',
          isEmptyRemote: true,
          galleries: seed,
          heroPlates: EDITORIAL_HERO_PLATES,
        };
      }
      return {
        mode: 'supabase',
        isEmptyRemote: false,
        galleries: rows,
        heroPlates: deriveHeroPlatesFromGalleries(rows),
      };
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch('/__local-cms/galleries/public');
      if (!res.ok) throw new Error('Failed to load local public galleries');
      const json = await res.json();
      const rows = (json.galleries || []).map(normalizeGallery);
      return {
        mode: 'local',
        isEmptyRemote: false,
        galleries: rows,
        heroPlates: deriveHeroPlatesFromGalleries(rows),
      };
    }

    const seed = getDefaultSeedGalleries();
    return {
      mode: 'static',
      isEmptyRemote: false,
      galleries: seed,
      heroPlates: EDITORIAL_HERO_PLATES,
    };
  },

  async fetchAdminGalleries() {
    if (GALLERY_MODE === 'supabase' && supabase) {
      const [galRes, selRes] = await Promise.all([
        supabase
          .from('efecto_photo_galleries')
          .select('*, efecto_gallery_photos(*)')
          .order('sort_order', { ascending: true }),
        supabase
          .from('efecto_gallery_selections')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

      if (galRes.error) throw galRes.error;
      if (selRes.error) throw selRes.error;

      const rows = (galRes.data || []).map(normalizeGallery);
      return {
        mode: 'supabase',
        isEmptyRemote: rows.length === 0,
        galleries: rows,
        selections: selRes.data || [],
      };
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch('/__local-cms/galleries/admin');
      if (!res.ok) throw new Error('Failed to load local admin galleries');
      const json = await res.json();
      return {
        mode: 'local',
        isEmptyRemote: false,
        galleries: (json.galleries || []).map(normalizeGallery),
        selections: Array.isArray(json.selections) ? json.selections : [],
      };
    }

    return {
      mode: 'static',
      isEmptyRemote: false,
      galleries: getDefaultSeedGalleries(),
      selections: [],
    };
  },

  async unlockInvitedGallery(rawToken, passcode = '') {
    const token = extractInviteToken(rawToken);
    if (!token) return { status: 'not_found' };

    if (GALLERY_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase.rpc('efecto_get_gallery_by_invite', {
        p_token: token,
        p_passcode: passcode || null,
      });
      if (error) throw error;
      if (data?.status === 'ok' && data.gallery) {
        return {
          status: 'ok',
          gallery: normalizeGallery(data.gallery),
        };
      }
      return data || { status: 'not_found' };
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch('/__local-cms/galleries/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, passcode }),
      });
      const json = await res.json().catch(() => ({ status: 'not_found' }));
      if (json.status === 'ok' && json.gallery) {
        return {
          status: 'ok',
          gallery: normalizeGallery(json.gallery),
        };
      }
      return json;
    }

    const match = getDefaultSeedGalleries().find((g) => g.invite_token === token);
    if (!match) return { status: 'not_found' };
    return { status: 'ok', gallery: normalizeGallery(match) };
  },

  async createGallery(payload) {
    const cleanPayload = {
      slug: slugifyGallery(payload.slug || payload.title?.en || 'album'),
      category: payload.category || 'weddings',
      title: payload.title || { en: 'Untitled Album', es: 'Álbum Sin Título', fr: 'Album Sans Titre' },
      subtitle: payload.subtitle || { en: '', es: '', fr: '' },
      event_date: payload.event_date || null,
      location: payload.location || '',
      cover_url: payload.cover_url || '',
      visibility: payload.visibility === 'private' ? 'private' : 'public',
      invite_token: payload.invite_token || generateInviteToken(),
      invite_passcode: String(payload.invite_passcode || '').trim(),
      invite_expires_at: payload.invite_expires_at || null,
      allow_downloads: payload.allow_downloads !== false,
      featured_on_home: payload.featured_on_home !== false,
      sort_order: Number(payload.sort_order) || 0,
      published: payload.published !== false,
    };

    if (GALLERY_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_photo_galleries')
        .insert(cleanPayload)
        .select('*, efecto_gallery_photos(*)')
        .single();
      if (error) throw error;
      return normalizeGallery(data);
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch('/__local-cms/galleries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanPayload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to create gallery locally');
      }
      const json = await res.json();
      return normalizeGallery(json.gallery);
    }

    throw new Error('Configure Supabase environment variables to edit galleries in production.');
  },

  async updateGallery(id, payload) {
    const patch = {
      slug: slugifyGallery(payload.slug || payload.title?.en || 'album'),
      category: payload.category || 'weddings',
      title: payload.title || { en: '', es: '', fr: '' },
      subtitle: payload.subtitle || { en: '', es: '', fr: '' },
      event_date: payload.event_date || null,
      location: payload.location || '',
      cover_url: payload.cover_url || '',
      visibility: payload.visibility === 'private' ? 'private' : 'public',
      invite_passcode: String(payload.invite_passcode || '').trim(),
      invite_expires_at: payload.invite_expires_at || null,
      allow_downloads: payload.allow_downloads !== false,
      featured_on_home: payload.featured_on_home !== false,
      sort_order: Number(payload.sort_order) || 0,
      published: payload.published !== false,
    };

    if (GALLERY_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_photo_galleries')
        .update(patch)
        .eq('id', id)
        .select('*, efecto_gallery_photos(*)')
        .single();
      if (error) throw error;
      return normalizeGallery(data);
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(`/__local-cms/galleries/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update gallery locally');
      }
      const json = await res.json();
      return normalizeGallery(json.gallery);
    }

    throw new Error('Configure Supabase environment variables to edit galleries in production.');
  },

  async deleteGallery(id) {
    if (GALLERY_MODE === 'supabase' && supabase) {
      const { error } = await supabase.from('efecto_photo_galleries').delete().eq('id', id);
      if (error) throw error;
      return true;
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(`/__local-cms/galleries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete gallery locally');
      return true;
    }

    throw new Error('Configure Supabase environment variables to delete galleries in production.');
  },

  async regenerateInviteToken(id) {
    const nextToken = generateInviteToken();

    if (GALLERY_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_photo_galleries')
        .update({ invite_token: nextToken })
        .eq('id', id)
        .select('*, efecto_gallery_photos(*)')
        .single();
      if (error) throw error;
      return normalizeGallery(data);
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(`/__local-cms/galleries/${encodeURIComponent(id)}/rotate-invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_token: nextToken }),
      });
      if (!res.ok) throw new Error('Failed to rotate invite link locally');
      const json = await res.json();
      return normalizeGallery(json.gallery);
    }

    throw new Error('Configure Supabase to rotate invite links in production.');
  },

  async uploadGalleryPhotos(galleryId, files, startSortOrder = 1) {
    const fileList = Array.from(files || []).filter(Boolean);
    if (!fileList.length) return [];

    if (GALLERY_MODE === 'supabase' && supabase) {
      const created = [];
      let order = startSortOrder;

      for (const file of fileList) {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        const slug =
          file.name
            .replace(/\.[^.]+$/, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 40) || 'photo';
        const storagePath = `albums/${galleryId}/${Date.now()}-${order}-${slug}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from(GALLERY_STORAGE_BUCKET)
          .upload(storagePath, file, { cacheControl: '31536000', upsert: false });
        if (uploadErr) throw uploadErr;

        const { data: urlData } = supabase.storage
          .from(GALLERY_STORAGE_BUCKET)
          .getPublicUrl(storagePath);

        const { data: row, error: insertErr } = await supabase
          .from('efecto_gallery_photos')
          .insert({
            gallery_id: galleryId,
            storage_path: storagePath,
            image_url: urlData.publicUrl,
            aspect: 'landscape',
            caption: { en: '', es: '', fr: '' },
            is_hero_plate: false,
            sort_order: order,
          })
          .select()
          .single();
        if (insertErr) throw insertErr;
        created.push(row);
        order += 1;
      }

      return sortPhotos(created);
    }

    if (GALLERY_MODE === 'local') {
      const created = [];
      let order = startSortOrder;

      for (const file of fileList) {
        const dataUrl = await fileToDataUrl(file);
        const upRes = await fetch('/__local-cms/galleries/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ galleryId, filename: file.name, dataUrl }),
        });
        if (!upRes.ok) {
          const err = await upRes.json().catch(() => ({}));
          throw new Error(err.error || 'Local gallery photo upload failed');
        }
        const upJson = await upRes.json();

        const addRes = await fetch(`/__local-cms/galleries/${encodeURIComponent(galleryId)}/photos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storage_path: upJson.storage_path || '',
            image_url: upJson.url,
            aspect: 'landscape',
            caption: { en: '', es: '', fr: '' },
            is_hero_plate: false,
            sort_order: order,
          }),
        });
        if (!addRes.ok) throw new Error('Failed to attach uploaded photo locally');
        const addJson = await addRes.json();
        created.push(addJson.photo);
        order += 1;
      }

      return sortPhotos(created);
    }

    throw new Error('Configure Supabase Storage to upload gallery photos in production.');
  },

  async addGalleryPhotoByUrl(galleryId, payload) {
    const rowPayload = {
      gallery_id: galleryId,
      storage_path: payload.storage_path || '',
      image_url: String(payload.image_url || '').trim(),
      aspect: payload.aspect || 'landscape',
      caption: payload.caption || { en: '', es: '', fr: '' },
      is_hero_plate: Boolean(payload.is_hero_plate),
      sort_order: Number(payload.sort_order) || 1,
    };

    if (GALLERY_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_gallery_photos')
        .insert(rowPayload)
        .select()
        .single();
      if (error) throw error;
      return sortPhotos([data])[0];
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(`/__local-cms/galleries/${encodeURIComponent(galleryId)}/photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rowPayload),
      });
      if (!res.ok) throw new Error('Failed to add photo locally');
      const json = await res.json();
      return sortPhotos([json.photo])[0];
    }

    throw new Error('Configure Supabase to add gallery photos in production.');
  },

  async updateGalleryPhoto(photoId, patch) {
    if (GALLERY_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_gallery_photos')
        .update(patch)
        .eq('id', photoId)
        .select()
        .single();
      if (error) throw error;
      return sortPhotos([data])[0];
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(`/__local-cms/gallery-photos/${encodeURIComponent(photoId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Failed to update photo locally');
      const json = await res.json();
      return sortPhotos([json.photo])[0];
    }

    throw new Error('Configure Supabase to update gallery photos in production.');
  },

  async deleteGalleryPhoto(photoId, storagePath = '') {
    if (GALLERY_MODE === 'supabase' && supabase) {
      if (storagePath) {
        await supabase.storage.from(GALLERY_STORAGE_BUCKET).remove([storagePath]).catch(() => {});
      }
      const { error } = await supabase.from('efecto_gallery_photos').delete().eq('id', photoId);
      if (error) throw error;
      return true;
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(`/__local-cms/gallery-photos/${encodeURIComponent(photoId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete photo locally');
      return true;
    }

    throw new Error('Configure Supabase to delete gallery photos in production.');
  },

  async reorderGalleryPhotos(galleryId, orderedPhotoIds) {
    if (GALLERY_MODE === 'supabase' && supabase) {
      await Promise.all(
        orderedPhotoIds.map((pid, idx) =>
          supabase
            .from('efecto_gallery_photos')
            .update({ sort_order: idx + 1 })
            .eq('id', pid)
        )
      );
      return true;
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(
        `/__local-cms/galleries/${encodeURIComponent(galleryId)}/reorder-photos`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photo_ids: orderedPhotoIds }),
        }
      );
      if (!res.ok) throw new Error('Failed to reorder photos locally');
      return true;
    }

    throw new Error('Configure Supabase to reorder photos in production.');
  },

  async submitGallerySelection(payload) {
    const clean = {
      gallery_id:
        payload.gallery_id && /^[0-9a-f-]{36}$/i.test(String(payload.gallery_id))
          ? payload.gallery_id
          : null,
      gallery_slug: String(payload.gallery_slug || ''),
      client_name: String(payload.client_name || '').trim(),
      client_contact: String(payload.client_contact || '').trim(),
      photo_ids: Array.isArray(payload.photo_ids) ? payload.photo_ids : [],
      notes: payload.notes && typeof payload.notes === 'object' ? payload.notes : {},
      status: 'new',
    };

    if (GALLERY_MODE === 'supabase' && supabase) {
      const { error } = await supabase.from('efecto_gallery_selections').insert(clean);
      if (error) throw error;
      return true;
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch('/__local-cms/gallery-selections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clean),
      });
      if (!res.ok) throw new Error('Failed to record selection locally');
      return true;
    }

    return true;
  },

  async updateSelectionStatus(id, status) {
    if (GALLERY_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_gallery_selections')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(`/__local-cms/gallery-selections/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update selection locally');
      const json = await res.json();
      return json.selection;
    }

    throw new Error('Configure Supabase to update selections in production.');
  },

  async deleteGallerySelection(id) {
    if (GALLERY_MODE === 'supabase' && supabase) {
      const { error } = await supabase.from('efecto_gallery_selections').delete().eq('id', id);
      if (error) throw error;
      return true;
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch(`/__local-cms/gallery-selections/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete selection locally');
      return true;
    }

    throw new Error('Configure Supabase to delete selections in production.');
  },

  async importGalleriesSnapshot(snapshot) {
    const incoming = Array.isArray(snapshot?.galleries)
      ? snapshot.galleries
      : getDefaultSeedGalleries();

    if (GALLERY_MODE === 'supabase' && supabase) {
      for (let i = 0; i < incoming.length; i += 1) {
        const g = incoming[i];
        const slug = slugifyGallery(g.slug || g.id || g.title?.en || `album-${i + 1}`);
        const { data: galRow, error: galErr } = await supabase
          .from('efecto_photo_galleries')
          .upsert(
            {
              slug,
              category: g.category || 'weddings',
              title: g.title || { en: slug, es: slug, fr: slug },
              subtitle: g.subtitle || { en: '', es: '', fr: '' },
              event_date: g.event_date || null,
              location: g.location || '',
              cover_url: g.cover_url || g.cover || '',
              visibility: g.visibility === 'private' ? 'private' : 'public',
              invite_token: g.invite_token || generateInviteToken(),
              invite_passcode: String(g.invite_passcode || ''),
              invite_expires_at: g.invite_expires_at || null,
              allow_downloads: g.allow_downloads !== false,
              featured_on_home: g.featured_on_home !== false,
              sort_order: typeof g.sort_order === 'number' ? g.sort_order : i + 1,
              published: g.published !== false,
            },
            { onConflict: 'slug' }
          )
          .select()
          .single();

        if (galErr) throw galErr;

        const photos = Array.isArray(g.photos) ? g.photos : [];
        if (photos.length > 0) {
          await supabase.from('efecto_gallery_photos').delete().eq('gallery_id', galRow.id);
          const photoRows = photos.map((p, pIdx) => ({
            gallery_id: galRow.id,
            storage_path: p.storage_path || '',
            image_url: p.image_url || p.src || '',
            aspect: p.aspect || 'landscape',
            caption: p.caption || { en: '', es: '', fr: '' },
            is_hero_plate: Boolean(p.is_hero_plate),
            sort_order: typeof p.sort_order === 'number' ? p.sort_order : pIdx + 1,
          }));
          const { error: photoErr } = await supabase.from('efecto_gallery_photos').insert(photoRows);
          if (photoErr) throw photoErr;
        }
      }
      return this.fetchAdminGalleries();
    }

    if (GALLERY_MODE === 'local') {
      const res = await fetch('/__local-cms/galleries/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ galleries: incoming }),
      });
      if (!res.ok) throw new Error('Failed to import galleries locally');
      return this.fetchAdminGalleries();
    }

    throw new Error('Configure Supabase to seed galleries in production.');
  },

  async seedDefaultGalleries() {
    return this.importGalleriesSnapshot({ galleries: getDefaultSeedGalleries() });
  },
};

export { isSupabaseConfigured };
