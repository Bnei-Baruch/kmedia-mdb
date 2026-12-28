import { createElement } from 'react';
import '@testing-library/jest-dom';
import { vi } from 'vitest';

/*
 * react-i18next for every test: t gives the key, followed by its options when
 * there are any (t('x', { count: 2 }) -> 'x {"count":2}'), so a test can check
 * interpolated values. A test that needs real translations opts out with
 * vi.unmock('react-i18next') and initializes i18n itself.
 */
vi.mock('react-i18next', () => {
  const t    = (k, opts) => (opts && typeof opts === 'object' && Object.keys(opts).length ? `${k} ${JSON.stringify(opts)}` : k);
  const i18n = { language: 'en', languages: ['en'], changeLanguage: () => Promise.resolve(), dir: () => 'ltr', exists: () => false };
  return {
    // Components wrapped with the withTranslation HoC receive the t function as a prop.
    // A wrapper, not defaultProps: React 19 ignores defaultProps on function components.
    withTranslation : () => C => props => createElement(C, { t, i18n, ...props }),
    useTranslation  : () => ({ t, i18n, ready: true }),
    // The key, as t gives: children may hold {{ values }} objects, which React can't render.
    Trans           : ({ children, i18nKey }) => i18nKey || children || null,
    I18nextProvider : ({ children }) => children,
    initReactI18next: { type: '3rdParty', init: () => {} }
  };
});

window.matchMedia = vi.fn().mockImplementation(query => ({
  matches       : false,
  media         : query,
  onchange      : null,
  addListener   : vi.fn(),
  removeListener: vi.fn(),
  // Headless UI's dialogs listen for changes (use-is-touch-device)
  addEventListener   : () => {},
  removeEventListener: () => {}
}));

// Node 25 has a global localStorage that is undefined without
// --localstorage-file, and it hides jsdom's. A plain in-memory one instead.
if (typeof globalThis.localStorage?.getItem !== 'function') {
  const items = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value       : {
      getItem   : key => (items.has(key) ? items.get(key) : null),
      setItem   : (key, value) => void items.set(key, `${value}`),
      removeItem: key => void items.delete(key),
      clear     : () => items.clear(),
      key       : i => [...items.keys()][i] ?? null,
      get length() {
        return items.size;
      }
    }
  });
}

// jsdom has no ResizeObserver; Headless UI's combobox observes its options.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}

    unobserve() {}

    disconnect() {}
  };
}
