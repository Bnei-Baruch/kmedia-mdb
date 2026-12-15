import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useSearchParams } from 'react-router-dom';

import { actions, buildPlaylist, buildSingleMediaPlaylist } from '../../../redux/modules/playlist';
import { loadUnit } from '../../../redux/modules/mdb';
import Helmets from '../../shared/Helmets';
import {
  mdbGetErrorsSelector,
  mdbGetFullUnitFetchedSelector,
  playlistGetInfoSelector,
  mdbGetWipFn,
  mdbGetDenormContentUnitSelector
} from '../../../redux/selectors';

const BuildPlaylistByUnit = ({ cts }) => {
  const { id }         = useParams();
  const [searchParams] = useSearchParams();

  const { id: prevCuId, cId: prevCId, cuId: builtCuId, isSingleMedia, wip } = useSelector(playlistGetInfoSelector);

  const unit    = useSelector(state => mdbGetDenormContentUnitSelector(state, id));
  const fetched = useSelector(mdbGetFullUnitFetchedSelector)[id];
  const wipCU   = useSelector(mdbGetWipFn).units[id];
  const errCU   = useSelector(mdbGetErrorsSelector).units[id];

  const cs          = (unit && Object.values(unit.collections)) || [];
  const { id: cId } = cs.find(c => c.id === (searchParams.get('c') || prevCId))
  || cs.find(c => cts.includes(c.content_type))
  || false;

  const dispatch = useDispatch();

  useEffect(() => {
    if (!wipCU && !errCU && !fetched) {
      dispatch(loadUnit(id));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errCU, wipCU, fetched, id]);

  useEffect(() => {
    if (wip || !fetched) return;
    if (!cId) {
      // A unit without a collection of these types (or any at all): built
      // once. Each build changes the info this effect depends on, so without
      // the check it rebuilt forever and the page hung.
      if (!isSingleMedia || builtCuId !== id) {
        dispatch(buildSingleMediaPlaylist(id));
      }
    } else if (cId !== prevCId) {
      dispatch(buildPlaylist(cId, id));
    } else if (id && prevCuId !== id) {
      dispatch(actions.select({ id, cuId: id }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cId, id, prevCuId, builtCuId, isSingleMedia, wip, fetched, dispatch]);

  return <Helmets.AVUnit id={id} />;
};

export default BuildPlaylistByUnit;
