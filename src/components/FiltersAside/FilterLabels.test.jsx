import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import FilterLabels from './FilterLabels';
import { renderPage } from '../../testing/renderPage';
import {
  FN_COLLECTION_MULTI, FN_CONTENT_TYPE, FN_DATE_FILTER, FN_FREE_TEXT, FN_LANGUAGES, FN_LOCATIONS, FN_MEDIA_TYPE,
  FN_ORIGINAL_LANGUAGES, FN_PERSON, LANGUAGES
} from '../../helpers/consts';
import { actions } from '../../redux/modules/filters';
import { actions as mdbActions } from '../../redux/modules/mdb';
import { mockServer, reply } from '../../testing/server';
import { values } from './testing';

const set = (store, name, value) => act(() => store.dispatch(actions.setFilterValueMulti('lessons', name, value)));

describe('FilterLabels', () => {
  it('names each selected value', () => {
    const { store, container } = renderPage(<FilterLabels namespace="lessons" />);
    act(() => {
      store.dispatch(mdbActions.receivePersons([{ id: 'rb', name: 'Rabash' }]));
      store.dispatch(mdbActions.receiveCollections([{ id: 'c1', name: 'Congress 2026', content_type: 'CONGRESS' }]));
    });
    set(store, FN_CONTENT_TYPE, ['LESSON_PART']);
    set(store, FN_LANGUAGES, ['he', 'en']);
    set(store, FN_MEDIA_TYPE, ['video']);
    set(store, FN_PERSON, ['rb']);
    set(store, FN_COLLECTION_MULTI, ['c1']);
    set(store, FN_ORIGINAL_LANGUAGES, ['ru']);
    set(store, FN_FREE_TEXT, ['love']);
    set(store, FN_LOCATIONS, ['Spain']);
    set(store, FN_DATE_FILTER, [{ from: new Date('2026-03-01T12:00'), to: new Date('2026-03-04T12:00') }]);

    const labels = [...container.querySelectorAll('.label')].map(x => x.textContent.replace(/cancel$/, ''));
    expect(labels).toEqual([
      'filters.content-types.LESSON_PART',
      LANGUAGES.he.name, LANGUAGES.en.name,
      'filters.media-types.video',
      'Rabash',
      'Congress 2026',
      `filters.aside-filter.original-language-filter: ${LANGUAGES.ru.name}`,
      'filters.aside-filter.free-text: love',
      'locations.spain {"defaultValue":"Spain"}',
      '1 Mar 2026 - 4 Mar 2026'
    ]);
  });

  it('removes one value, or the whole date', () => {
    const { store } = renderPage(<FilterLabels namespace="lessons" />);
    set(store, FN_LANGUAGES, ['he', 'en']);
    set(store, FN_DATE_FILTER, [{ from: new Date('2026-03-01T12:00'), to: new Date('2026-03-01T12:00') }]);

    const [he] = [...document.querySelectorAll('[data-icon="cancel"]')];
    fireEvent.click(he);
    expect(values(store, 'lessons', FN_LANGUAGES)).toEqual(['en']);

    fireEvent.click([...document.querySelectorAll('[data-icon="cancel"]')].at(-1));
    expect(values(store, 'lessons', FN_DATE_FILTER)).toEqual([]);
    expect([...document.querySelectorAll('[data-icon="cancel"]')]).toHaveLength(1);
  });

  it('a collection not loaded yet (a page opened from a link) is loaded for its name', async () => {
    const server = mockServer([
      [/\/collections\/c9\?/, { id: 'c9', name: 'Arava 2026', content_type: 'CONGRESS' }],
      [/\/collections\/zzzzzzzz\?/, reply(404, {})],
    ]);
    const { store, container } = renderPage(<FilterLabels namespace="lessons" />);
    set(store, FN_COLLECTION_MULTI, ['c9', 'zzzzzzzz']);

    await waitFor(() => expect(container.querySelectorAll('.label')[0]).toHaveTextContent('Arava 2026'));
    // one that does not exist: a label without a name, still removable, asked once
    expect(container.querySelectorAll('.label')).toHaveLength(2);
    expect(server.calls.filter(u => /zzzzzzzz/.test(u))).toHaveLength(1);
    server.close();
  });
});
