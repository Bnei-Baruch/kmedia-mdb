import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import { actions as filtersActions } from './filters';
import { loadCollectionsByCt, loadElasticStats, loadStats, selectors } from './filtersAside';
import { FN_COLLECTION_MULTI, FN_LANGUAGES, FN_PERSON, FN_TOPICS_MULTI } from '../../helpers/consts';
import { mockServer, reply } from '../../testing/server';
import * as fx from '../../testing/fixtures';

const store   = () => createStore(undefined, createMemoryHistory());
const aside   = s => s.getState().filtersAside;
const statsOf = (s, ns, fn, id) => selectors.getStats(aside(s), ns, fn)(id);

describe('filtersAside thunks', () => {
  let server;
  afterEach(() => server.close());

  it('loadStats counts units by filter value, then languages separately', async () => {
    server = mockServer([
      [/stats\/cu_class\?.*with_languages=false/, { tags: { t1: 3, t2: 1 } }],
      [/stats\/cu_class\?.*with_languages=true/, { languages: { he: 4 } }]
    ]);
    const s = store();

    await s.dispatch(loadStats('topics', { content_type: ['CLIP'] }, { isPrepare: true }));

    expect(server.calls).toHaveLength(2);
    expect(server.calls[0]).toContain('for_filter=true');
    expect(server.calls[1]).toContain('with_tags=false');
    expect(selectors.getTree(aside(s), 'topics', FN_TOPICS_MULTI)).toEqual(['t1', 't2']);
    expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(3);
    expect(statsOf(s, 'topics', FN_LANGUAGES, 'he')).toBe(4);
    expect(selectors.getWipErr(aside(s), 'topics')).toEqual({ wip: false, err: null });
  });

  it('loadStats adds collections and labels with countC and countL', async () => {
    server = mockServer([
      [/stats\/cu_class\?/, { tags: { t1: 1 }, languages: {} }],
      [/stats\/c_class\?/, { tags: { t1: 2 }, languages: {} }],
      [/stats\/label_class\?/, { tags: { t1: 4 }, languages: {} }]
    ]);
    const s = store();

    await s.dispatch(loadStats('topics', {}, { isPrepare: true, countC: true, countL: true }));

    expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(7);
  });

  // Requests.get hands back the error response's body, as for the saga.
  it('loadStats after a failed request has no counts and is not loading', async () => {
    server = mockServer([[/stats\/cu_class\?/, () => reply(500, {})]]);
    const s = store();

    await s.dispatch(loadStats('topics', {}, { isPrepare: true }));

    expect(selectors.getWipErr(aside(s), 'topics').wip).toBe(false);
    expect(selectors.getTree(aside(s), 'topics', FN_TOPICS_MULTI)).toEqual([]);
  });

  describe('loadStats for the current filters', () => {
    const params = { content_type: ['CLIP'] };
    const select = (s, values) => s.dispatch(filtersActions.setFilterValueMulti('topics', FN_PERSON, values));
    const load   = (s, isPrepare = false) => s.dispatch(loadStats('topics', params, { isPrepare, countC: true }));

    it('asks nothing when no filter is selected: isPrepare got the same counts', async () => {
      server = mockServer([[/stats\//, { tags: { t1: 3 }, languages: {} }]]);
      const s = store();
      await load(s, true);
      const calls = server.calls.length;

      await load(s);

      expect(server.calls).toHaveLength(calls);
      expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(6);
    });

    it('asks again when a filter is selected, and when it is cleared', async () => {
      server = mockServer([
        [/stats\/.*person=p1/, { tags: { t1: 1 }, languages: {} }],
        [/stats\//, { tags: { t1: 3 }, languages: {} }]
      ]);
      const s = store();
      await load(s, true);

      select(s, ['p1']);
      await load(s);
      expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(1);

      select(s, []);
      await load(s);
      expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(6);
    });

    it.each(['cu_class', 'c_class'])('keeps the counts when %s answers an error, and asks again next time', async failing => {
      let down = false;
      server = mockServer([
        [new RegExp(`stats/${failing}`), () => (down ? reply(503, { error: 'busy' }) : { tags: { t1: 3 }, languages: { he: 2 } })],
        [/stats\//, { tags: { t1: 3 }, languages: { he: 2 } }]
      ]);
      const s = store();
      await load(s, true);

      down = true;
      select(s, ['p1']);
      // A person filter counts units only.
      failing === 'c_class' && select(s, []) && s.dispatch(filtersActions.setFilterValueMulti('topics', FN_LANGUAGES, ['he']));
      await load(s);
      expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(6);
      expect(statsOf(s, 'topics', FN_LANGUAGES, 'he')).toBe(4);
      expect(selectors.getWipErr(aside(s), 'topics').err).toBeTruthy();

      down = false;
      const calls = server.calls.length;
      await load(s);
      expect(server.calls.length).toBeGreaterThan(calls);
      expect(selectors.getWipErr(aside(s), 'topics').err).toBeNull();
    });

    it('keeps the languages counts when only their request fails', async () => {
      let down = false;
      server = mockServer([
        [/with_languages=true/, () => (down ? reply(503, {}) : { languages: { he: 2 } })],
        [/person=p1/, { tags: { t1: 1 } }],
        [/stats\//, { tags: { t1: 3 } }]
      ]);
      const s = store();
      await load(s, true);

      down = true;
      select(s, ['p1']);
      await load(s);

      expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(1);
      expect(statsOf(s, 'topics', FN_LANGUAGES, 'he')).toBe(4);
    });

    // A network error: Requests.get hands back undefined, not a response.
    it('keeps the counts when a request gets no answer', async () => {
      let down = false;
      server = mockServer([
        [/stats\/cu_class\?.*with_languages=false/, () => (down ? Promise.reject(new TypeError('network')) : { tags: { t1: 3 } })],
        [/stats\//, { languages: { he: 2 } }]
      ]);
      const s = store();
      await load(s, true);
      const before = statsOf(s, 'topics', FN_TOPICS_MULTI, 't1');

      down = true;
      select(s, ['p1']);
      await load(s);

      expect(before).toBeGreaterThan(0);
      expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(before);
      expect(selectors.getWipErr(aside(s), 'topics').err.message).toBe('Request got no answer');
    });

    it('keeps the languages counts when only their request gets no answer', async () => {
      let down = false;
      server = mockServer([
        [/with_languages=true/, () => (down ? Promise.reject(new TypeError('network')) : { languages: { he: 2 } })],
        [/person=p1/, { tags: { t1: 1 } }],
        [/stats\//, { tags: { t1: 3 } }]
      ]);
      const s = store();
      await load(s, true);

      down = true;
      select(s, ['p1']);
      await load(s);

      expect(statsOf(s, 'topics', FN_TOPICS_MULTI, 't1')).toBe(1);
      expect(statsOf(s, 'topics', FN_LANGUAGES, 'he')).toBe(4);
      expect(selectors.getWipErr(aside(s), 'topics').err.message).toBe('Request got no answer');
    });

    it('asks again after a failure', async () => {
      server = mockServer([[/stats\//, () => Promise.reject(new TypeError('network'))]]);
      const s = store();
      await load(s, true);
      const calls = server.calls.length;

      await load(s);

      expect(server.calls.length).toBeGreaterThan(calls);
    });
  });

  it('loadElasticStats keeps the latest request\'s answer', async () => {
    let releaseFirst;
    server = mockServer([
      [/q=first/, () => new Promise(r => (releaseFirst = () => r({ content_types: { a: 1 } })))],
      [/q=second/, { content_types: { b: 2 } }]
    ]);
    const s = store();

    const first = s.dispatch(loadElasticStats('search', 'first'));
    await s.dispatch(loadElasticStats('search', 'second'));
    releaseFirst();
    await first;

    expect(server.calls[0]).toContain('stats/search_class?q=first');
    expect(JSON.stringify(aside(s).search)).toContain('"b"');
    expect(JSON.stringify(aside(s).search)).not.toContain('"a"');
  });

  it('loadElasticStats keeps the counts when the answer is an error', async () => {
    server = mockServer([
      [/q=first/, { content_types: { a: 1 } }],
      [/q=second/, reply(503, {})]
    ]);
    const s = store();

    await s.dispatch(loadElasticStats('search', 'first'));
    await s.dispatch(loadElasticStats('search', 'second'));

    expect(JSON.stringify(aside(s).search)).toContain('"a"');
    expect(selectors.getWipErr(aside(s), 'search').err).toBeTruthy();
  });

  it('loadElasticStats keeps the counts when the request gets no answer', async () => {
    server = mockServer([
      [/q=first/, { content_types: { a: 1 } }],
      [/q=second/, () => Promise.reject(new TypeError('network'))]
    ]);
    const s = store();

    await s.dispatch(loadElasticStats('search', 'first'));
    await s.dispatch(loadElasticStats('search', 'second'));

    expect(JSON.stringify(aside(s).search)).toContain('"a"');
    expect(selectors.getWipErr(aside(s), 'search').err.message).toBe('Request got no answer');
  });

  it('loadCollectionsByCt keeps the collections and their unit counts for the current filters', async () => {
    server = mockServer([
      [/collections\?/, { collections: [fx.collection('c1'), fx.collection('c2')] }],
      [/stats\/cu_class\?/, { collections: { c1: 5, c2: 2 } }]
    ]);
    const s = store();
    s.dispatch(filtersActions.setFilterValueMulti('lessons', FN_PERSON, ['p1']));

    await s.dispatch(loadCollectionsByCt({ namespace: 'lessons', content_type: 'DAILY_LESSON' }));

    expect(server.calls[0]).toMatch(/collections\?.*content_type=DAILY_LESSON/);
    expect(server.calls[1]).toContain('person=p1');
    expect(server.calls[1]).toContain('with_collections=true');
    expect(server.calls[1]).toContain('collection=c1&collection=c2');
    expect(s.getState().mdb.cById.c2).toBeTruthy();
    expect(statsOf(s, 'lessons', FN_COLLECTION_MULTI, 'c1')).toBe(5);
  });
});
