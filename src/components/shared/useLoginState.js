import { useSyncExternalStore } from 'react';
import { useSelector } from 'react-redux';

import { selectors as authSelectors } from '../../redux/modules/auth';

const noSubscribe = () => () => {};

/**
 * true or false: whether a user is logged in. 'pending' in the server render and while hydrating
 * when the logged-in cookie is set: Keycloak has not answered yet, show the logged-in shape.
 */
const useLoginState = () => {
  const isClient = useSyncExternalStore(noSubscribe, () => true, () => false);
  return useSelector(state => authSelectors.getLoginState(state.auth, isClient));
};

export default useLoginState;
