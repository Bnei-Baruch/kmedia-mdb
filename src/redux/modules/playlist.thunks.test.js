import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import { actions as authActions } from './auth';
import { loadMy } from './my';
import { actions as settingsActions } from './settings';
import { buildMyPlaylist, buildPlaylist, buildSingleMediaPlaylist, loadMoreItems } from './playlist';
import { MY_NAMESPACE_PLAYLISTS } from '../../helpers/consts';
import { mockServer, reply } from '../../testing/server';
import * as fx from '../../testing/fixtures';

const store = (path = '/en/lessons/cu/u0') => {
  const s = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
  s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));
  return s;
};

const playlist = s => s.getState().playlist;
const video    = id => [{ id: `f${id}`, name: `${id}.mp4`, type: 'video', mimetype: 'video/mp4', language: 'en', video_size: 'nHD' }];
const unit     = (id, extra) => fx.unit(id, { files: video(id), ...extra });
const units    = n => Array.from({ length: n }, (_, i) => unit(`u${i}`));
const idsOf    = url => [...url.matchAll(/[?&]id=([^&]+)/g)].map(m => m[1]);

describe('playlist thunks', () => {
  let server;
  // Failed requests (views, labels) are logged.
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => server.close());

  it('itemById holds only the items, by id', async () => {
    server = mockServer([
      [/collections\/c1\?/, fx.collection('c1', { content_units: units(3) })],
      [/content_units\?/, { content_units: units(3) }],
      [/labels\?/, { labels: [] }]
    ]);
    const s = store();

    await s.dispatch(buildPlaylist('c1', 'u1'));

    expect(Object.keys(playlist(s).itemById).sort()).toEqual(['u0', 'u1', 'u2']);
  });

  it('an older build answering last does not overwrite a newer one', async () => {
    const later = body => () => new Promise(r => setTimeout(() => r(body), 30));
    server      = mockServer([
      [/collections\/c1\?/, later(fx.collection('c1', { content_units: units(2) }))],
      [/collections\/c2\?/, fx.collection('c2', { content_units: [unit('v0')] })],
      [/content_units\?/, { content_units: units(2) }],
      [/labels\?/, { labels: [] }]
    ]);
    const s = store();

    const first = s.dispatch(buildPlaylist('c1', 'u0'));
    // A content languages change resets info (wip) mid-build, so another build can start.
    s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['he'] }));
    await s.dispatch(buildPlaylist('c2', 'v0'));
    await first;

    expect(playlist(s).info).toMatchObject({ cId: 'c2', cuId: 'v0' });
    expect(playlist(s).playlist.map(x => x.id)).toEqual(['v0']);
  });

  it('buildPlaylist loads the collection and starts at the given unit', async () => {
    server = mockServer([
      [/collections\/c1\?/, fx.collection('c1', { content_units: units(3) })],
      [/content_units\?/, { content_units: units(3) }],
      [/labels\?/, { labels: [] }]
    ]);
    const s = store();

    await s.dispatch(buildPlaylist('c1', 'u1'));

    expect(playlist(s).info).toMatchObject({ cId: 'c1', cuId: 'u1', id: 'u1', isReady: true, wip: false });
    expect(playlist(s).playlist.map(x => x.id)).toEqual(['u0', 'u1', 'u2']);
    expect(server.calls.find(u => u.includes('content_units?'))).toContain('with_files=true');
    expect(server.calls.find(u => u.includes('labels?'))).toContain('content_unit=u1');
  });

  it('buildPlaylist without a unit starts at the part in the url', async () => {
    server = mockServer([
      [/collections\/c1\?/, fx.collection('c1', { content_units: units(3) })],
      [/content_units\?/, { content_units: units(3) }],
      [/labels\?/, { labels: [] }]
    ]);
    const s = store('/en/lessons/daily/c/c1?ap=2');

    await s.dispatch(buildPlaylist('c1'));

    expect(playlist(s).info.cuId).toBe('u2');
  });

  it('loadMoreItems asks only the next page\'s units not loaded yet', async () => {
    const all = units(80);
    server    = mockServer([
      [/collections\/c1\?/, fx.collection('c1', { content_units: all })],
      [/content_units\?/, url => ({ content_units: all.filter(u => idsOf(url).includes(u.id)) })],
      [/labels\?/, { labels: [] }]
    ]);
    const s = store();
    await s.dispatch(buildPlaylist('c1', 'u0'));
    expect(playlist(s).fetched).toEqual({ from: 0, to: 25 });

    await s.dispatch(loadMoreItems(1));

    const asked = idsOf(server.calls.filter(u => u.includes('content_units?')).pop());
    expect(asked[0]).toBe('u26');
    expect(asked).toHaveLength(49);
    expect(asked.pop()).toBe('u74');
    expect(playlist(s).fetched).toEqual({ from: 0, to: 75 });
    expect(playlist(s).itemById.u60).toBeTruthy();
  });

  it('buildSingleMediaPlaylist loads the unit and plays it alone', async () => {
    server = mockServer([
      [/content_units\/u1\?/, unit('u1', { collections: { c9: fx.collection('c9') } })],
      [/labels\?/, { labels: [] }]
    ]);
    const s = store();

    await s.dispatch(buildSingleMediaPlaylist('u1'));

    expect(playlist(s).info).toMatchObject({ cuId: 'u1', isSingleMedia: true, isReady: true });
    expect(playlist(s).itemById.u1.preImageUrl).toContain('logos/collections/');
  });

  it('buildMyPlaylist gives each item an id by position; without a token it asks nothing', async () => {
    server = mockServer([
      [/rest\/playlists\/5\?/, { id: 5, name: 'Mine', items: [{ content_unit_uid: 'u1' }, { content_unit_uid: 'u1' }] }],
      [/content_units\?/, { content_units: [unit('u1')] }],
      [/labels\?/, { labels: [] }]
    ]);

    const anon = store('/en/personal/playlists/5');
    await anon.dispatch(buildMyPlaylist('5'));
    expect(server.calls).toEqual([]);

    const s = store('/en/personal/playlists/5?ap=1');
    s.dispatch(authActions.updateToken('tkn'));
    await s.dispatch(buildMyPlaylist('5'));

    expect(playlist(s).playlist.map(x => x.id)).toEqual(['u1_0', 'u1_1']);
    expect(playlist(s).info).toMatchObject({ id: 'u1_1', cuId: 'u1', name: 'Mine', isMy: true, baseLink: '/playlists/5' });
  });

  describe('buildMyPlaylist of a playlist known from the list, which has no items', () => {
    const build = async answer => {
      server = mockServer([
        [/rest\/playlists\?/, { total: 1, items: [{ id: 5, name: 'Mine', total_items: 1, items: null }] }],
        [/rest\/playlists\/5\?/, answer],
        [/content_units\?/, { content_units: [unit('u1')] }],
        [/labels\?/, { labels: [] }]
      ]);
      const s = store('/en/playlists/5');
      s.dispatch(authActions.updateToken('tkn'));
      await s.dispatch(loadMy(MY_NAMESPACE_PLAYLISTS, {}));
      await s.dispatch(buildMyPlaylist('5'));
      return s;
    };

    it('loads its items', async () => {
      const s = await build({ id: 5, name: 'Mine', items: [{ content_unit_uid: 'u1' }] });

      expect(playlist(s).info).toMatchObject({ pId: '5', cuId: 'u1', isReady: true });
      expect(playlist(s).playlist.map(x => x.id)).toEqual(['u1_0']);
    });

    it('a failure is an error, not an empty playlist', async () => {
      const s = await build(reply(500, {}));

      expect(playlist(s).info).toMatchObject({ pId: '5', isReady: false, wip: false, err: { status: 500 } });
    });
  });

  it.each([
    ['a missing playlist', '5', [/rest\/playlists\/5\?/, reply(404, {})], { status: 404 }],
    ['an empty playlist', '5', [/rest\/playlists\/5\?/, { id: 5, name: 'Mine' }], null],
    ['no likes', 'reactions', [/rest\/reactions\?/, {}], null],
    ['likes that did not load', 'reactions', [/rest\/reactions\?/, reply(500, {})], { status: 500 }]
  ])('buildMyPlaylist ends with nothing to play: %s', async (_, pId, route, err) => {
    server  = mockServer([route]);
    const s = store(`/en/playlists/${pId}`);
    s.dispatch(authActions.updateToken('tkn'));

    await s.dispatch(buildMyPlaylist(pId));

    expect(playlist(s).info).toMatchObject({ pId, isReady: false, wip: false });
    if (err) expect(playlist(s).info.err).toMatchObject(err);
    else expect(playlist(s).info.err).toBeNull();
    expect(playlist(s).playlist).toEqual([]);
    expect(server.calls).toHaveLength(1);
  });
});
