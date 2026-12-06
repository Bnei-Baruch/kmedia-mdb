import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectors as assets, loadDoc2html } from '../../../../redux/modules/assets';
import { getWipErr } from '../../../shared/WipErr/WipErr';
import { textPageGetFileSelector } from '../../../../redux/selectors';

export const useTextContent = () => {
  const { id, isPdf }      = useSelector(textPageGetFileSelector) || false;
  const { wip, err, data } = useSelector(state => assets.getDoc2htmlById(state.assets))[id] || false;

  const dispatch  = useDispatch();
  const needFetch = !isPdf && !wip && !err && !data;

  useEffect(() => {
    needFetch && dispatch(loadDoc2html(id));
  }, [id, needFetch, dispatch]);

  const wipErr = getWipErr(wip || !id, err);
  return wipErr;
};

