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
    Trans           : ({ children, i18nKey }) => children || i18nKey || null,
    I18nextProvider : ({ children }) => children,
    initReactI18next: { type: '3rdParty', init: () => {} }
  };
});

window.matchMedia = vi.fn().mockImplementation(query => ({
  matches       : false,
  media         : query,
  onchange      : null,
  addListener   : vi.fn(),
  removeListener: vi.fn()
}));
