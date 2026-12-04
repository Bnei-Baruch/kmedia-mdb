import React from 'react';
import { Provider } from 'react-redux';
import { ReduxRouter } from '@lagunovsky/redux-react-router';
import { HelmetProvider } from 'react-helmet-async';
import { createMemoryHistory } from 'history';
import { render } from '@testing-library/react';
import moment from 'moment';

import createStore from '../redux/createStore';
import { DeviceInfoContext } from '../helpers/app-contexts';

const deviceInfo = {
  isMobileDevice: false,
  deviceInfo    : { device: {}, os: {}, browser: {} },
  autoPlayAllowed: false,
  undefinedDevice: false
};

/**
 * Render a page with the app's real store (sagas + RTK Query) and providers.
 * Routing goes through ReduxRouter on the store's history, as in App.js, so
 * links, saga push() and state.router stay in step.
 * Pair with mockServer() for the network.
 */
export const renderPage = (ui, { path = '/en/', preloadedState, device = {} } = {}) => {
  // Importing locale files flips moment's global locale; pin it for stable text.
  moment.locale('en');
  const history = createMemoryHistory({ initialEntries: [path] });
  const store   = createStore(preloadedState, history);

  const utils = render(
    <Provider store={store}>
      <HelmetProvider>
        <DeviceInfoContext.Provider value={{ ...deviceInfo, ...device }}>
          <ReduxRouter history={history}>
            {ui}
          </ReduxRouter>
        </DeviceInfoContext.Provider>
      </HelmetProvider>
    </Provider>
  );

  return { ...utils, store, history };
};
