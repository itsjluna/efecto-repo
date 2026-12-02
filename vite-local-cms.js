import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { DEFAULT_CMS_DATA } from './src/data/defaultCmsData.js';

const MAX_BODY_BYTES = 15 * 1024 * 1024; // 15 MB for local image uploads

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

function ensureDb(dbPath) {
  if (!fs.existsSync(dbPath)) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const seed = structuredClone(DEFAULT_CMS_DATA);
    fs.writeFileSync(dbPath, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
  return {
    works: Array.isArray(parsed.works) ? parsed.works : structuredClone(DEFAULT_CMS_DATA.works),
    partners: Array.isArray(parsed.partners) ? parsed.partners : structuredClone(DEFAULT_CMS_DATA.partners),
    section_settings: parsed.section_settings || structuredClone(DEFAULT_CMS_DATA.section_settings),
  };
}

function writeDb(dbPath, data) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf-8');
}

export function localCmsPlugin(rootDir) {
  const dbPath = path.join(rootDir, 'data', 'cms-db.json');
  const uploadsDir = path.join(rootDir, 'public', 'uploads');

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
          // GET /__local-cms/state
          if (req.method === 'GET' && cleanPath === '/__local-cms/state') {
            const db = ensureDb(dbPath);
            return sendJson(res, 200, { mode: 'local', ...db });
          }

          // POST /__local-cms/works (create new work)
          if (req.method === 'POST' && cleanPath === '/__local-cms/works') {
            const body = await readJsonBody(req);
            const db = ensureDb(dbPath);
            const now = new Date().toISOString();
            const newWork = {
              id: body.id || crypto.randomUUID(),
              sections: Array.isArray(body.sections) && body.sections.length ? body.sections : ['archive'],
              category: body.category || 'photography',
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
            writeDb(dbPath, db);
            return sendJson(res, 201, { work: newWork });
          }

          // PUT /__local-cms/works/:id (update work)
          if (req.method === 'PUT' && cleanPath.startsWith('/__local-cms/works/')) {
            const id = decodeURIComponent(cleanPath.slice('/__local-cms/works/'.length));
            const body = await readJsonBody(req);
            const db = ensureDb(dbPath);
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
            writeDb(dbPath, db);
            return sendJson(res, 200, { work: updated });
          }

          // DELETE /__local-cms/works/:id
          if (req.method === 'DELETE' && cleanPath.startsWith('/__local-cms/works/')) {
            const id = decodeURIComponent(cleanPath.slice('/__local-cms/works/'.length));
            const db = ensureDb(dbPath);
            db.works = db.works.filter((w) => String(w.id) !== id);
            writeDb(dbPath, db);
            return sendJson(res, 200, { ok: true });
          }

          // PUT /__local-cms/partners (replace partner list)
          if (req.method === 'PUT' && cleanPath === '/__local-cms/partners') {
            const body = await readJsonBody(req);
            const db = ensureDb(dbPath);
            db.partners = (Array.isArray(body.partners) ? body.partners : []).map((p, idx) => ({
              id: p.id || crypto.randomUUID(),
              name: String(p.name || '').trim(),
              url: p.url || '',
              sort_order: idx + 1,
              published: p.published !== false,
            })).filter((p) => p.name);
            writeDb(dbPath, db);
            return sendJson(res, 200, { partners: db.partners });
          }

          // PUT /__local-cms/settings/:key
          if (req.method === 'PUT' && cleanPath.startsWith('/__local-cms/settings/')) {
            const key = decodeURIComponent(cleanPath.slice('/__local-cms/settings/'.length));
            const body = await readJsonBody(req);
            const db = ensureDb(dbPath);
            db.section_settings = {
              ...db.section_settings,
              [key]: body.data || {},
            };
            writeDb(dbPath, db);
            return sendJson(res, 200, { key, data: db.section_settings[key] });
          }

          // POST /__local-cms/import (restore or sync JSON snapshot)
          if (req.method === 'POST' && cleanPath === '/__local-cms/import') {
            const body = await readJsonBody(req);
            const nextDb = {
              works: Array.isArray(body.works) ? body.works : structuredClone(DEFAULT_CMS_DATA.works),
              partners: Array.isArray(body.partners) ? body.partners : structuredClone(DEFAULT_CMS_DATA.partners),
              section_settings: body.section_settings || structuredClone(DEFAULT_CMS_DATA.section_settings),
            };
            writeDb(dbPath, nextDb);
            return sendJson(res, 200, { ok: true, ...nextDb });
          }

          // POST /__local-cms/upload (local image upload -> public/uploads/)
          if (req.method === 'POST' && cleanPath === '/__local-cms/upload') {
            const body = await readJsonBody(req);
            const { filename = 'upload.jpg', dataUrl = '' } = body;
            const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
            if (!match) {
              return sendJson(res, 400, { error: 'Invalid image payload' });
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
              return sendJson(res, 400, { error: 'Unsupported image type' });
            }

            const baseSlug = path
              .basename(filename, path.extname(filename))
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 48) || 'asset';

            const outName = `${Date.now()}-${baseSlug}.${ext}`;
            fs.mkdirSync(uploadsDir, { recursive: true });
            const buffer = Buffer.from(match[2], 'base64');
            fs.writeFileSync(path.join(uploadsDir, outName), buffer);

            return sendJson(res, 201, { url: `/uploads/${outName}` });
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
