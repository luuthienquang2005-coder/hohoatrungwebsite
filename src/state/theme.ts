import { create } from 'zustand';

/**
 * theme store — chủ đề sáng/tối, chế độ máy chiếu, giảm chuyển động.
 * Ghi lựa chọn vào localStorage với khoá `ht-*` (script trong <head> đọc lại trước khi vẽ,
 * nên không chớp chủ đề khi tải — CLAUDE.md §7).
 */

export type Theme = 'light' | 'dark';

interface ThemeState {
  theme: Theme;
  projector: boolean;
  reduceMotion: boolean;
  init: () => void;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setProjector: (v: boolean) => void;
  toggleProjector: () => void;
}

const KEY = { theme: 'ht-theme', projector: 'ht-projector', reduceMotion: 'ht-reduce-motion' } as const;

function docTheme(): Theme {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function apply(theme: Theme, projector: boolean, reduceMotion: boolean) {
  if (typeof document === 'undefined') return;
  const r = document.documentElement;
  r.setAttribute('data-theme', theme);
  if (projector) r.setAttribute('data-projector', '1');
  else r.removeAttribute('data-projector');
  if (reduceMotion) r.setAttribute('data-reduce-motion', '1');
  else r.removeAttribute('data-reduce-motion');
  r.style.backgroundColor = theme === 'dark' ? '#051427' : '#eef3f6';
}

function save(store: Partial<Record<keyof typeof KEY, string | null>>) {
  try {
    for (const [k, v] of Object.entries(store)) {
      const key = KEY[k as keyof typeof KEY];
      if (v == null) localStorage.removeItem(key);
      else localStorage.setItem(key, v);
    }
  } catch {
    /* localStorage bị chặn — lựa chọn chỉ có hiệu lực trong phiên */
  }
}

export const useTheme = create<ThemeState>((set, get) => ({
  theme: 'light',
  projector: false,
  reduceMotion: false,

  /** Đọc trạng thái đã được script <head> áp lên <html> — gọi một lần khi khởi động. */
  init: () => {
    const theme = docTheme();
    const projector = document.documentElement.getAttribute('data-projector') === '1';
    const reduceMotion = document.documentElement.getAttribute('data-reduce-motion') === '1';
    set({ theme, projector, reduceMotion });
  },

  setTheme: (theme) => {
    const { projector, reduceMotion } = get();
    apply(theme, projector, reduceMotion);
    save({ theme });
    set({ theme });
  },

  toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),

  setProjector: (v) => {
    const { theme, reduceMotion } = get();
    apply(theme, v, reduceMotion);
    save({ projector: v ? '1' : null });
    set({ projector: v });
  },

  toggleProjector: () => get().setProjector(!get().projector),
}));

/** Đồng bộ khi người dùng đổi chủ đề hệ thống và chưa tự chọn. */
export function watchSystemTheme(): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = (e: MediaQueryListEvent) => {
    try {
      if (localStorage.getItem(KEY.theme)) return; // người dùng đã tự chọn
    } catch {
      return;
    }
    useTheme.getState().setTheme(e.matches ? 'dark' : 'light');
  };
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
