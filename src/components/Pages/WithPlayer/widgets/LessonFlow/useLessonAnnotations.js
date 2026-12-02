import { useCallback, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { actions } from '../../../../../redux/modules/assets';
import { actions as mdbActions } from '../../../../../redux/modules/mdb';
import {
  assetsGetAnnotationsByIdSelector,
  assetsNestedGetZipByIdSelector,
  mdbGetDenormContentUnitSelector,
  mdbGetErrorsSelector,
  mdbGetWipFn,
  mdbLatestUnitsSelector,
  playlistGetInfoSelector,
  settingsGetUILangSelector
} from '../../../../../redux/selectors';
import { assetUrl } from '../../../../../helpers/Api';
import { UNIT_LESSONS_TYPE } from '../../../../../helpers/consts';
import { normalizeAnnotations, zipUIDs } from './annotations';

const NONE = [];

/**
 * Clips and drawings of the current lesson unit (archive-stt), fetched once per lesson; null while loading or when
 * there are none. Also loads what they show: the clips' units (title, link) and the drawings' zip indexes (images).
 *   {clips, drawings, clipUnit(uid) -> unit | undefined, clipTitle(clip) -> string, clipText(clip) -> string | null,
 *    imageUrl({file_uid, name}) -> url | null}
 */
const useLessonAnnotations = () => {
  const { cuId } = useSelector(playlistGetInfoSelector);
  const unit     = useSelector(state => mdbGetDenormContentUnitSelector(state, cuId));
  const byId     = useSelector(assetsGetAnnotationsByIdSelector);
  const dispatch = useDispatch();

  const isLesson = UNIT_LESSONS_TYPE.includes(unit?.content_type);
  const entry    = cuId ? byId[cuId] : undefined;

  useEffect(() => {
    if (cuId && isLesson && !entry) dispatch(actions.fetchAnnotations(cuId));
  }, [cuId, isLesson, entry, dispatch]);

  const data = isLesson ? entry?.data : null;
  const norm = useMemo(() => normalizeAnnotations(data), [data]);

  // the clips' content units: title, duration, link
  const clipUIDs = useMemo(() => norm?.clips.map(c => c.uid).filter(Boolean) || NONE, [norm]);
  const units    = useSelector(state => mdbLatestUnitsSelector(state, clipUIDs));
  const wip      = useSelector(mdbGetWipFn).units || {};
  const errors   = useSelector(mdbGetErrorsSelector).units || {};
  const missing  = clipUIDs.filter((uid, i) => !units[i] && !wip[uid] && !errors[uid]);
  const missKey  = missing.join(',');

  useEffect(() => {
    if (missKey) dispatch(mdbActions.fetchUnitsByIDs({ id: missKey.split(',') }));
  }, [missKey, dispatch]);

  // the drawings' zip indexes (archive-unzip): image paths
  const zips       = useMemo(() => zipUIDs(norm?.drawings), [norm]);
  const getZipById = useSelector(assetsNestedGetZipByIdSelector);
  const zipMissing = zips.filter(id => !getZipById(id)).join(',');

  useEffect(() => {
    if (zipMissing) zipMissing.split(',').forEach(id => dispatch(actions.unzip(id)));
  }, [zipMissing, dispatch]);

  const clipUnit = useCallback(uid => (uid ? units[clipUIDs.indexOf(uid)] : undefined), [units, clipUIDs]);

  // the unit's name; a clip without a unit (an excerpt): its own title, in the UI language or any; a place linked
  // (link:, from the Telegram channel) has none: "selected highlight"
  const { t }     = useTranslation();
  const uiLang    = useSelector(settingsGetUILangSelector);
  const clipTitle = useCallback(clip => {
    const name = clipUnit(clip.uid)?.name;
    if (name) return name;
    const texts = clip.texts || {};
    const own   = texts[uiLang]?.title || Object.values(texts).find(x => x?.title)?.title;
    return own || t(clip.source === 'link' ? 'lesson-flow.highlight' : 'lesson-flow.clip');
  }, [clipUnit, uiLang, t]);

  // a clip's own text (an excerpt's words), in the UI language or any
  const clipText = useCallback(clip => {
    const texts = clip.texts || {};
    return texts[uiLang]?.description || Object.values(texts).find(x => x?.description)?.description || null;
  }, [uiLang]);

  const imageUrl = useCallback(({ file_uid, name } = {}) => {
    const index = getZipById(file_uid)?.data;
    const item  = Array.isArray(index) && index.find(x => x.path?.endsWith(`/${name}`));
    // paths are /assets/unzip/<uid>/<name>; assetUrl adds the assets backend
    return item ? assetUrl(item.path.replace(/^\/assets\//, '')) : null;
  }, [getZipById]);

  return useMemo(() => norm && { ...norm, clipUnit, clipTitle, clipText, imageUrl }, [norm, clipUnit, clipTitle, clipText, imageUrl]);
};

export default useLessonAnnotations;
