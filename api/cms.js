import { timingSafeEqual } from 'node:crypto';
import { get as blobGet, put as blobPut } from '@vercel/blob';
import { Redis } from '@upstash/redis';
import { metric } from '@vercel/functions';

const BLOB_PATH = 'hoatrung/cms-store.json';
const REDIS_KEY = 'ht_cms_v1';
const DEFAULT_EMAIL = (process.env.CMS_ADMIN_EMAIL || 'admin@hohoatrung.com').trim().toLowerCase();

function hashPass(str) {
  const s = 'HT_CMS_2026::' + String(str || '');
  let h1 = 0xdeadbeef ^ s.length;
  let h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const DEFAULT_HASH = hashPass(process.env.CMS_ADMIN_PASSWORD || 'admin@hohoatrung.com');

function safeEqual(a, b) {
  const sa = Buffer.from(String(a || ''), 'utf8');
  const sb = Buffer.from(String(b || ''), 'utf8');
  if (sa.length !== sb.length || sa.length === 0) return false;
  return timingSafeEqual(sa, sb);
}

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
    },
  });
}

function detectBackend() {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return 'vercel-blob';
  const rUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const rTok = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (rUrl && rTok) return 'upstash-redis';
  if (process.env.GITHUB_TOKEN && process.env.GITHUB_REPO) return 'github';
  return 'none';
}

/* ---------- Storage Drivers (Lazy Init) ---------- */
let cachedBlobAccess = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private';
let cachedRedis = null;

function getRedis() {
  if (!cachedRedis) {
    cachedRedis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
    });
  }
  return cachedRedis;
}

async function readStreamText(stream) {
  return await new Response(stream).text();
}

function isBlobAccessMismatch(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return msg.includes('private') || msg.includes('public') || msg.includes('access');
}

async function readBlobStore() {
  const order = cachedBlobAccess === 'public' ? ['public', 'private'] : ['private', 'public'];
  let lastErr = null;
  for (const access of order) {
    try {
      const res = await blobGet(BLOB_PATH, { access, useCache: false });
      cachedBlobAccess = access;
      if (!res || res.statusCode === 404 || !res.stream) return null;
      const text = await readStreamText(res.stream);
      return text ? JSON.parse(text) : null;
    } catch (err) {
      if (err?.name === 'BlobNotFoundError' || /not found/i.test(String(err?.message || ''))) {
        cachedBlobAccess = access;
        return null;
      }
      lastErr = err;
      if (!isBlobAccessMismatch(err)) throw err;
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

async function writeBlobStore(storeObj) {
  const payload = JSON.stringify(storeObj);
  const order = cachedBlobAccess === 'public' ? ['public', 'private'] : ['private', 'public'];
  let lastErr = null;
  for (const access of order) {
    try {
      await blobPut(BLOB_PATH, payload, {
        access,
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: 'application/json; charset=utf-8',
      });
      cachedBlobAccess = access;
      return;
    } catch (err) {
      lastErr = err;
      if (!isBlobAccessMismatch(err)) throw err;
    }
  }
  if (lastErr) throw lastErr;
}

async function readGithubStore() {
  const repo = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || 'main';
  const filePath = process.env.GITHUB_CMS_PATH || 'cms-store.json';
  const res = await fetch(
    `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
    {
      headers: {
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      cache: 'no-store',
    }
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub GET failed (${res.status})`);
  const data = await res.json();
  if (!data?.content) return null;
  const jsonText = Buffer.from(data.content, 'base64').toString('utf8');
  return JSON.parse(jsonText);
}

async function writeGithubStore(storeObj) {
  const repo = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || 'main';
  const filePath = process.env.GITHUB_CMS_PATH || 'cms-store.json';
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}`;
  const headers = {
    Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  let sha;
  const headRes = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers, cache: 'no-store' });
  if (headRes.ok) {
    const existing = await headRes.json();
    sha = existing.sha;
  }
  const body = {
    message: `cms: update site content (${new Date().toISOString()})`,
    content: Buffer.from(JSON.stringify(storeObj, null, 2), 'utf8').toString('base64'),
    branch,
    ...(sha ? { sha } : {}),
  };
  const putRes = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`GitHub PUT failed (${putRes.status}): ${errText.slice(0, 200)}`);
  }
}

async function readStore(backend) {
  if (backend === 'vercel-blob') return await readBlobStore();
  if (backend === 'upstash-redis') {
    const val = await getRedis().get(REDIS_KEY);
    if (!val) return null;
    return typeof val === 'string' ? JSON.parse(val) : val;
  }
  if (backend === 'github') return await readGithubStore();
  return null;
}

async function writeStore(backend, storeObj) {
  if (backend === 'vercel-blob') return await writeBlobStore(storeObj);
  if (backend === 'upstash-redis') {
    await getRedis().set(REDIS_KEY, JSON.stringify(storeObj));
    return;
  }
  if (backend === 'github') return await writeGithubStore(storeObj);
  throw new Error('No cloud storage backend configured');
}

function emptyStore() {
  return {
    version: 1,
    updatedAt: 0,
    email: DEFAULT_EMAIL,
    passwordHash: DEFAULT_HASH,
    overrides: {},
    originals: {},
    history: [],
  };
}

function normalizeStore(raw) {
  const base = emptyStore();
  if (!raw || typeof raw !== 'object') return base;
  const overrides = raw.overrides && typeof raw.overrides === 'object' ? raw.overrides : {};
  const originals = raw.originals && typeof raw.originals === 'object' ? raw.originals : {};
  const history = Array.isArray(raw.history) ? raw.history.slice(0, 50) : [];
  return {
    version: 1,
    updatedAt: Number(raw.updatedAt) || 0,
    email: typeof raw.email === 'string' && raw.email.trim() ? raw.email.trim().toLowerCase() : base.email,
    passwordHash: typeof raw.passwordHash === 'string' && raw.passwordHash ? raw.passwordHash : base.passwordHash,
    overrides,
    originals,
    history,
  };
}

function toPublicStore(store, includeHistory) {
  const out = {
    version: store.version,
    updatedAt: store.updatedAt,
    email: store.email,
    overrides: store.overrides,
    originals: store.originals,
  };
  if (includeHistory) out.history = store.history;
  return out;
}

/* ---------- GET /api/cms ---------- */
export async function GET(request) {
  const startedAt = performance.now();
  const backend = detectBackend();

  if (backend === 'none') {
    metric('cms.read', 1, { outcome: 'unconfigured', backend });
    metric('cms.read.duration_ms', performance.now() - startedAt, { backend });
    return jsonResp({ ok: true, configured: false, backend, store: null });
  }

  try {
    const raw = await readStore(backend);
    const store = normalizeStore(raw);
    const reqHash = request.headers.get('x-ht-auth') || '';
    const isAdmin = reqHash ? safeEqual(reqHash, store.passwordHash) : false;

    metric('cms.read', 1, { outcome: raw ? 'success' : 'empty', backend });
    metric('cms.read.duration_ms', performance.now() - startedAt, { backend });

    return jsonResp({
      ok: true,
      configured: true,
      backend,
      authenticated: isAdmin,
      store: toPublicStore(store, isAdmin),
    });
  } catch (err) {
    console.error('[api/cms] GET error:', err);
    metric('cms.read', 1, { outcome: 'error', backend });
    metric('cms.read.duration_ms', performance.now() - startedAt, { backend });
    return jsonResp({ ok: false, configured: true, backend, error: 'Không thể đọc dữ liệu CMS từ Vercel Storage.' }, 500);
  }
}

/* ---------- POST /api/cms ---------- */
export async function POST(request) {
  const startedAt = performance.now();
  const backend = detectBackend();
  let action = 'save';

  if (backend === 'none') {
    metric('cms.write', 1, { outcome: 'unconfigured', action, backend });
    return jsonResp(
      {
        ok: false,
        configured: false,
        backend,
        error: 'Chưa kết nối Vercel Storage (Blob hoặc Upstash Redis) cho dự án.',
      },
      503
    );
  }

  try {
    const body = await request.json();
    action = String(body?.action || 'save');
    const authHash = String(body?.authHash || request.headers.get('x-ht-auth') || '');
    const reqEmail = String(body?.email || '').trim().toLowerCase();

    const current = normalizeStore(await readStore(backend));
    const expectedEmail = (current.email || DEFAULT_EMAIL).toLowerCase();

    if (reqEmail && reqEmail !== expectedEmail) {
      metric('cms.write', 1, { outcome: 'unauthorized', action, backend });
      return jsonResp({ ok: false, error: 'Email hoặc mật khẩu không đúng.' }, 401);
    }
    if (!safeEqual(authHash, current.passwordHash)) {
      metric('cms.write', 1, { outcome: 'unauthorized', action, backend });
      return jsonResp({ ok: false, error: 'Xác thực quản trị không hợp lệ.' }, 401);
    }

    if (action === 'auth') {
      metric('cms.write', 1, { outcome: 'success', action, backend });
      metric('cms.write.duration_ms', performance.now() - startedAt, { action, backend });
      return jsonResp({
        ok: true,
        configured: true,
        backend,
        authenticated: true,
        store: toPublicStore(current, true),
      });
    }

    if (action === 'passwd') {
      const nextHash = String(body?.newPasswordHash || '').trim();
      if (!nextHash || nextHash.length < 4 || nextHash.length > 64) {
        return jsonResp({ ok: false, error: 'Mật khẩu mới không hợp lệ.' }, 400);
      }
      const nextStore = {
        ...current,
        passwordHash: nextHash,
        updatedAt: Date.now(),
      };
      await writeStore(backend, nextStore);
      metric('cms.write', 1, { outcome: 'success', action, backend });
      metric('cms.write.duration_ms', performance.now() - startedAt, { action, backend });
      return jsonResp({ ok: true, configured: true, backend, updatedAt: nextStore.updatedAt });
    }

    if (action === 'save') {
      const incoming = body?.store;
      if (!incoming || typeof incoming !== 'object') {
        return jsonResp({ ok: false, error: 'Thiếu dữ liệu CMS cần lưu.' }, 400);
      }
      const overrides = incoming.overrides && typeof incoming.overrides === 'object' ? incoming.overrides : {};
      const originalsIn = incoming.originals && typeof incoming.originals === 'object' ? incoming.originals : {};
      const history = Array.isArray(incoming.history) ? incoming.history.slice(0, 50) : current.history;

      // Keep only originals referenced by overrides or history so cloud payload stays compact & fast
      const neededKeys = new Set(Object.keys(overrides));
      for (const rev of history) {
        if (rev && Array.isArray(rev.changes)) {
          for (const ch of rev.changes) {
            if (ch && ch.key) neededKeys.add(ch.key);
          }
        }
      }
      const compactOriginals = {};
      for (const k of neededKeys) {
        if (originalsIn[k] != null) compactOriginals[k] = String(originalsIn[k]);
        else if (current.originals[k] != null) compactOriginals[k] = String(current.originals[k]);
      }

      const nextStore = {
        version: 1,
        updatedAt: Date.now(),
        email: current.email,
        passwordHash: current.passwordHash,
        overrides,
        originals: compactOriginals,
        history,
      };

      await writeStore(backend, nextStore);
      metric('cms.write', 1, { outcome: 'success', action, backend });
      metric('cms.write.duration_ms', performance.now() - startedAt, { action, backend });
      return jsonResp({
        ok: true,
        configured: true,
        backend,
        updatedAt: nextStore.updatedAt,
      });
    }

    return jsonResp({ ok: false, error: 'Hành động không được hỗ trợ.' }, 400);
  } catch (err) {
    console.error('[api/cms] POST error:', err);
    metric('cms.write', 1, { outcome: 'error', action, backend });
    metric('cms.write.duration_ms', performance.now() - startedAt, { action, backend });
    return jsonResp({ ok: false, configured: true, backend, error: 'Lỗi khi lưu dữ liệu lên Vercel Storage.' }, 500);
  }
}
