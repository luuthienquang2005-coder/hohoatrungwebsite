/**
 * loader.ts — đọc + kiểm nội dung đã xuất bản.
 *
 * Mọi tài liệu đi qua zod trước khi vào ứng dụng. Sai schema ⇒ báo lỗi rõ tên tài liệu và
 * đường dẫn trường (server cũng dùng chính schema này để kiểm input — CLAUDE.md §9).
 */

import { CONTENT_DOCS, contentFile, contentUrl, type ContentKey, type ContentTypes } from './content-registry.ts';
import { noiDungNhung } from './nhung.ts';

const cache = new Map<ContentKey, unknown>();
const inflight = new Map<ContentKey, Promise<unknown>>();

export class ContentError extends Error {
  constructor(
    readonly key: ContentKey,
    readonly url: string,
    readonly issues: string,
    cause?: unknown,
  ) {
    super(`Nội dung "${key}" không hợp lệ (${url}): ${issues}`);
    this.name = 'ContentError';
    this.cause = cause;
  }
}

async function fetchDoc<K extends ContentKey>(key: K): Promise<ContentTypes[K]> {
  const url = contentUrl(key);
  let raw: unknown;
  const nhung = noiDungNhung(contentFile(key));
  try {
    if (nhung != null) {
      raw = JSON.parse(nhung);
    } else {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      raw = await res.json();
    }
  } catch (err) {
    throw new ContentError(key, url, 'không tải/không phải JSON', err);
  }
  const parsed = CONTENT_DOCS[key].schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 8)
      .map((i) => `${i.path.join('.') || '(gốc)'}: ${i.message}`)
      .join('; ');
    throw new ContentError(key, url, issues);
  }
  return parsed.data as ContentTypes[K];
}

/** Lấy một tài liệu (có cache). */
export function loadContent<K extends ContentKey>(key: K): Promise<ContentTypes[K]> {
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit as ContentTypes[K]);
  const pending = inflight.get(key);
  if (pending) return pending as Promise<ContentTypes[K]>;
  const p = fetchDoc(key)
    .then((data) => {
      cache.set(key, data);
      inflight.delete(key);
      return data;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });
  inflight.set(key, p);
  return p;
}

/** Nạp nhiều tài liệu song song, trả về object có kiểu. */
export async function loadContentMany<K extends ContentKey>(
  keys: readonly K[],
): Promise<{ [P in K]: ContentTypes[P] }> {
  const entries = await Promise.all(keys.map(async (k) => [k, await loadContent(k)] as const));
  return Object.fromEntries(entries) as { [P in K]: ContentTypes[P] };
}

/** Xoá cache (dùng sau khi xuất bản nội dung mới, hoặc trong test). */
export function clearContentCache(): void {
  cache.clear();
  inflight.clear();
}

/** Tiện ích cho test: kiểm một đối tượng bất kỳ theo schema của khoá. */
export function validateContent<K extends ContentKey>(key: K, value: unknown) {
  return CONTENT_DOCS[key].schema.safeParse(value);
}
