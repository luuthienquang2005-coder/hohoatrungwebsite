/**
 * SafeHtml — hiển thị chuỗi có thẻ định dạng nhỏ của bản gốc (`W<sub>tb</sub>`, `H<sub>max</sub>`…).
 *
 * Chỉ cho phép `<sub> <sup> <b> <i> <br>` (CLAUDE.md §3): DOMPurify lọc, không chấp nhận thẻ khác.
 * Không dùng `dangerouslySetInnerHTML` ở bất kỳ chỗ nào khác.
 */
import DOMPurify from 'dompurify';

const ALLOW = { ALLOWED_TAGS: ['sub', 'sup', 'b', 'i', 'br'], ALLOWED_ATTR: [] as string[] };

export function SafeHtml({ html, className }: { html: string; className?: string }) {
  const clean = DOMPurify.sanitize(html, ALLOW);
  return <span className={className} dangerouslySetInnerHTML={{ __html: clean }} />;
}
