import { waitFor } from '@testing-library/react';
import { createMemoryHistory, createPath } from 'history';

import { createStore } from '../createStore';
import { actions as authActions } from './auth';
import { actions as myActions, addMy, editMy, loadMy, loadMyOne, loadReactionsCount, removeMy } from './my';
import {
  MY_NAMESPACE_BOOKMARKS,
  MY_NAMESPACE_FOLDERS,
  MY_NAMESPACE_HISTORY,
  MY_NAMESPACE_PLAYLISTS,
  MY_NAMESPACE_REACTIONS,
  MY_NAMESPACE_SUBSCRIPTIONS
} from '../../helpers/consts';
import { mockServer, reply } from '../../testing/server';
import * as fx from '../../testing/fixtures';
import { selectors as recommended } from './recommended';
import { actions as mdbActions } from './mdb';

const MY = 'http://personal.test/rest/';

const store = (token = 'tkn', history = createMemoryHistory()) => {
  const s = createStore(undefined, history);
  s.dispatch(authActions.updateToken(token));
  return s;
};

const my = (s, ns) => s.getState().my[ns];

describe('my thunks', () => {
  let server;
  // Failed requests are logged.
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => server.close());

  it('loadMy keeps a page of history and loads the units it points to', async () => {
    server = mockServer([
      [/rest\/history\?/, { items: [{ id: 1, content_unit_uid: 'u1' }, { id: 2, content_unit_uid: 'u2' }], total: 9 }],
      [/content_units\?/, { content_units: [fx.unit('u1'), fx.unit('u2')] }],
      [/views/, { views: [5, 6] }]
    ]);
    const s = store();

    await s.dispatch(loadMy(MY_NAMESPACE_HISTORY, { page_no: 2, page_size: 20 }));

    expect(server.calls[0]).toBe(`${MY}history?page_no=2&page_size=20`);
    expect(server.calls[1]).toMatch(/content_units\?.*id=u1&id=u2/);
    expect(my(s, MY_NAMESPACE_HISTORY)).toMatchObject({ keys: [1, 2], total: 9, wip: false, errors: false, fetched: true });
    expect(s.getState().mdb.cuById.u2).toBeTruthy();
  });

  it('loadMy asks bookmarks units with derivations and subscriptions collections; known ones are skipped', async () => {
    server = mockServer([
      [/rest\/bookmarks\?/, { items: [{ id: 1, subject_uid: 'u1' }] }],
      [/rest\/subscriptions\?/, { items: [{ id: 3, collection_uid: 'c1' }, { id: 4, content_type: 'CLIP' }] }],
      [/content_units\?/, { content_units: [fx.unit('u1')] }],
      [/collections\?/, { collections: [fx.collection('c1')] }]
    ]);
    const s = store();

    await s.dispatch(loadMy(MY_NAMESPACE_BOOKMARKS, {}));
    expect(server.calls.find(u => u.includes('content_units'))).toContain('with_derivations=true');

    await s.dispatch(loadMy(MY_NAMESPACE_SUBSCRIPTIONS, {}));
    expect(server.calls.filter(u => u.includes('collections?'))).toHaveLength(1);
    expect(my(s, MY_NAMESPACE_SUBSCRIPTIONS).keys).toEqual(['c1_undefined', 'undefined_CLIP']);

    await s.dispatch(loadMy(MY_NAMESPACE_BOOKMARKS, {}));
    expect(server.calls.filter(u => u.includes('content_units'))).toHaveLength(1);
  });

  it('addToList: false keeps the list and adds the items by key', async () => {
    const like = { kind: 'like', subject_type: 'LESSON_PART', subject_uid: 'u9' };
    server     = mockServer([[/rest\/reactions\?/, { items: [like] }], [/content_units\?/, { content_units: [] }]]);
    const s    = store();

    await s.dispatch(loadMy(MY_NAMESPACE_REACTIONS, { addToList: false, subject_uid: 'u9' }));

    expect(server.calls[0]).toBe(`${MY}reactions?subject_uid=u9`);
    expect(my(s, MY_NAMESPACE_REACTIONS).keys).toEqual([]);
    expect(my(s, MY_NAMESPACE_REACTIONS).byKey.like_LESSON_PART_u9).toEqual(like);
  });

  it('loadMy marks a failure; without a token the list is empty and nothing is asked', async () => {
    server = mockServer([[/rest\/history\?/, () => reply(500, {})]]);

    const s = store();
    await s.dispatch(loadMy(MY_NAMESPACE_HISTORY, {}));
    expect(my(s, MY_NAMESPACE_HISTORY)).toMatchObject({ wip: false, errors: { status: 500 } });

    const anon = store(null);
    await anon.dispatch(loadMy(MY_NAMESPACE_HISTORY, {}));
    expect(my(anon, MY_NAMESPACE_HISTORY)).toMatchObject({ keys: [], wip: false, errors: false });
    expect(server.calls).toHaveLength(1);
  });

  it('loadMyOne keeps a playlist and loads its units with files', async () => {
    server = mockServer([
      [/rest\/playlists\/5\?/, { id: 5, name: 'p', items: [{ id: 1, content_unit_uid: 'u1' }] }],
      [/content_units\?/, { content_units: [fx.unit('u1')] }]
    ]);
    const s = store();

    await s.dispatch(loadMyOne(MY_NAMESPACE_PLAYLISTS, { id: 5 }));

    expect(server.calls[1]).toContain('with_files=true');
    expect(my(s, MY_NAMESPACE_PLAYLISTS).byKey[5].name).toBe('p');
    expect(my(s, MY_NAMESPACE_PLAYLISTS).wip).toBe(false);
  });

  it('loadMyOne gets the views of the playlist\'s units', async () => {
    server = mockServer([
      [/rest\/playlists\/5\?/, { id: 5, name: 'p', items: [{ id: 1, content_unit_uid: 'u1' }, { id: 2, content_unit_uid: 'u2' }] }],
      [/content_units\?/, { content_units: [fx.unit('u1'), fx.unit('u2')] }],
      [/views/, { views: [5, 6] }]
    ]);
    const s = store();

    await s.dispatch(loadMyOne(MY_NAMESPACE_PLAYLISTS, { id: 5 }));

    expect(recommended.getViews(s.getState().recommended, 'u2')).toBe(6);
  });

  // The units came with another page; their views did not.
  it('loadMy gets the views of units already loaded', async () => {
    server = mockServer([
      [/rest\/history\?/, { items: [{ id: 1, content_unit_uid: 'u1' }] }],
      [/views/, { views: [7] }]
    ]);
    const s = store();
    s.dispatch(mdbActions.receiveContentUnits([fx.unit('u1')]));

    await s.dispatch(loadMy(MY_NAMESPACE_HISTORY, {}));

    expect(server.calls.some(u => u.includes('content_units'))).toBe(false);
    expect(recommended.getViews(s.getState().recommended, 'u1')).toBe(7);
  });

  it('loadMyOne keeps the status of a failure', async () => {
    server  = mockServer([[/rest\/playlists\/5\?/, () => reply(404, {})]]);
    const s = store();

    await s.dispatch(loadMyOne(MY_NAMESPACE_PLAYLISTS, { id: 5 }));

    expect(my(s, MY_NAMESPACE_PLAYLISTS)).toMatchObject({ wip: false, errors: { status: 404 } });
  });

  it('an answer without a total counts as zero', async () => {
    server  = mockServer([[/rest\/reactions\?/, {}]]);
    const s = store();

    await s.dispatch(loadMy(MY_NAMESPACE_REACTIONS, {}));

    expect(my(s, MY_NAMESPACE_REACTIONS)).toMatchObject({ keys: [], total: 0, fetched: true });
  });

  it('add, edit and remove a folder', async () => {
    let answer = { id: 7, name: 'new' };
    server     = mockServer([[/rest\/folders(\/7)?$/, () => answer]]);
    const s    = store();
    const key  = `${MY_NAMESPACE_FOLDERS}_7`;

    await s.dispatch(addMy(MY_NAMESPACE_FOLDERS, { name: 'new' }));
    expect(my(s, MY_NAMESPACE_FOLDERS).keys).toEqual([key]);

    answer = { id: 7, name: 'renamed' };
    await s.dispatch(editMy(MY_NAMESPACE_FOLDERS, { id: 7, name: 'renamed' }));
    expect(my(s, MY_NAMESPACE_FOLDERS).byKey[key].name).toBe('renamed');

    answer = undefined;
    await s.dispatch(removeMy(MY_NAMESPACE_FOLDERS, { id: 7, key }));
    expect(my(s, MY_NAMESPACE_FOLDERS).keys).toEqual([]);

    expect(server.calls).toEqual([`${MY}folders`, `${MY}folders/7`, `${MY}folders/7`]);
  });

  it('a failed remove keeps the item', async () => {
    let fail = false;
    server   = mockServer([[/rest\/folders(\/7)?$/, () => (fail ? reply(500, {}) : { id: 7, name: 'f' })]]);
    const s  = store();
    const key = `${MY_NAMESPACE_FOLDERS}_7`;
    await s.dispatch(addMy(MY_NAMESPACE_FOLDERS, { name: 'f' }));

    fail = true;
    await s.dispatch(removeMy(MY_NAMESPACE_FOLDERS, { id: 7, key }));

    expect(my(s, MY_NAMESPACE_FOLDERS).keys).toEqual([key]);
  });

  it('removing playlist items keeps the playlist the server gives back', async () => {
    server = mockServer([
      [/rest\/playlists\/5\?/, { id: 5, items: [{ id: 1 }, { id: 2 }] }],
      [/rest\/playlists\/5\/remove_items$/, { id: 5, items: [{ id: 2 }] }]
    ]);
    const s = store();
    await s.dispatch(loadMyOne(MY_NAMESPACE_PLAYLISTS, { id: 5 }));

    await s.dispatch(removeMy(MY_NAMESPACE_PLAYLISTS, { id: 5, ids: [1], changeItems: true }));

    expect(my(s, MY_NAMESPACE_PLAYLISTS).byKey[5].items).toEqual([{ id: 2 }]);
  });

  it('loadReactionsCount keeps counts by reaction key, without a token', async () => {
    server = mockServer([[/reaction_count\?/, [{ kind: 'like', subject_type: 'LESSON_PART', subject_uid: 'u1', total: 4 }]]]);
    const s = store(null);

    await s.dispatch(loadReactionsCount({ uids: ['u1'], type: 'LESSON_PART' }));

    expect(s.getState().my.reactionsCount.like_LESSON_PART_u1).toBe(4);
  });
});

describe('my listeners', () => {
  it('setPage puts the page in the url; page 1 drops it', async () => {
    const history = createMemoryHistory({ initialEntries: ['/en/personal/history?x=1'] });
    const s       = store('tkn', history);

    s.dispatch(myActions.setPage(MY_NAMESPACE_HISTORY, 3));
    await waitFor(() => expect(createPath(history.location)).toBe('/en/personal/history?x=1&page=3'));
    expect(s.getState().my[MY_NAMESPACE_HISTORY].pageNo).toBe(3);

    s.dispatch(myActions.setPage(MY_NAMESPACE_HISTORY, 1));
    await waitFor(() => expect(createPath(history.location)).toBe('/en/personal/history?x=1'));
  });
});
