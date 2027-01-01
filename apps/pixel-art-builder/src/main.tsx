import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from '@wintermuted/ui-react';
import { defineAppSwitcher } from '@wintermuted/ui-app-switcher';
import '@wintermuted/ui-theme/index.css';
import './styles.css';
import './i18n/config';
import { Message, causeMessage } from './i18n/message';
import PixelArtApp from './editor/PixelArtApp';
import MovedNotice from './editor/MovedNotice';
import { BrowserArtworkStore, createBrowserStore } from './storage/store';
import { LocalPixelLibrary } from './storage/localLibrary';
import { THEME_STORAGE_KEY } from './storage/settingsKeys';

defineAppSwitcher();

/**
 * Returns a store kept in memory for this tab, which keeps the editor usable (with JSON
 * export) when `localStorage` is blocked.
 */
function unavailableStore(): BrowserArtworkStore {
  const memory = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return memory.size;
    },
    clear: () => memory.clear(),
    getItem: (key) => memory.get(key) ?? null,
    key: (index) => [...memory.keys()][index] ?? null,
    removeItem: (key) => void memory.delete(key),
    setItem: (key, value) => void memory.set(key, value),
  };
  return new BrowserArtworkStore(new LocalPixelLibrary(storage));
}

const created = createBrowserStore();
const store = created instanceof BrowserArtworkStore ? created : unavailableStore();
const storeError: Message | null =
  created instanceof BrowserArtworkStore
    ? null
    : { key: 'messages.startupStorage', values: { detail: causeMessage(created) } };
const backupStorage = created instanceof BrowserArtworkStore ? window.localStorage : undefined;

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider storageKey={THEME_STORAGE_KEY}>
      {/* Only the old address's last release has __MOVED__, so other builds leave the notice out. */}
      {__MOVED__ && <MovedNotice moved={__MOVED__} storage={backupStorage} />}
      <PixelArtApp
        store={store}
        storeError={storeError}
        backupStorage={backupStorage}
        showAppSwitcher
      />
    </ThemeProvider>
  </React.StrictMode>,
);
