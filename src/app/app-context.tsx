import type { ReactNode } from 'react';
import { AppContext, type AppCtx } from './app-ctx.ts';

export function AppProvider({ site, ui, caoTrinh, children }: AppCtx & { children: ReactNode }) {
  return <AppContext.Provider value={{ site, ui, caoTrinh }}>{children}</AppContext.Provider>;
}
