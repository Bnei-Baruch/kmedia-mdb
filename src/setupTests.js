import React from 'react';

// Enzyme
import { configure, mount, shallow } from 'enzyme';
import Adapter from 'enzyme-adapter-react-16';
import 'jest-enzyme';
import '@testing-library/jest-dom';

import { BrowserRouter as Router } from 'react-router-dom';

configure({ adapter: new Adapter() });

global.requestAnimationFrame = cb => setTimeout(cb, 0);

export const shallowRender = (component, props) => shallow(React.createElement(component, props));

export const mountedRender = (component, props) => mount(React.createElement(component, props));

jest.mock('react-i18next', () => {
  const t    = k => k;
  const i18n = { language: 'en', languages: ['en'], changeLanguage: () => Promise.resolve(), dir: () => 'ltr' };
  return {
    // this mock makes sure any components using the withTranslation HoC receive the t function as a prop
    withTranslation : () => c => {
      c.defaultProps = { ...c.defaultProps, t };
      return c;
    },
    useTranslation  : () => ({ t, i18n, ready: true }),
    Trans           : ({ children, i18nKey }) => children || i18nKey || null,
    I18nextProvider : ({ children }) => children,
    initReactI18next: { type: '3rdParty', init: () => {} }
  };
});

window.matchMedia = jest.fn().mockImplementation(query => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: jest.fn(),
  removeListener: jest.fn(),
}));

export function mountWrapRouter(node) {
  return mount(<Router>{node}</Router>);
}

export function shallowWrapRouter(node) {
  return shallow(<Router>{node}</Router>);
}
