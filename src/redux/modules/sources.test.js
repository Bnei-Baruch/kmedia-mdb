import reducer, { actions, groupRabash, selectors } from './sources';

const leaf = (id, parent_id, name = id) => ({ id, parent_id, name, children: [] });

// A tree with RABASH's articles and letters, from which the "Group Articles" collection is built
const tree = () => [
  {
    id: 'rb', name: 'Rabash', children: [
      { id: 'rQ6sIUZK', parent_id: 'rb', name: 'Articles', children: groupRabash.slice(0, 20).map(id => leaf(id, 'rQ6sIUZK')) },
      { id: 'b8SHlrfH', parent_id: 'rb', name: 'Letters', children: groupRabash.slice(20).map(id => leaf(id, 'b8SHlrfH')) },
    ]
  },
  { id: 'bs', name: 'Baal HaSulam', children: [{ id: 'z2', parent_id: 'bs', name: 'B', children: [] }, { id: 'z1', parent_id: 'bs', name: 'A', children: [] }] },
];

const load = (uiLang = 'en') => reducer(undefined, actions.receiveSources({ sources: tree(), uiLang }));
const sel  = state => state; // the slice's selectors take the slice state

describe('sources slice', () => {
  it('normalizes the tree once, in book order, with children as ids', () => {
    const state = load();
    expect(Object.keys(state).sort()).toEqual(['byId', 'loaded', 'roots', 'uiLang']);
    expect(state.uiLang).toBe('en');
    expect(state.roots).toEqual(['rb', 'bs']);
    expect(state.byId.bs.children).toEqual(['z2', 'z1']);
    expect(selectors.areSourcesLoaded(sel(state))).toBe(true);
  });

  it('adds the Group Articles collection under RABASH', () => {
    const state = load('he');
    expect(state.byId.grRABASH.name).toBe('מאמרי החברה');
    expect(state.byId.grRABASH.children).toHaveLength(groupRabash.length);
    expect(state.byId[`gr-${groupRabash[0]}`].parent_id).toBe('grRABASH');
  });

  it('looks sources and their paths up', () => {
    const state = load();
    expect(selectors.getSourceById(sel(state))('z1').name).toBe('A');
    expect(selectors.getPathByID(sel(state))('z1').map(s => s.id)).toEqual(['bs', 'z1']);
  });

  it('takes the tree the server built as it is', () => {
    const { byId, roots } = load('he');
    const state = reducer(undefined, actions.hydrateSources({ byId, roots, uiLang: 'he' }));
    expect(state).toEqual(load('he'));
  });
});
