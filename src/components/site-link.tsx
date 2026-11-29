/**
 * site-link.tsx — liên kết ngoài an toàn (luôn `rel="noopener noreferrer"` khi mở tab mới).
 */
import type { ReactNode } from 'react';

export function CleanLink({
  href,
  children,
  className,
  blank,
  title,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  blank?: boolean;
  title?: string;
}) {
  const isHttp = /^https?:/i.test(href);
  const external = blank ?? isHttp;
  return (
    <a
      href={href}
      className={className}
      title={title}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  );
}
