import { createMemoryHistory } from 'history';

import { collectionsByTypeArgs, mdbApi } from './mdb';
import { createStore } from '../createStore';
import { actions as settings } from '../modules/settings';
import { mockServer } from '../../testing/server';
import * as fx from '../../testing/fixtures';

const langs = { uiLanguage: 'en', contentLanguages: ['en', 'he'] };

describe('mdbApi.collectionsByType', () => {
  let server;
  afterEach(() => server.close());

  it('asks for all collections of the types, without units, into mdb', async () => {
    server = mockServer([[/collections\?/, { collections: [fx.collection('c1'), fx.collection('c2')], total: 2 }]]);
    const store = createStore(undefined, createMemoryHistory());
    store.dispatch(settings.setContentLanguages({ contentLanguages: langs.contentLanguages }));

    const { data } = await store.dispatch(mdbApi.endpoints.collectionsByType.initiate(collectionsByTypeArgs(['VIDEO_PROGRAM', 'CLIPS'], langs)));

    expect(data).toEqual(['c1', 'c2']);
    expect(server.calls).toEqual([
      'http://api.test/collections?page_no=1&page_size=1000&content_type=VIDEO_PROGRAM&content_type=CLIPS&with_units=false&ui_language=en&content_languages=en&content_languages=he'
    ]);
    expect(store.getState().mdb.cById.c2).toBeDefined();
  });

  it('pages that show them at once share a request; other languages ask again', async () => {
    server = mockServer([[/collections\?/, { collections: [fx.collection('c1')], total: 1 }]]);
    const store = createStore(undefined, createMemoryHistory());
    store.dispatch(settings.setContentLanguages({ contentLanguages: langs.contentLanguages }));

    await store.dispatch(mdbApi.endpoints.collectionsByType.initiate(collectionsByTypeArgs('HOLIDAY', langs)));
    await store.dispatch(mdbApi.endpoints.collectionsByType.initiate(collectionsByTypeArgs('HOLIDAY', langs)));
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['ru'] }));
    await store.dispatch(mdbApi.endpoints.collectionsByType.initiate(collectionsByTypeArgs('HOLIDAY', { ...langs, contentLanguages: ['ru'] })));

    expect(server.calls).toHaveLength(2);
  });
});
