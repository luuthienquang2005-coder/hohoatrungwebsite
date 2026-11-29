/**
 * useContentMany.ts — hook nạp nhiều tài liệu cùng lúc (dùng ở gốc ứng dụng).
 *
 * Cùng nguyên tắc với `useContent`: trạng thái "đang tải" suy ra từ việc kết quả có đúng
 * số `request` hiện tại hay chưa, không setState đồng bộ trong effect.
 */
import { useEffect, useState } from 'react';
import { loadContentMany, type ContentError } from './loader.ts';
import type { ContentKey, ContentTypes } from './content-registry.ts';

type Loaded<K extends ContentKey> =
  | { status: 'ready'; data: { [P in K]: ContentTypes[P] }; error: null; request: number }
  | { status: 'error'; data: null; error: ContentError; request: number };

export function useContentMany<const K extends ContentKey>(keys: readonly K[]) {
  const [result, setResult] = useState<Loaded<K> | null>(null);
  const [request] = useState(0);
  const keySig = keys.join('|');

  useEffect(() => {
    let live = true;
    loadContentMany(keys)
      .then((data) => {
        if (live) setResult({ status: 'ready', data, error: null, request });
      })
      .catch((error: ContentError) => {
        if (live) setResult({ status: 'error', data: null, error, request });
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keySig, request]);

  const current = result && result.request === request ? result : null;
  if (!current) return { loading: true as const, error: null, data: null };
  if (current.status === 'error') return { loading: false as const, error: current.error, data: null };
  return { loading: false as const, error: null, data: current.data };
}
