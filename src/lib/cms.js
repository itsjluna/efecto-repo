import { createClient } from '@supabase/supabase-js';
import { DEFAULT_CMS_DATA } from '../data/defaultCmsData';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
export const MEDIA_STORAGE_BUCKET =
  import.meta.env.VITE_MEDIA_STORAGE_BUCKET?.trim() || 'efecto-media';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const CMS_MODE = isSupabaseConfigured
  ? 'supabase'
  : import.meta.env.DEV
    ? 'local'
    : 'static';

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

/**
 * Safely extract a localized string or string[] from a JSONB { en, es, fr } field.
 */
export function pickLocalized(field, lang, fallback = '') {
  if (field == null) return fallback;
  if (typeof field === 'string' || Array.isArray(field)) return field;
  const candidate = field[lang];
  if (Array.isArray(candidate) && candidate.length > 0) return candidate;
  if (typeof candidate === 'string' && candidate.trim() !== '') return candidate;
  const en = field.en;
  if (Array.isArray(en) && en.length > 0) return en;
  if (typeof en === 'string' && en.trim() !== '') return en;
  return fallback;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

function normalizeSettingsRows(rows) {
  const map = { ...DEFAULT_CMS_DATA.section_settings };
  for (const row of rows || []) {
    if (row?.key) {
      map[row.key] = { ...(map[row.key] || {}), ...(row.data || {}) };
    }
  }
  return map;
}

export const cmsClient = {
  mode: CMS_MODE,

  async fetchState() {
    if (CMS_MODE === 'supabase' && supabase) {
      const [worksRes, partnersRes, settingsRes] = await Promise.all([
        supabase.from('efecto_works').select('*').order('sort_order', { ascending: true }),
        supabase.from('efecto_partners').select('*').order('sort_order', { ascending: true }),
        supabase.from('efecto_section_settings').select('*'),
      ]);

      if (worksRes.error) throw worksRes.error;
      if (partnersRes.error) throw partnersRes.error;
      if (settingsRes.error) throw settingsRes.error;

      const hasWorks = (worksRes.data || []).length > 0;
      const hasPartners = (partnersRes.data || []).length > 0;

      return {
        mode: 'supabase',
        isEmptyRemote: !hasWorks && !hasPartners,
        works: hasWorks ? worksRes.data : DEFAULT_CMS_DATA.works,
        partners: hasPartners ? partnersRes.data : DEFAULT_CMS_DATA.partners,
        section_settings: normalizeSettingsRows(settingsRes.data),
      };
    }

    if (CMS_MODE === 'local') {
      const res = await fetch('/__local-cms/state');
      if (!res.ok) throw new Error('Failed to load local CMS state');
      const data = await res.json();
      return {
        mode: 'local',
        isEmptyRemote: false,
        works: data.works || DEFAULT_CMS_DATA.works,
        partners: data.partners || DEFAULT_CMS_DATA.partners,
        section_settings: {
          ...DEFAULT_CMS_DATA.section_settings,
          ...(data.section_settings || {}),
        },
      };
    }

    return {
      mode: 'static',
      isEmptyRemote: false,
      ...structuredClone(DEFAULT_CMS_DATA),
    };
  },

  async createWork(payload) {
    if (CMS_MODE === 'supabase' && supabase) {
      const row = { ...payload };
      if (row.id && !/^[0-9a-f-]{36}$/i.test(String(row.id))) {
        delete row.id;
      }
      const { data, error } = await supabase
        .from('efecto_works')
        .insert(row)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    if (CMS_MODE === 'local') {
      const res = await fetch('/__local-cms/works', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to create work locally');
      const json = await res.json();
      return json.work;
    }

    throw new Error('Configure Supabase environment variables to edit in production.');
  },

  async updateWork(id, payload) {
    if (CMS_MODE === 'supabase' && supabase) {
      const row = { ...payload };
      delete row.id;
      delete row.created_at;
      const { data, error } = await supabase
        .from('efecto_works')
        .update(row)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    if (CMS_MODE === 'local') {
      const res = await fetch(`/__local-cms/works/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to update work locally');
      const json = await res.json();
      return json.work;
    }

    throw new Error('Configure Supabase environment variables to edit in production.');
  },

  async deleteWork(id) {
    if (CMS_MODE === 'supabase' && supabase) {
      const { error } = await supabase.from('efecto_works').delete().eq('id', id);
      if (error) throw error;
      return true;
    }

    if (CMS_MODE === 'local') {
      const res = await fetch(`/__local-cms/works/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete work locally');
      return true;
    }

    throw new Error('Configure Supabase environment variables to edit in production.');
  },

  async savePartners(partners) {
    const cleaned = partners
      .map((p, idx) => ({
        id: p.id,
        name: String(p.name || '').trim(),
        url: p.url || '',
        sort_order: idx + 1,
        published: p.published !== false,
      }))
      .filter((p) => p.name);

    if (CMS_MODE === 'supabase' && supabase) {
      const { error: delError } = await supabase
        .from('efecto_partners')
        .delete()
        .neq('name', '__never_matches__');
      if (delError) throw delError;

      if (cleaned.length > 0) {
        const rows = cleaned.map(({ name, url, sort_order, published }) => ({
          name,
          url,
          sort_order,
          published,
        }));
        const { data, error } = await supabase.from('efecto_partners').insert(rows).select();
        if (error) throw error;
        return data;
      }
      return [];
    }

    if (CMS_MODE === 'local') {
      const res = await fetch('/__local-cms/partners', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partners: cleaned }),
      });
      if (!res.ok) throw new Error('Failed to save partners locally');
      const json = await res.json();
      return json.partners;
    }

    throw new Error('Configure Supabase environment variables to edit in production.');
  },

  async saveSectionSettings(key, data) {
    if (CMS_MODE === 'supabase' && supabase) {
      const { error } = await supabase
        .from('efecto_section_settings')
        .upsert({ key, data }, { onConflict: 'key' });
      if (error) throw error;
      return data;
    }

    if (CMS_MODE === 'local') {
      const res = await fetch(`/__local-cms/settings/${encodeURIComponent(key)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data }),
      });
      if (!res.ok) throw new Error('Failed to save settings locally');
      const json = await res.json();
      return json.data;
    }

    throw new Error('Configure Supabase environment variables to edit in production.');
  },

  async uploadImage(file) {
    if (CMS_MODE === 'supabase' && supabase) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const slug = file.name
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40) || 'media';
      const storagePath = `works/${Date.now()}-${slug}.${ext}`;

      const { error } = await supabase.storage
        .from(MEDIA_STORAGE_BUCKET)
        .upload(storagePath, file, { cacheControl: '31536000', upsert: false });
      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from(MEDIA_STORAGE_BUCKET)
        .getPublicUrl(storagePath);
      return urlData.publicUrl;
    }

    if (CMS_MODE === 'local') {
      const dataUrl = await fileToDataUrl(file);
      const res = await fetch('/__local-cms/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Local image upload failed');
      }
      const json = await res.json();
      return json.url;
    }

    throw new Error('Configure Supabase Storage to upload images in production.');
  },

  async importSnapshot(snapshot) {
    if (CMS_MODE === 'supabase' && supabase) {
      const works = (snapshot.works || []).map((w, idx) => ({
        sections: w.sections || ['archive'],
        category: w.category || 'photography',
        title: w.title || { en: '', es: '', fr: '' },
        summary: w.summary || { en: '', es: '', fr: '' },
        narrative: w.narrative || { en: '', es: '', fr: '' },
        tag: w.tag || { en: '', es: '', fr: '' },
        meta: w.meta || { en: '', es: '', fr: '' },
        deliverables: w.deliverables || { en: [], es: [], fr: [] },
        year: String(w.year || '2026'),
        region: w.region || 'US · Canada · Mexico',
        image_url: w.image_url || '/gallery1.jpg',
        bento_size: w.bento_size || 'medium',
        sort_order: typeof w.sort_order === 'number' ? w.sort_order : idx + 1,
        published: w.published !== false,
      }));

      if (works.length > 0) {
        const { error: wErr } = await supabase.from('efecto_works').insert(works);
        if (wErr) throw wErr;
      }

      if (Array.isArray(snapshot.partners) && snapshot.partners.length > 0) {
        await this.savePartners(snapshot.partners);
      }

      if (snapshot.section_settings && typeof snapshot.section_settings === 'object') {
        const rows = Object.entries(snapshot.section_settings).map(([key, data]) => ({
          key,
          data,
        }));
        if (rows.length > 0) {
          const { error: sErr } = await supabase
            .from('efecto_section_settings')
            .upsert(rows, { onConflict: 'key' });
          if (sErr) throw sErr;
        }
      }

      return this.fetchState();
    }

    if (CMS_MODE === 'local') {
      const res = await fetch('/__local-cms/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      });
      if (!res.ok) throw new Error('Failed to import snapshot locally');
      return this.fetchState();
    }

    throw new Error('Configure Supabase to import snapshots in production.');
  },

  async fetchInquiries() {
    if (CMS_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_inquiries')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    }

    if (CMS_MODE === 'local') {
      const res = await fetch('/__local-cms/inquiries');
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json.inquiries) ? json.inquiries : [];
    }

    return [];
  },

  async updateInquiryStatus(id, status) {
    if (CMS_MODE === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('efecto_inquiries')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    if (CMS_MODE === 'local') {
      const res = await fetch(`/__local-cms/inquiries/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update inquiry locally');
      const json = await res.json();
      return json.inquiry;
    }

    throw new Error('Configure Supabase to manage inquiries in production.');
  },

  async deleteInquiry(id) {
    if (CMS_MODE === 'supabase' && supabase) {
      const { error } = await supabase.from('efecto_inquiries').delete().eq('id', id);
      if (error) throw error;
      return true;
    }

    if (CMS_MODE === 'local') {
      const res = await fetch(`/__local-cms/inquiries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete inquiry locally');
      return true;
    }

    throw new Error('Configure Supabase to manage inquiries in production.');
  },
};
