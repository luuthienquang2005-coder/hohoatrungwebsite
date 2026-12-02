/**
 * main.tsx — điểm khởi động: nạp 3 tài liệu gốc (site, ui, cao-trinh), kiểm schema,
 * rồi dựng router. Hiển thị màn hình lỗi rõ ràng nếu nội dung không hợp lệ (không trắng trang).
 */
import 'virtual:ht-nhung';
import { StrictMode, Suspense, lazy, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import './styles/fonts.css';
import './styles/tailwind.css';
import './styles/app.css';
import { AppProvider } from './app/app-context.tsx';
import { Layout } from './app/layout.tsx';
import { MAN, BI_DANH } from './app/routes.ts';
import { useContentMany } from './content/useContentMany.ts';
import { useTheme, watchSystemTheme } from './state/theme.ts';
import { PageLoading, PageError } from './components/page-states.tsx';

const DesignSystem = import.meta.env.DEV ? lazy(() => import('./pages/design-system.tsx')) : null;
const NotFound = lazy(() => import('./pages/not-found.tsx'));
/** Quản trị tải lười, KHÔNG có trong bản offline (CLAUDE.md §9, §10). */
const QuanTri = import.meta.env.VITE_OFFLINE === '1' ? null : lazy(() => import('./pages/quan-tri.tsx'));

/** Chuyển hash phẳng cũ (`#gioithieu`) → `#/gioithieu` và bí danh (`#congtrinh`). */
function useLegacyHashRedirect() {
  useEffect(() => {
    const raw = window.location.hash.replace(/^#/, '');
    if (raw && !raw.startsWith('/')) {
      const key = raw;
      const target = BI_DANH[key] ?? key;
      window.location.replace(`${window.location.pathname}${window.location.search}#/${target}`);
    }
  }, []);
}

/** Chạy một lần khi mount. */
function useOnce(fn: () => void | (() => void)) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    return fn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function App() {
  const { data, error, loading } = useContentMany(['site', 'ui', 'cao-trinh'] as const);
  const init = useTheme((s) => s.init);
  useLegacyHashRedirect();

  useOnce(() => {
    init();
    return watchSystemTheme();
  });

  if (loading) return <PageLoading />;
  if (error || !data) return <PageError error={error ?? null} />;

  return (
    <AppProvider site={data.site} ui={data.ui} caoTrinh={data['cao-trinh']}>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Navigate to={`/${data.site.trang_mac_dinh}`} replace />} />
          <Route element={<Layout />}>
            {MAN.map((m) => {
              const Page = lazy(m.load);
              return (
                <Route
                  key={m.id}
                  path={`/${m.id}`}
                  element={
                    <Suspense fallback={<PageLoading inline />}>
                      <Page />
                    </Suspense>
                  }
                />
              );
            })}
            {QuanTri && (
              <Route
                path="/quan-tri"
                element={<Suspense fallback={<PageLoading inline />}>{<QuanTri />}</Suspense>}
              />
            )}
            {DesignSystem && (
              <Route
                path="/_ds"
                element={<Suspense fallback={<PageLoading inline />}>{<DesignSystem />}</Suspense>}
              />
            )}
            <Route path="*" element={<Suspense fallback={<PageLoading inline />}>{<NotFound />}</Suspense>} />
          </Route>
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
