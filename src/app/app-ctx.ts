import { createContext, useContext } from 'react';
import type { SiteT } from '@shared/site.ts';
import type { UiT } from '@shared/ui.ts';
import type { CaoTrinhT } from '@shared/cao-trinh.ts';

/**
 * Ngữ cảnh cấu hình ứng dụng (tách khỏi file component để Fast Refresh chỉ phải xử lý component).
 * Ba tài liệu mà mọi màn đều cần: site, ui, cao-trinh.
 */

export interface AppCtx {
  site: SiteT;
  ui: UiT;
  caoTrinh: CaoTrinhT;
}

export const AppContext = createContext<AppCtx | null>(null);

/** Đọc nhanh mốc cao trình đã áp ghi đè theo module (CLAUDE.md §4.2). */
export function mocZ(c: CaoTrinhT, khoa: string, module?: string): number | undefined {
  const ov = module ? c.ghi_de[module as keyof CaoTrinhT['ghi_de']]?.[khoa] : undefined;
  if (ov) return ov.gia_tri;
  return c.moc.find((m) => m.khoa === khoa)?.z;
}

export function useApp(): AppCtx {
  const v = useContext(AppContext);
  if (!v) throw new Error('useApp() phải dùng bên trong <AppProvider>');
  return v;
}

/** Tiện ích: đọc mốc cao trình với ghi đè của một module. */
export function useMoc() {
  const { caoTrinh } = useApp();
  return {
    z: (khoa: string, module?: string) => mocZ(caoTrinh, khoa, module),
    ghiDe: caoTrinh.ghi_de,
  };
}
