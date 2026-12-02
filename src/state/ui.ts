import { create } from 'zustand';

/**
 * ui store — trạng thái giao diện dùng chung (đang mở màn nào, mục con cuối của nhóm,
 * ngăn kéo menu trên mobile, thông báo tạm).
 */

interface UiState {
  /** Khoá màn đang mở (id route). */
  view: string;
  /** Mục con cuối đã mở của mỗi nhóm cha — bản gốc nhớ `_ctLast` / `_dhLast`. */
  lastChild: Record<string, string>;
  drawerOpen: boolean;
  /** Ngăn kéo "Sổ mâu thuẫn" (bản gốc `#mtDrawer`). */
  mtOpen: boolean;
  setMt: (v: boolean) => void;
  setView: (v: string) => void;
  rememberChild: (parentId: string, childId: string) => void;
  setDrawer: (v: boolean) => void;
  toggleDrawer: () => void;
}

export const useUi = create<UiState>((set, get) => ({
  view: 'gioithieu',
  lastChild: {},
  drawerOpen: false,
  mtOpen: false,
  setView: (v) => set({ view: v }),
  rememberChild: (parentId, childId) => set({ lastChild: { ...get().lastChild, [parentId]: childId } }),
  setDrawer: (v) => set({ drawerOpen: v }),
  setMt: (v) => set({ mtOpen: v }),
  toggleDrawer: () => set({ drawerOpen: !get().drawerOpen }),
}));
