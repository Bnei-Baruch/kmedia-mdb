import { createElement } from 'react';
import '@testing-library/jest-dom';
import { vi } from 'vitest';

vi.mock('react-i18next', () => {
  const t    = k => k;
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
