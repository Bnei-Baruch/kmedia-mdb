import { setupListeners } from '@reduxjs/toolkit/query';
import { createBrowserHistory } from 'history';
import { setDayjsLocale } from '../../helpers/dayjs';
import { hydrateRoot } from 'react-dom/client';
import { getDeviceInfo } from '../../helpers/deviceInfo';
import { CreateAbTesting } from '../../helpers/ab-testing';
import ClientChronicles from '../../helpers/clientChronicles';
import { DEFAULT_UI_LANGUAGE } from '../../helpers/consts';
import { replayEarlyClick } from '../../helpers/earlyClick';
import { receiveSourcesTree } from '../../helpers/sourcesTree';
import { initializeI18n } from '../../helpers/i18nnext';
import { initKC } from '../../pkg/ksAdapter/adapter';
import logger from '../../logger/logger.js';
import { createStore } from '../../redux/createStore';
import { actions as authActions } from '../../redux/modules/auth';
import { actions as ssr } from '../../redux/modules/ssr';
import AppClient from './AppClient';
import { preloadRoute } from '../../route/routes';

const NAMESPACE = 'app-client';


async function buildApp(kcInfo = null) {
  const initialState = window.__data ? { ...window.__data } : {};
  if (kcInfo) {
    // Keeps the server's likelyLoggedIn: the hydrating render must match the server's.
    initialState.auth = { ...initialState.auth, ...kcInfo };
  }

  const history = createBrowserHistory();
  const store = createStore(initialState, history);
  setupListeners(store.dispatch);
  store.dispatch(ssr.hydrate());
  const sourcesReady = receiveSourcesTree(store.dispatch, window.__sources);

  const { initialLanguage, initialI18nStore } = window.__i18n || { initialLanguage: DEFAULT_UI_LANGUAGE, initialI18nStore: {} };
  setDayjsLocale(initialLanguage);

  const i18n = await initializeI18n(initialI18nStore, initialLanguage);
  const deviceInfo = getDeviceInfo();
  logger.log(NAMESPACE, 'buildApp', { deviceInfo, initialLanguage });

  const clientChronicles = new ClientChronicles(history, store);
  const abTesting = CreateAbTesting(clientChronicles.userId);
  clientChronicles.setAbTesting(abTesting);

  // Hydrate with the route's chunk already loaded — see lazyPreload in routes.jsx.
  await preloadRoute(window.location.pathname).catch(err => logger.error(NAMESPACE, 'preloadRoute', err));
  await sourcesReady;

  hydrateRoot(
    document.getElementById('root'),
    <AppClient
      i18n={i18n}
      store={store}
      history={history}
      deviceInfo={deviceInfo}
      clientChronicles={clientChronicles}
      abTesting={abTesting}
    />
  );
  replayEarlyClick();
  // The page works from here: Keycloak's check-sso is done (it may redirect before this) and React is in place.
  // The iOS e2e tests wait for it (e2e/ios/helpers.ts).
  window.__appReady = true;

  return store;
}

logger.log(NAMESPACE, 'init', { hasBot: !!window.__botKCInfo });

if (window.__botKCInfo) {
  // Bot: auth is already set by SSR — no KC call needed.
  buildApp();
} else {
  // Authenticated user: exchange KC auth code for token before hydrating.
  initKC()
    .then(kcInfo => buildApp(kcInfo).then(store => {
      store.dispatch(authActions.updateToken(kcInfo?.token ?? null));
    }))
    .catch(() => buildApp());
}
