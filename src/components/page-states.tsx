/**
 * page-states.tsx — trạng thái tải và lỗi dùng chung, không phụ thuộc nội dung (chạy trước khi nạp xong).
 */
import { Loader2, TriangleAlert } from 'lucide-react';
import type { ContentError } from '../content/loader.ts';

export function PageLoading({ inline = false }: { inline?: boolean }) {
  return (
    <div className={inline ? 'page-loading inline' : 'page-loading'} role="status" aria-live="polite">
      <Loader2 size={22} className="spin" aria-hidden />
      <span>Đang tải…</span>
    </div>
  );
}

export function PageError({ error }: { error: ContentError | null }) {
  return (
    <div className="page-loading error" role="alert">
      <TriangleAlert size={22} aria-hidden />
      <div>
        <b>Không tải được nội dung</b>
        {error && (
          <pre className="err-detail">
            {error.key}: {error.issues}
          </pre>
        )}
      </div>
    </div>
  );
}
