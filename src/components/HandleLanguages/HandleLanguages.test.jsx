import { act, fireEvent, screen, within } from '@testing-library/react';

import HandleLanguages from './HandleLanguages';
import { LANG_ENGLISH, LANG_HEBREW, LANGUAGES } from '../../helpers/consts';
import { actions as settings } from '../../redux/modules/settings';
import { actions as mdbActions } from '../../redux/modules/mdb';
import { renderPage } from '../../testing/renderPage';

// Open the popover, then "Add languages" (its list follows the button; the UI language list lists the same names).
const pickContentLanguage = lang => {
  fireEvent.click(screen.getByText('languages.language'));
  const add = screen.getByText('languages.add_languages').closest('.relative');
  fireEvent.click(within(add).getByText('languages.add_languages'));
  fireEvent.click(within(add).getByText(LANGUAGES[lang].name));
};

describe('HandleLanguages', () => {
  // The probe: content languages ['en'], "Add languages" → English.
  it('picking the language list it already has keeps mdb', () => {
    const { store } = renderPage(<HandleLanguages/>);
    act(() => {
      store.dispatch(settings.setContentLanguages({ contentLanguages: ['en'] }));
      store.dispatch(mdbActions.receiveCollections([{ id: 'c1', name: 'kept' }]));
    });

    pickContentLanguage(LANG_ENGLISH);

    expect(store.getState().mdb.cById.c1).toBeDefined();
    expect(store.getState().settings.contentLanguages).toEqual(['en']);
  });

  it('adding a language still updates the list', () => {
    const { store } = renderPage(<HandleLanguages/>);
    act(() => {
      store.dispatch(settings.setContentLanguages({ contentLanguages: ['en'] }));
    });

    pickContentLanguage(LANG_HEBREW);

    expect(store.getState().settings.contentLanguages).toEqual(['en', 'he']);
  });

  it('picking a language already in the list moves it to the end', () => {
    const { store } = renderPage(<HandleLanguages/>);
    act(() => {
      store.dispatch(settings.setContentLanguages({ contentLanguages: ['he', 'en'] }));
    });

    pickContentLanguage(LANG_HEBREW);

    expect(store.getState().settings.contentLanguages).toEqual(['en', 'he']);
  });

  it('removing a language goes through the same check and refresh', () => {
    const { store, container } = renderPage(<HandleLanguages/>);
    act(() => {
      store.dispatch(settings.setContentLanguages({ contentLanguages: ['en', 'he'] }));
    });

    fireEvent.click(screen.getByText('languages.language'));
    fireEvent.click(container.ownerDocument.body.querySelectorAll('[data-icon="close"]')[0]);

    expect(store.getState().settings.contentLanguages).toEqual(['he']);
  });
});
