/**
 * useContent.ts — hook React đọc nội dung đã xuất bản với cache + trạng thái tải/lỗi.
 *
 * Không gọi setState đồng bộ trong effect: trạng thái "đang tải" được suy ra từ việc
 * kết quả đã trả về chưa có khoá `request` hiện tại (tránh chuỗi render thừa).
 */

import { useCallback, useEffect, useState } from 'react';
import { loadContent, type ContentError } from './loader.ts';
import type { ContentKey, ContentTypes } from './content-registry.ts';

type Result<K extends ContentKey> =
  | { status: 'ready'; data: ContentTypes[K]; error: null; request: number }
  | { status: 'error'; data: null; error: ContentError; request: number };

export function useContent<K extends ContentKey>(key: K) {
  const [result, setResult] = useState<Result<K> | null>(null);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    let live = true;
    loadContent(key)
      .then((data) => {
        if (live) setResult({ status: 'ready', data, error: null, request });
      })
      .catch((error: ContentError) => {
        if (live) setResult({ status: 'error', data: null, error, request });
      });
    return () => {
      live = false;
    };
  }, [key, request]);

  const reload = useCallback(() => setRequest((n) => n + 1), []);

  // Kết quả của lần nạp trước đó (khoá request khác) ⇒ coi như đang tải.
  const current = result && result.request === request ? result : null;
  if (!current) {
    return { status: 'loading' as const, data: null, error: null, reload };
  }
  return { ...current, reload };
}
