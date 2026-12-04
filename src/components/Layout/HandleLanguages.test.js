import React from 'react';
import { act, fireEvent, screen, within } from '@testing-library/react';

import HandleLanguages, { withLanguageAdded } from './HandleLanguages';
import { LANG_ENGLISH, LANG_HEBREW, LANGUAGES } from '../../helpers/consts';
import { actions as settings } from '../../redux/modules/settings';
import { actions as mdbActions } from '../../redux/modules/mdb';
import { renderPage } from '../../testing/renderPage';

describe('withLanguageAdded', () => {
  it('appends a new language', () => {
    expect(withLanguageAdded(['en'], 'he')).toEqual(['en', 'he']);
  });

  it('moves a selected language to the end', () => {
    expect(withLanguageAdded(['he', 'en'], 'he')).toEqual(['en', 'he']);
  });

  // Dispatching the same list would wipe mdb while no query args change.
  it('is null when the list would not change', () => {
    expect(withLanguageAdded(['en'], 'en')).toBeNull();
    expect(withLanguageAdded(['he', 'en'], 'en')).toBeNull();
  });
});

// Open the popup, then "Add languages" (the UI language dropdown lists the same names).
const pickContentLanguage = lang => {
  fireEvent.click(screen.getByText('languages.language'));
  const add = screen.getByText('languages.add_languages').closest('.dropdown');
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
});
