import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { DEFAULT_CMS_DATA } from './src/data/defaultCmsData.js';
import { EDITORIAL_GALLERIES, EDITORIAL_HERO_PLATES } from './src/data/editorialPhotos.js';

const MAX_BODY_BYTES = 20 * 1024 * 1024; // 20 MB for local image uploads

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function buildStarterGalleriesDb() {
  const heroSet = new Set(EDITORIAL_HERO_PLATES.map((p) => p.src));
  const now = new Date().toISOString();
  const galleries = EDITORIAL_GALLERIES.map((gal, idx) => ({
    id: gal.id,
    slug: gal.id,
    category: gal.id === 'birthdays' ? 'celebrations' : gal.id,
    title: { ...gal.title },
    subtitle: { ...gal.subtitle },
    event_date: '',
    location: '',
    cover_url: gal.cover,
    visibility: 'public',
    invite_token: crypto.randomBytes(16).toString('hex'),
    invite_passcode: '',
    invite_expires_at: null,
    allow_downloads: true,
    featured_on_home: true,
    sort_order: idx + 1,
    published: true,
    created_at: now,
    updated_at: now,
    photos: gal.photos.map((p, pIdx) => ({
      id: p.id,
      gallery_id: gal.id,
      storage_path: '',
      image_url: p.src,
      aspect: p.aspect || 'landscape',
      caption: { en: '', es: '', fr: '' },
      is_hero_plate: heroSet.has(p.src),
      sort_order: pIdx + 1,
      created_at: now,
    })),
  }));
  return { galleries, selections: [] };
}

function ensureCmsDb(dbPath) {
  if (!fs.existsSync(dbPath)) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const seed = { ...structuredClone(DEFAULT_CMS_DATA), inquiries: [] };
    fs.writeFileSync(dbPath, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
  return {
    works: Array.isArray(parsed.works) ? parsed.works : structuredClone(DEFAULT_CMS_DATA.works),
    partners: Array.isArray(parsed.partners)
      ? parsed.partners
      : structuredClone(DEFAULT_CMS_DATA.partners),
    section_settings:
      parsed.section_settings || structuredClone(DEFAULT_CMS_DATA.section_settings),
    inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
  };
}

function ensureGalleriesDb(galDbPath) {
  if (!fs.existsSync(galDbPath)) {
    fs.mkdirSync(path.dirname(galDbPath), { recursive: true });
    const seed = buildStarterGalleriesDb();
    fs.writeFileSync(galDbPath, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const parsed = JSON.parse(fs.readFileSync(galDbPath, 'utf-8'));
  return {
    galleries: Array.isArray(parsed.galleries) ? parsed.galleries : buildStarterGalleriesDb().galleries,
    selections: Array.isArray(parsed.selections) ? parsed.selections : [],
  };
}

function writeJsonFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function saveBase64Image(targetDir, publicPrefix, filename, dataUrl) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl || '');
  if (!match) {
    return { error: 'Invalid image payload', status: 400 };
  }
  const mime = match[1].toLowerCase();
  const extMap = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
  };
  const ext = extMap[mime];
  if (!ext) {
    return { error: 'Unsupported image type', status: 400 };
  }

  const baseSlug =
    path
      .basename(filename || 'upload.jpg', path.extname(filename || 'upload.jpg'))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'asset';

  const outName = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}-${baseSlug}.${ext}`;
  fs.mkdirSync(targetDir, { recursive: true });
  const buffer = Buffer.from(match[2], 'base64');
  fs.writeFileSync(path.join(targetDir, outName), buffer);

  return {
    url: `${publicPrefix}/${outName}`,
    storage_path: outName,
  };
}

function stripPasscode(gal) {
  const safe = { ...gal };
  delete safe.invite_passcode;
  return safe;
}

export function localCmsPlugin(rootDir) {
  // Separated local JSON databases & upload directories mirroring Supabase Domains A & B
  const cmsDbPath = path.join(rootDir, 'data', 'cms-db.json');
  const galleriesDbPath = path.join(rootDir, 'data', 'galleries-db.json');
  const siteUploadsDir = path.join(rootDir, 'public', 'uploads');
  const galleryUploadsDir = path.join(rootDir, 'public', 'uploads', 'galleries');

  return {
    name: 'efecto-local-cms',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        if (!url.startsWith('/__local-cms/')) {
          return next();
        }

        const cleanPath = url.split('?')[0];

        try {
          // ====================================================================
          // DOMAIN B: PHOTOGRAPHY GALLERIES & PRIVATE INVITES (data/galleries-db.json)
          // ====================================================================

          // GET /__local-cms/galleries/public — strictly public + published only
          if (req.method === 'GET' && cleanPath === '/__local-cms/galleries/public') {
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const publicGalleries = gdb.galleries
              .filter((g) => g.published !== false && g.visibility !== 'private')
              .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
              .map(stripPasscode);
            return sendJson(res, 200, { mode: 'local', galleries: publicGalleries });
          }

          // GET /__local-cms/galleries/admin — full admin view (public + private + selections)
          if (req.method === 'GET' && cleanPath === '/__local-cms/galleries/admin') {
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const sorted = [...gdb.galleries].sort(
              (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
            );
            return sendJson(res, 200, {
              mode: 'local',
              galleries: sorted,
              selections: gdb.selections || [],
            });
          }

          // POST /__local-cms/galleries/invite — mirrors Supabase get_gallery_by_invite RPC
          if (req.method === 'POST' && cleanPath === '/__local-cms/galleries/invite') {
            const body = await readJsonBody(req);
            const token = String(body.token || '').trim();
            const passcode = String(body.passcode || '').trim();
            if (!token) return sendJson(res, 200, { status: 'not_found' });

            const gdb = ensureGalleriesDb(galleriesDbPath);
            const gal = gdb.galleries.find(
              (g) => g.invite_token === token && g.published !== false
            );
            if (!gal) {
              return sendJson(res, 200, { status: 'not_found' });
            }

            if (gal.invite_expires_at && new Date(gal.invite_expires_at).getTime() < Date.now()) {
              return sendJson(res, 200, {
                status: 'expired',
                title: gal.title,
              });
            }

            const requiredCode = String(gal.invite_passcode || '').trim();
            if (requiredCode && passcode !== requiredCode) {
              return sendJson(res, 200, {
                status: 'passcode_required',
                slug: gal.slug,
                title: gal.title,
                subtitle: gal.subtitle,
                invalid_passcode: passcode !== '',
              });
            }

            return sendJson(res, 200, {
              status: 'ok',
              gallery: stripPasscode(gal),
            });
          }

          // POST /__local-cms/galleries/upload — upload to public/uploads/galleries/
          if (req.method === 'POST' && cleanPath === '/__local-cms/galleries/upload') {
            const body = await readJsonBody(req);
            const saved = saveBase64Image(
              galleryUploadsDir,
              '/uploads/galleries',
              body.filename,
              body.dataUrl
            );
            if (saved.error) return sendJson(res, saved.status, { error: saved.error });
            return sendJson(res, 201, saved);
          }

          // POST /__local-cms/galleries/import
          if (req.method === 'POST' && cleanPath === '/__local-cms/galleries/import') {
            const body = await readJsonBody(req);
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const now = new Date().toISOString();
            const incoming = Array.isArray(body.galleries)
              ? body.galleries
              : buildStarterGalleriesDb().galleries;

            gdb.galleries = incoming.map((g, idx) => {
              const id = g.id || crypto.randomUUID();
              return {
                id,
                slug: g.slug || id,
                category: g.category || 'weddings',
                title: g.title || { en: 'Untitled Album', es: '', fr: '' },
                subtitle: g.subtitle || { en: '', es: '', fr: '' },
                event_date: g.event_date || '',
                location: g.location || '',
                cover_url: g.cover_url || g.cover || '',
                visibility: g.visibility === 'private' ? 'private' : 'public',
                invite_token: g.invite_token || crypto.randomBytes(16).toString('hex'),
                invite_passcode: String(g.invite_passcode || ''),
                invite_expires_at: g.invite_expires_at || null,
                allow_downloads: g.allow_downloads !== false,
                featured_on_home: g.featured_on_home !== false,
                sort_order: typeof g.sort_order === 'number' ? g.sort_order : idx + 1,
                published: g.published !== false,
                created_at: g.created_at || now,
                updated_at: now,
                photos: (Array.isArray(g.photos) ? g.photos : []).map((p, pIdx) => ({
                  id: p.id || crypto.randomUUID(),
                  gallery_id: id,
                  storage_path: p.storage_path || '',
                  image_url: p.image_url || p.src || '',
                  aspect: p.aspect || 'landscape',
                  caption: p.caption || { en: '', es: '', fr: '' },
                  is_hero_plate: Boolean(p.is_hero_plate),
                  sort_order: typeof p.sort_order === 'number' ? p.sort_order : pIdx + 1,
                  created_at: p.created_at || now,
                })),
              };
            });
            writeJsonFile(galleriesDbPath, gdb);
            return sendJson(res, 200, { ok: true, galleries: gdb.galleries });
          }

          // POST /__local-cms/galleries — create album
          if (req.method === 'POST' && cleanPath === '/__local-cms/galleries') {
            const body = await readJsonBody(req);
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const now = new Date().toISOString();
            const baseSlug = String(body.slug || 'album').trim();
            let slug = baseSlug;
            let suffix = 2;
            while (gdb.galleries.some((g) => g.slug === slug)) {
              slug = `${baseSlug}-${suffix}`;
              suffix += 1;
            }
            const newGal = {
              id: crypto.randomUUID(),
              slug,
              category: body.category || 'weddings',
              title: body.title || { en: 'Untitled Album', es: 'Álbum Sin Título', fr: 'Album Sans Titre' },
              subtitle: body.subtitle || { en: '', es: '', fr: '' },
              event_date: body.event_date || '',
              location: body.location || '',
              cover_url: body.cover_url || '',
              visibility: body.visibility === 'private' ? 'private' : 'public',
              invite_token: body.invite_token || crypto.randomBytes(16).toString('hex'),
              invite_passcode: String(body.invite_passcode || '').trim(),
              invite_expires_at: body.invite_expires_at || null,
              allow_downloads: body.allow_downloads !== false,
              featured_on_home: body.featured_on_home !== false,
              sort_order:
                typeof body.sort_order === 'number' ? body.sort_order : gdb.galleries.length + 1,
              published: body.published !== false,
              created_at: now,
              updated_at: now,
              photos: [],
            };
            gdb.galleries.push(newGal);
            writeJsonFile(galleriesDbPath, gdb);
            return sendJson(res, 201, { gallery: newGal });
          }

          // POST /__local-cms/galleries/:id/rotate-invite
          const rotateMatch = /^\/__local-cms\/galleries\/([^/]+)\/rotate-invite$/.exec(cleanPath);
          if (req.method === 'POST' && rotateMatch) {
            const id = decodeURIComponent(rotateMatch[1]);
            const body = await readJsonBody(req);
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const idx = gdb.galleries.findIndex((g) => String(g.id) === id);
            if (idx === -1) return sendJson(res, 404, { error: 'Gallery not found' });
            gdb.galleries[idx].invite_token =
              body.invite_token || crypto.randomBytes(16).toString('hex');
            gdb.galleries[idx].updated_at = new Date().toISOString();
            writeJsonFile(galleriesDbPath, gdb);
            return sendJson(res, 200, { gallery: gdb.galleries[idx] });
          }

          // POST /__local-cms/galleries/:id/photos
          const addPhotoMatch = /^\/__local-cms\/galleries\/([^/]+)\/photos$/.exec(cleanPath);
          if (req.method === 'POST' && addPhotoMatch) {
            const galleryId = decodeURIComponent(addPhotoMatch[1]);
            const body = await readJsonBody(req);
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const gal = gdb.galleries.find((g) => String(g.id) === galleryId);
            if (!gal) return sendJson(res, 404, { error: 'Gallery not found' });
            if (!Array.isArray(gal.photos)) gal.photos = [];
            const photo = {
              id: crypto.randomUUID(),
              gallery_id: gal.id,
              storage_path: body.storage_path || '',
              image_url: body.image_url || '',
              aspect: body.aspect || 'landscape',
              caption: body.caption || { en: '', es: '', fr: '' },
              is_hero_plate: Boolean(body.is_hero_plate),
              sort_order:
                typeof body.sort_order === 'number' ? body.sort_order : gal.photos.length + 1,
              created_at: new Date().toISOString(),
            };
            gal.photos.push(photo);
            if (!gal.cover_url && photo.image_url) {
              gal.cover_url = photo.image_url;
            }
            gal.updated_at = new Date().toISOString();
            writeJsonFile(galleriesDbPath, gdb);
            return sendJson(res, 201, { photo });
          }

          // PUT /__local-cms/galleries/:id/reorder-photos
          const reorderMatch = /^\/__local-cms\/galleries\/([^/]+)\/reorder-photos$/.exec(cleanPath);
          if (req.method === 'PUT' && reorderMatch) {
            const galleryId = decodeURIComponent(reorderMatch[1]);
            const body = await readJsonBody(req);
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const gal = gdb.galleries.find((g) => String(g.id) === galleryId);
            if (!gal) return sendJson(res, 404, { error: 'Gallery not found' });
            const orderMap = new Map(
              (Array.isArray(body.photo_ids) ? body.photo_ids : []).map((pid, idx) => [
                String(pid),
                idx + 1,
              ])
            );
            gal.photos = (gal.photos || [])
              .map((p) => ({
                ...p,
                sort_order: orderMap.get(String(p.id)) ?? p.sort_order,
              }))
              .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
            gal.updated_at = new Date().toISOString();
            writeJsonFile(galleriesDbPath, gdb);
            return sendJson(res, 200, { ok: true, photos: gal.photos });
          }

          // PUT /__local-cms/galleries/:id — update album
          const galIdMatch = /^\/__local-cms\/galleries\/([^/]+)$/.exec(cleanPath);
          if (req.method === 'PUT' && galIdMatch) {
            const id = decodeURIComponent(galIdMatch[1]);
            const body = await readJsonBody(req);
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const idx = gdb.galleries.findIndex((g) => String(g.id) === id);
            if (idx === -1) return sendJson(res, 404, { error: 'Gallery not found' });
            const updated = {
              ...gdb.galleries[idx],
              ...body,
              id: gdb.galleries[idx].id,
              invite_token: gdb.galleries[idx].invite_token,
              photos: gdb.galleries[idx].photos || [],
              updated_at: new Date().toISOString(),
            };
            gdb.galleries[idx] = updated;
            writeJsonFile(galleriesDbPath, gdb);
            return sendJson(res, 200, { gallery: updated });
          }

          // DELETE /__local-cms/galleries/:id
          if (req.method === 'DELETE' && galIdMatch) {
            const id = decodeURIComponent(galIdMatch[1]);
            const gdb = ensureGalleriesDb(galleriesDbPath);
            gdb.galleries = gdb.galleries.filter((g) => String(g.id) !== id);
            writeJsonFile(galleriesDbPath, gdb);
            return sendJson(res, 200, { ok: true });
          }

          // PUT & DELETE /__local-cms/gallery-photos/:id
          const photoIdMatch = /^\/__local-cms\/gallery-photos\/([^/]+)$/.exec(cleanPath);
          if (photoIdMatch) {
            const photoId = decodeURIComponent(photoIdMatch[1]);
            const gdb = ensureGalleriesDb(galleriesDbPath);

            if (req.method === 'PUT') {
              const body = await readJsonBody(req);
              for (const gal of gdb.galleries) {
                const pIdx = (gal.photos || []).findIndex((p) => String(p.id) === photoId);
                if (pIdx !== -1) {
                  gal.photos[pIdx] = { ...gal.photos[pIdx], ...body, id: gal.photos[pIdx].id };
                  gal.updated_at = new Date().toISOString();
                  writeJsonFile(galleriesDbPath, gdb);
                  return sendJson(res, 200, { photo: gal.photos[pIdx] });
                }
              }
              return sendJson(res, 404, { error: 'Photo not found' });
            }

            if (req.method === 'DELETE') {
              for (const gal of gdb.galleries) {
                const before = (gal.photos || []).length;
                gal.photos = (gal.photos || []).filter((p) => String(p.id) !== photoId);
                if (gal.photos.length !== before) {
                  gal.updated_at = new Date().toISOString();
                }
              }
              writeJsonFile(galleriesDbPath, gdb);
              return sendJson(res, 200, { ok: true });
            }
          }

          // POST /__local-cms/gallery-selections
          if (req.method === 'POST' && cleanPath === '/__local-cms/gallery-selections') {
            const body = await readJsonBody(req);
            const gdb = ensureGalleriesDb(galleriesDbPath);
            const selection = {
              id: crypto.randomUUID(),
              gallery_id: body.gallery_id || null,
              gallery_slug: body.gallery_slug || '',
              client_name: body.client_name || '',
              client_contact: body.client_contact || '',
              photo_ids: Array.isArray(body.photo_ids) ? body.photo_ids : [],
              notes: body.notes || {},
              status: 'new',
              created_at: new Date().toISOString(),
            };
            gdb.selections = [selection, ...(gdb.selections || [])];
            writeJsonFile(galleriesDbPath, gdb);
            return sendJson(res, 201, { selection });
          }

          // PUT & DELETE /__local-cms/gallery-selections/:id
          const selIdMatch = /^\/__local-cms\/gallery-selections\/([^/]+)$/.exec(cleanPath);
          if (selIdMatch) {
            const selId = decodeURIComponent(selIdMatch[1]);
            const gdb = ensureGalleriesDb(galleriesDbPath);

            if (req.method === 'PUT') {
              const body = await readJsonBody(req);
              const idx = (gdb.selections || []).findIndex((s) => String(s.id) === selId);
              if (idx === -1) return sendJson(res, 404, { error: 'Selection not found' });
              gdb.selections[idx] = { ...gdb.selections[idx], status: body.status || 'reviewed' };
              writeJsonFile(galleriesDbPath, gdb);
              return sendJson(res, 200, { selection: gdb.selections[idx] });
            }

            if (req.method === 'DELETE') {
              gdb.selections = (gdb.selections || []).filter((s) => String(s.id) !== selId);
              writeJsonFile(galleriesDbPath, gdb);
              return sendJson(res, 200, { ok: true });
            }
          }

          // ====================================================================
          // DOMAIN A: SITE DYNAMIC CONTENT CMS (data/cms-db.json)
          // ====================================================================

          // GET /__local-cms/state
          if (req.method === 'GET' && cleanPath === '/__local-cms/state') {
            const db = ensureCmsDb(cmsDbPath);
            return sendJson(res, 200, { mode: 'local', ...db });
          }

          // GET /__local-cms/inquiries
          if (req.method === 'GET' && cleanPath === '/__local-cms/inquiries') {
            const db = ensureCmsDb(cmsDbPath);
            return sendJson(res, 200, { inquiries: db.inquiries || [] });
          }

          // PUT & DELETE /__local-cms/inquiries/:id
          const inqMatch = /^\/__local-cms\/inquiries\/([^/]+)$/.exec(cleanPath);
          if (inqMatch) {
            const id = decodeURIComponent(inqMatch[1]);
            const db = ensureCmsDb(cmsDbPath);
            if (req.method === 'PUT') {
              const body = await readJsonBody(req);
              const idx = (db.inquiries || []).findIndex((q) => String(q.id) === id);
              if (idx === -1) return sendJson(res, 404, { error: 'Inquiry not found' });
              db.inquiries[idx] = { ...db.inquiries[idx], status: body.status || 'reviewed' };
              writeJsonFile(cmsDbPath, db);
              return sendJson(res, 200, { inquiry: db.inquiries[idx] });
            }
            if (req.method === 'DELETE') {
              db.inquiries = (db.inquiries || []).filter((q) => String(q.id) !== id);
              writeJsonFile(cmsDbPath, db);
              return sendJson(res, 200, { ok: true });
            }
          }

          // POST /__local-cms/works (create new work)
          if (req.method === 'POST' && cleanPath === '/__local-cms/works') {
            const body = await readJsonBody(req);
            const db = ensureCmsDb(cmsDbPath);
            const now = new Date().toISOString();
            const newWork = {
              id: body.id || crypto.randomUUID(),
              sections:
                Array.isArray(body.sections) && body.sections.length ? body.sections : ['archive'],
              category: body.category || 'marketing',
              title: body.title || { en: 'Untitled Work', es: 'Obra Sin Título', fr: 'Œuvre Sans Titre' },
              summary: body.summary || { en: '', es: '', fr: '' },
              narrative: body.narrative || { en: '', es: '', fr: '' },
              tag: body.tag || { en: '', es: '', fr: '' },
              meta: body.meta || { en: '', es: '', fr: '' },
              deliverables: body.deliverables || { en: [], es: [], fr: [] },
              year: String(body.year || new Date().getFullYear()),
              region: body.region || 'US · Canada · Mexico',
              image_url: body.image_url || '/gallery1.jpg',
              bento_size: body.bento_size || 'medium',
              sort_order: typeof body.sort_order === 'number' ? body.sort_order : db.works.length + 1,
              published: body.published !== false,
              created_at: now,
              updated_at: now,
            };
            db.works.push(newWork);
            writeJsonFile(cmsDbPath, db);
            return sendJson(res, 201, { work: newWork });
          }

          // PUT /__local-cms/works/:id (update work)
          if (req.method === 'PUT' && cleanPath.startsWith('/__local-cms/works/')) {
            const id = decodeURIComponent(cleanPath.slice('/__local-cms/works/'.length));
            const body = await readJsonBody(req);
            const db = ensureCmsDb(cmsDbPath);
            const index = db.works.findIndex((w) => String(w.id) === id);
            if (index === -1) {
              return sendJson(res, 404, { error: 'Work not found' });
            }
            const updated = {
              ...db.works[index],
              ...body,
              id: db.works[index].id,
              updated_at: new Date().toISOString(),
            };
            db.works[index] = updated;
            writeJsonFile(cmsDbPath, db);
            return sendJson(res, 200, { work: updated });
          }

          // DELETE /__local-cms/works/:id
          if (req.method === 'DELETE' && cleanPath.startsWith('/__local-cms/works/')) {
            const id = decodeURIComponent(cleanPath.slice('/__local-cms/works/'.length));
            const db = ensureCmsDb(cmsDbPath);
            db.works = db.works.filter((w) => String(w.id) !== id);
            writeJsonFile(cmsDbPath, db);
            return sendJson(res, 200, { ok: true });
          }

          // PUT /__local-cms/partners (replace partner list)
          if (req.method === 'PUT' && cleanPath === '/__local-cms/partners') {
            const body = await readJsonBody(req);
            const db = ensureCmsDb(cmsDbPath);
            db.partners = (Array.isArray(body.partners) ? body.partners : [])
              .map((p, idx) => ({
                id: p.id || crypto.randomUUID(),
                name: String(p.name || '').trim(),
                url: p.url || '',
                sort_order: idx + 1,
                published: p.published !== false,
              }))
              .filter((p) => p.name);
            writeJsonFile(cmsDbPath, db);
            return sendJson(res, 200, { partners: db.partners });
          }

          // PUT /__local-cms/settings/:key
          if (req.method === 'PUT' && cleanPath.startsWith('/__local-cms/settings/')) {
            const key = decodeURIComponent(cleanPath.slice('/__local-cms/settings/'.length));
            const body = await readJsonBody(req);
            const db = ensureCmsDb(cmsDbPath);
            db.section_settings = {
              ...db.section_settings,
              [key]: body.data || {},
            };
            writeJsonFile(cmsDbPath, db);
            return sendJson(res, 200, { key, data: db.section_settings[key] });
          }

          // POST /__local-cms/import (restore or sync JSON snapshot)
          if (req.method === 'POST' && cleanPath === '/__local-cms/import') {
            const body = await readJsonBody(req);
            const prev = ensureCmsDb(cmsDbPath);
            const nextDb = {
              works: Array.isArray(body.works) ? body.works : structuredClone(DEFAULT_CMS_DATA.works),
              partners: Array.isArray(body.partners)
                ? body.partners
                : structuredClone(DEFAULT_CMS_DATA.partners),
              section_settings:
                body.section_settings || structuredClone(DEFAULT_CMS_DATA.section_settings),
              inquiries: Array.isArray(body.inquiries) ? body.inquiries : prev.inquiries || [],
            };
            writeJsonFile(cmsDbPath, nextDb);
            return sendJson(res, 200, { ok: true, ...nextDb });
          }

          // POST /__local-cms/upload (local site media upload -> public/uploads/)
          if (req.method === 'POST' && cleanPath === '/__local-cms/upload') {
            const body = await readJsonBody(req);
            const saved = saveBase64Image(siteUploadsDir, '/uploads', body.filename, body.dataUrl);
            if (saved.error) return sendJson(res, saved.status, { error: saved.error });
            return sendJson(res, 201, { url: saved.url });
          }

          return sendJson(res, 404, { error: 'Unknown local CMS route' });
        } catch (err) {
          console.error('[local-cms]', err);
          return sendJson(res, 500, { error: err.message || 'Local CMS error' });
        }
      });
    },
  };
}
