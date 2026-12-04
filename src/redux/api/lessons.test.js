import { lessonsApi } from './lessons';
import { selectors as lessons } from '../modules/lessons';
import { actions as settings } from '../modules/settings';
import { deferredFetch, fetchedUrl, makeStore, respond } from './testing/store';
import { changeContentLanguages } from './contentLanguages';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

const args = { uiLanguage: 'en', contentLanguages: ['en'], withUnits: true };

const seriesResponse = {
  total      : 2,
  collections: [
    { id: 's1', name: 'Series one', source_id: 'src1', tag_id: ['t1'] },
    { id: 's2', name: 'Series two', source_id: 'src2', tag_id: ['t1', 't2'] }
  ]
};

describe('lessonsApi.allSeries + lessons slice', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('fills mdb and the lessons slice series ids', async () => {
    global.fetch = jest.fn(() => respond(200, seriesResponse));
    const store  = makeStore();

    const pending = store.dispatch(lessonsApi.endpoints.allSeries.initiate(args));
    expect(lessons.getWip(store.getState().lessons).series).toBe(true);
    await pending;

    const state = store.getState();
    // Used to stay [] (the reducer wrote payload.seriesIDs).
    expect(lessons.getSeriesIDs(state.lessons)).toEqual(['s1', 's2']);
    expect(lessons.getSeriesLoaded(state.lessons)).toBe(true);
    expect(lessons.getWip(state.lessons).series).toBe(false);
    expect(state.mdb.cById.s2.name).toBe('Series two');

    const url = fetchedUrl(global.fetch);
    expect(url).toContain('content_type=LESSONS_SERIES');
    expect(url).toContain('with_units=true');
    expect(url).toContain('page_size=1000');
  });

  it('series by tag now find their collections', async () => {
    global.fetch = jest.fn(() => respond(200, seriesResponse));
    const store  = makeStore();
    await store.dispatch(lessonsApi.endpoints.allSeries.initiate(args));

    const { lessons: l, mdb, tags } = store.getState();
    const byTag                     = lessons.getSerieByTagId(l, mdb, tags)('t1');
    expect(byTag.collections.map(c => c.id)).toEqual(['s1', 's2']);
  });

  it('records the error', async () => {
    global.fetch = jest.fn(() => respond(500, { error: 'boom' }));
    const store  = makeStore();

    await store.dispatch(lessonsApi.endpoints.allSeries.initiate(args));

    const { lessons: l } = store.getState();
    expect(lessons.getErrors(l).series).toEqual({ status: 500, data: { error: 'boom' } });
    expect(lessons.getWip(l).series).toBe(false);
    expect(lessons.getSeriesLoaded(l)).toBe(false);
  });

  // subscribe: false, as the search saga calls it: there RTK's condition
  // rejection reaches the slice (a subscribing call drops it in the middleware).
  it('a second request while cached does not record an error', async () => {
    global.fetch = jest.fn(() => respond(200, seriesResponse));
    const store  = makeStore();
    const sub    = store.dispatch(lessonsApi.endpoints.allSeries.initiate(args));
    await sub;
    await store.dispatch(lessonsApi.endpoints.allSeries.initiate(args, { subscribe: false }));

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(lessons.getErrors(store.getState().lessons).series).toBeNull();
    expect(lessons.getWip(store.getState().lessons).series).toBe(false);
    sub.unsubscribe();
  });

  it('a second request while the first is loading keeps it in progress, with no error', async () => {
    let release;
    global.fetch = jest.fn(() => new Promise(r => (release = () => r(respond(200, seriesResponse)))));
    const store  = makeStore();
    const first  = store.dispatch(lessonsApi.endpoints.allSeries.initiate(args, { subscribe: false }));
    const second = store.dispatch(lessonsApi.endpoints.allSeries.initiate(args, { subscribe: false }));
    await new Promise(r => setTimeout(r, 0));

    expect(lessons.getWip(store.getState().lessons).series).toBe(true);
    expect(lessons.getErrors(store.getState().lessons).series).toBeNull();

    release();
    await Promise.all([first, second]);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(lessons.getWip(store.getState().lessons).series).toBe(false);
  });

  it('a content language change forgets the series', async () => {
    global.fetch = jest.fn(() => respond(200, seriesResponse));
    const store  = makeStore();
    await store.dispatch(lessonsApi.endpoints.allSeries.initiate(args));

    store.dispatch(settings.setContentLanguages({ contentLanguages: ['he'] }));

    expect(lessons.getSeriesLoaded(store.getState().lessons)).toBe(false);
  });

  // Content languages en -> he,en -> en within keepUnusedDataFor: the en entry
  // is still cached, but both language changes wiped mdb and the slice ids.
  it('refetches after a language round trip', async () => {
    global.fetch = jest.fn(() => respond(200, seriesResponse));
    const store  = makeStore();
    const visit  = async contentLanguages => {
      const sub = store.dispatch(lessonsApi.endpoints.allSeries.initiate({ ...args, contentLanguages }));
      await sub;
      sub.unsubscribe();
    };

    await visit(['en']);
    store.dispatch(changeContentLanguages(['he', 'en']));
    await visit(['he', 'en']);
    store.dispatch(changeContentLanguages(['en']));
    await visit(['en']);

    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(store.getState().mdb.cById.s1).toBeDefined();
    expect(lessons.getSeriesIDs(store.getState().lessons)).toEqual(['s1', 's2']);
  });

  it('drops a response that lands after a content language change, without an error', async () => {
    const { fetch, answer } = deferredFetch();
    global.fetch = fetch;
    const store  = makeStore();
    const named  = name => ({ total: 1, collections: [{ id: 's1', name, tag_id: ['t1'] }] });
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['en'] }));

    const en = store.dispatch(lessonsApi.endpoints.allSeries.initiate({ ...args, contentLanguages: ['en'] }));
    await new Promise(r => setTimeout(r, 0));
    store.dispatch(settings.setContentLanguages({ contentLanguages: ['he'] }));
    const he = store.dispatch(lessonsApi.endpoints.allSeries.initiate({ ...args, contentLanguages: ['he'] }));
    await new Promise(r => setTimeout(r, 0));

    await answer(/content_languages=he/, named('HE'));
    await answer(/content_languages=en/, named('EN'));
    await Promise.all([en, he]);

    const state = store.getState();
    expect(state.mdb.cById.s1.name).toBe('HE');
    expect(lessons.getErrors(state.lessons).series).toBeNull();
    expect(lessons.getWip(state.lessons).series).toBe(false);
    expect(lessons.getSeriesIDs(state.lessons)).toEqual(['s1']);
  });
});
