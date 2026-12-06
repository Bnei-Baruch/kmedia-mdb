import React, { useState } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { createMemoryHistory } from 'history';

import Recommended from '../components/Pages/WithPlayer/widgets/Recommended/Main/Recommended';
import { CHRONICLES_RECOMMEND } from '../redux/modules/chronicles';
import { actions as mdbActions } from '../redux/modules/mdb';
import { skipPlayedUnit } from '../redux/modules/recommended';
import { createStore } from '../redux/createStore';
import { AbTestingContext } from '../helpers/app-contexts';
import { mockServer, recordBodies } from '../testing/server';
import { renderPage } from '../testing/renderPage';
import * as fx from '../testing/fixtures';

const routes = () => [
  [/feed\.test\/recommend/, { feeds: [[{ uid: 'r1', content_type: 'LESSON_PART' }]] }],
  [/content_units\?/, { content_units: [fx.unit('r1', { name: 'A recommended talk' })], total: 1 }],
  [/feed\.test\/views/, { views: [3] }]
];

// The page's unit is in mdb, and the player is playing unit "played".
const preloaded = () => {
  const store = createStore(undefined, createMemoryHistory());
  store.dispatch(mdbActions.receiveContentUnits([fx.unit('cu0')]));
  const state = JSON.parse(JSON.stringify(store.getState()));
  delete state.router;
  state.playlist.info = { ...state.playlist.info, cuId: 'played' };
  return state;
};

// No experiment: the default variant.
const abTesting = { getVariant: () => '' };
const widget    = props => (
  <AbTestingContext.Provider value={abTesting}>
    <Recommended cuId="cu0" filterOutUnits={[{ id: 'onPage' }]} {...props}/>
  </AbTestingContext.Provider>
);

describe('Recommended widget', () => {
  let server;
  afterEach(() => server.close());

  it('shows the recommendations, skipping played units and the page units', async () => {
    server       = mockServer(routes());
    const bodies = recordBodies(/feed\.test\/recommend/);
    const state  = preloaded();
    const probe  = createStore(state, createMemoryHistory());
    probe.dispatch(skipPlayedUnit());
    const withPlayed = JSON.parse(JSON.stringify(probe.getState()));
    delete withPlayed.router;

    const { store } = renderPage(widget(), { preloadedState: withPlayed });

    expect(await screen.findByText('A recommended talk')).toBeTruthy();
    expect(bodies).toHaveLength(1);
    expect(bodies[0].options.recommend.uid).toBe('cu0');
    expect(bodies[0].options.skip_uids).toEqual(['played', 'onPage']);
    expect(store.getState().chronicles.lastAction.type).toBe(CHRONICLES_RECOMMEND);
    expect(store.getState().chronicles.lastAction.payload.feeds.default[0].uid).toBe('r1');
  });

  // The saga read the skip list when the unit changed only.
  it('playing a unit does not ask again', async () => {
    server       = mockServer(routes());
    const bodies = recordBodies(/feed\.test\/recommend/);
    const { store } = renderPage(widget(), { preloadedState: preloaded() });
    await screen.findByText('A recommended talk');

    act(() => {
      store.dispatch(skipPlayedUnit());
    });

    await new Promise(r => setTimeout(r, 50));
    expect(store.getState().recommended.skipUids).toEqual(['played']);
    expect(bodies).toHaveLength(1);
  });

  // Each mount asks (and logs) again, as the saga did.
  it('asks again when shown again', async () => {
    server       = mockServer(routes());
    const bodies = recordBodies(/feed\.test\/recommend/);
    const Toggle = () => {
      const [show, setShow] = useState(true);
      return (
        <>
          <button onClick={() => setShow(x => !x)}>toggle</button>
          {show && widget()}
        </>
      );
    };

    const { store } = renderPage(<Toggle/>, { preloadedState: preloaded() });
    await screen.findByText('A recommended talk');
    const before = store.getState().chronicles.actionsCount;

    fireEvent.click(screen.getByText('toggle'));
    fireEvent.click(screen.getByText('toggle'));

    await waitFor(() => expect(bodies).toHaveLength(2));
    await waitFor(() => expect(store.getState().chronicles.actionsCount).toBe(before + 1));
  });
});
