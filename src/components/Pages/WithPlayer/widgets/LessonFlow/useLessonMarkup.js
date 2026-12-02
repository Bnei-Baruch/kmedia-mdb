import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { actions } from '../../../../../redux/modules/assets';
import {
  assetsGetMarkupByIdSelector,
  mdbGetDenormContentUnitSelector,
  playlistGetInfoSelector
} from '../../../../../redux/selectors';
import { UNIT_LESSONS_TYPE } from '../../../../../helpers/consts';
import { getChapters } from './helper';
import useLessonAnnotations from './useLessonAnnotations';

/**
 * Markup (chapters / paragraph timings) of the current content unit, with its annotations (clips, drawings) in
 * `annotations` (null if none). Fetched once per lesson unit; returns null while loading or when the lesson has
 * neither (404 / error) — callers then render the page unchanged. A lesson with annotations and no markup gets one
 * without chapters (`chapters: []`, `annotationsOnly: true`).
 */
const useLessonMarkup = () => {
  const { cuId } = useSelector(playlistGetInfoSelector);
  const unit     = useSelector(state => mdbGetDenormContentUnitSelector(state, cuId));
  const byId     = useSelector(assetsGetMarkupByIdSelector);
  const dispatch = useDispatch();

  const isLesson = UNIT_LESSONS_TYPE.includes(unit?.content_type);
  const entry    = cuId ? byId[cuId] : undefined;

  useEffect(() => {
    if (cuId && isLesson && !entry) dispatch(actions.fetchMarkup(cuId));
  }, [cuId, isLesson, entry, dispatch]);

  const annotations = useLessonAnnotations();

  const data = isLesson ? entry?.data : null;
  return useMemo(() => {
    const chapters = getChapters(data);
    if (data && chapters.length > 0) return { ...data, chapters, annotations };
    if (annotations) return { uid: cuId, chapters: [], paragraphs: [], annotations, annotationsOnly: true };
    return null;
  }, [data, annotations, cuId]);
};

export default useLessonMarkup;
