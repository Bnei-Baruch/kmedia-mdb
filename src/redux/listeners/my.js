import { replace } from '@lagunovsky/redux-react-router';

import { getQuery, stringify } from '../../helpers/url';
import { actions as myActions } from '../modules/my';

/** A personal list's page goes into the url (page 1 is no page param). */
export const startMyListeners = startListening => startListening({
  actionCreator: myActions.setPage,
  effect       : ({ payload: { pageNo } }, { dispatch, getState }) => {
    const query = { ...getQuery(getState().router.location), page: pageNo > 1 ? pageNo : null };

    const { state, hash } = (typeof window !== 'undefined') && window.location;
    dispatch(replace({ search: stringify(query), state, hash }));
  }
});
