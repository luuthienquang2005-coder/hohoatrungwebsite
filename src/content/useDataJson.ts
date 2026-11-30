/**
 * useDataJson.ts — nạp một file dữ liệu nặng trong `public/data/` có kiểm zod + cache.
 *
 * Vì sao không dùng `useContent` (loader.ts)? `content/` là tài liệu đã xuất bản do trang quản
 * trị ghi; còn `public/data/` là dữ liệu nặng thay bằng tệp (CLAUDE.md §4.1–4.2). Hai đường
 * nạp khác nhau nhưng cùng nguyên tắc: kiểm schema trước khi vào ứng dụng, cache theo URL,
 * và trạng thái "đang tải" suy ra từ `request` chứ không setState đồng bộ trong effect.
 */
import { useEffect, useState } from 'react';
import type { z } from 'zod';
import { dataUrl } from './content-registry.ts';

const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

export class DataError extends Error {
  constructor(
    readonly path: string,
    readonly url: string,
    readonly issues: string,
    cause?: unknown,
  ) {
    super(`Dữ liệu "${path}" không hợp lệ (${url}): ${issues}`);
    this.name = 'DataError';
    this.cause = cause;
  }
}

async function nap<S extends z.ZodType>(path: string, schema: S, nhan: string): Promise<z.infer<S>> {
  const url = dataUrl(path);
  const hit = cache.get(url);
  if (hit) return hit as z.infer<S>;
  const pending = inflight.get(url);
  if (pending) return pending as Promise<z.infer<S>>;

  const p = (async () => {
    let raw: unknown;
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      raw = await res.json();
    } catch (err) {
      throw new DataError(nhan, url, 'không tải được hoặc không phải JSON', err);
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .slice(0, 6)
        .map((i) => `${i.path.join('.') || '(gốc)'}: ${i.message}`)
        .join('; ');
      throw new DataError(nhan, url, issues);
    }
    cache.set(url, parsed.data);
    return parsed.data as z.infer<S>;
  })();

  inflight.set(url, p);
  try {
    return await p;
  } finally {
    inflight.delete(url);
  }
}

type KetQua<T> =
  | { status: 'ready'; data: T; error: null; request: number }
  | { status: 'error'; data: null; error: DataError; request: number };

/** Nạp một tệp dữ liệu nặng có kiểm schema; `null` = không cần nạp. */
export function useDataJson<S extends z.ZodType>(path: string | null, schema: S, nhan: string) {
  const [result, setResult] = useState<KetQua<z.infer<S>> | null>(null);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    if (!path) return;
    let live = true;
    nap(path, schema, nhan)
      .then((data) => {
        if (live) setResult({ status: 'ready', data, error: null, request });
      })
      .catch((error: DataError) => {
        if (live) setResult({ status: 'error', data: null, error, request });
      });
    return () => {
      live = false;
    };
  }, [path, schema, nhan, request]);

  if (!path) return { loading: false as const, error: null, data: null, reload: () => {} };
  const current = result && result.request === request ? result : null;
  const reload = () => setRequest((n) => n + 1);
  if (!current) return { loading: true as const, error: null, data: null, reload };
  if (current.status === 'error') return { loading: false as const, error: current.error, data: null, reload };
  return { loading: false as const, error: null, data: current.data, reload };
}

/** Tên tệp dùng chung để không gõ chuỗi đường dẫn rải rác trong trang. */
export const DU_LIEU = {
  mucNuoc: './data/mucnuoc.json',
  zfv: './data/zfv.json',
} as const;

/** Nhãn hiển thị của tệp (dùng cho thông báo lỗi của nhà phát triển). */
export const NHAN_TEP = 'mực nước thực đo 1990–2025' as const;
