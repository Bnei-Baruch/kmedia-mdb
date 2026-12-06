import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { MY_NAMESPACE_HISTORY } from '../../helpers/consts';
import { actions as myActions } from '../../redux/modules/my';
import { selectors as authSelectors } from '../../redux/modules/auth';

/**
 * Loads the user's watch history of a section page's units (the sectionList
 * result's historyUids). In an effect, so also when the page reuses the
 * server's result (the server has no token), and again when the token comes
 * (a login after the page is up).
 */
export const useSectionHistory = data => {
  const dispatch = useDispatch();
  const token    = useSelector(state => authSelectors.getToken(state.auth));
  const uids     = data?.historyUids;

  useEffect(() => {
    if (uids) {
      dispatch(myActions.fetch(MY_NAMESPACE_HISTORY, { cu_uids: uids, page_size: uids.length }));
    }
  }, [uids, token, dispatch]);
};
