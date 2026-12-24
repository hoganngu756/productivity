import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { createPageStore, type Page, type PageKind, type PageStore } from './pages';

export const PagesContext = createContext(createPageStore());

export function usePages(): Page[] {
  const store = useContext(PagesContext);
  return useSyncExternalStore(store.subscribe, store.all);
}

/** Lets the rest of the app link to a feature's pages. `pages` should only change when they do. */
export function usePublishPages(store: PageStore, kind: PageKind, pages: Page[]) {
  useEffect(() => store.set(kind, pages), [store, kind, pages]);
}
