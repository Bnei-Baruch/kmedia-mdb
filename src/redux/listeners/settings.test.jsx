import { waitFor } from '@testing-library/react';
import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import dayjs from '../../helpers/dayjs';
import i18n from '../../helpers/i18nnext';
import { actions as settingsActions } from '../modules/settings';
import { mockServer } from '../../testing/server';

vi.mock('../../helpers/i18nnext', () => ({ default: { changeLanguage: vi.fn() } }));

const sqdata = { sources: [], tags: [], publishers: [], persons: [] };

describe('settings listeners', () => {
  let server;
  beforeEach(() => {
    document.body.innerHTML = '<div id="root"></div>';
  });
  afterEach(() => {
    server.close();
    i18n.changeLanguage.mockClear();
    dayjs.locale('en');
  });

  it('a new UI language switches i18n and the dates and reloads sqdata in it', async () => {
    server = mockServer([[/sqdata\?/, sqdata]]);
    const store = createStore(undefined, createMemoryHistory());

    store.dispatch(settingsActions.setUILanguage({ uiLang: 'ru' }));

    expect(i18n.changeLanguage).toHaveBeenCalledWith('ru', expect.any(Function));
    expect(dayjs.locale()).toBe('ru');
    await waitFor(() => expect(server.calls.filter(u => u.includes('sqdata?'))).toHaveLength(1));
    expect(server.calls.find(u => u.includes('sqdata?'))).toContain('ui_language=ru');
  });

  it('on the server the global dates locale stays as it is', () => {
    server = mockServer([[/sqdata\?/, sqdata]]);
    const store = createStore(undefined, createMemoryHistory());

    vi.stubGlobal('window', undefined);
    try {
      store.dispatch(settingsActions.setUILanguage({ uiLang: 'ru' }));
    } finally {
      vi.unstubAllGlobals();
    }

    expect(i18n.changeLanguage).not.toHaveBeenCalled();
    expect(dayjs.locale()).toBe('en');
  });

  it('a url language switches to it; no url language goes back to the UI language', () => {
    server = mockServer([[/sqdata\?/, sqdata]]);
    const store = createStore(undefined, createMemoryHistory());
    store.dispatch(settingsActions.setUILanguage({ uiLang: 'es' }));

    store.dispatch(settingsActions.setURLLanguage('he'));
    expect(i18n.changeLanguage).toHaveBeenLastCalledWith('he', expect.any(Function));
    expect(dayjs.locale()).toBe('he');

    store.dispatch(settingsActions.setURLLanguage(''));
    expect(i18n.changeLanguage).toHaveBeenLastCalledWith('es', expect.any(Function));
  });
});
