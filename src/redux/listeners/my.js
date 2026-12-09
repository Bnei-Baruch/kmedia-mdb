import { getQuery, toSearch } from '../../helpers/url';
import { actions as myActions } from '../modules/my';

/** A personal list's page goes into the url (page 1 is no page param). */
export const startMyListeners = startListening => startListening({
  actionCreator: myActions.setPage,
  effect       : ({ payload: { pageNo } }, { extra: { history } }) => {
    const { location } = history;
    const query        = { ...getQuery(location), page: pageNo > 1 ? pageNo : null };

    history.replace({ search: toSearch(query), hash: location.hash }, location.state);
  }
});
