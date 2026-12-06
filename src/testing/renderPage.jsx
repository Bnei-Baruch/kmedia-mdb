import { Provider } from 'react-redux';
import { ReduxRouter } from '@lagunovsky/redux-react-router';
import { HelmetProvider } from 'react-helmet-async';
import { createMemoryHistory } from 'history';
import { render } from '@testing-library/react';

import { createStore } from '../redux/createStore';
import dayjs from '../helpers/dayjs';
import { DeviceInfoContext } from '../helpers/app-contexts';

const deviceInfo = {
  isMobileDevice: false,
  deviceInfo    : { device: {}, os: {}, browser: {} },
  autoPlayAllowed: false,
  undefinedDevice: false
};

/**
 * Render a page with the app's real store (thunks, listeners, RTK Query) and providers.
 * Routing goes through ReduxRouter on the store's history, as in App.js, so
 * links, push() and state.router stay in step.
 * Pair with mockServer() for the network.
 */
export const renderPage = (ui, { path = '/en/', preloadedState, device = {} } = {}) => {
  // A test that changes the language changes dayjs' global locale; pin it for stable text.
  dayjs.locale('en');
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
