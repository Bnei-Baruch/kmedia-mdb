import { createAsyncThunk } from '@reduxjs/toolkit';
import logger from '../../logger/logger.js';

import { mdbApi } from './mdb';
import { isStaleResponse } from './mdbCache';
import { FETCH_SUBJECT } from '../modules/textPage';
import { selectSuitableLanguage } from '../../helpers/language';
import { getQuery } from '../../helpers/url';
import { CT_SOURCE } from '../../helpers/consts';
import { checkRabashGroupArticles, cuToSubject, selectTextFile } from '../../components/Pages/WithText/helper';
import {
  mdbGetDenormContentUnitSelector,
  mdbGetFullUnitFetchedSelector,
  settingsGetContentLanguagesSelector,
  settingsGetUILangSelector,
  textPageGetFileFilterSelector,
  textPageGetFileSelector
} from '../selectors';

const NAMESPACE = 'api_textPage';

/**
 * Load a text page's unit (unless mdb has it in full), pick its file and
 * language, and start loading its labels (not awaited: the subject renders
 * first; SSR waits for running queries before it serializes).
 * Resolves with { subject, file, isGr } for the textPage slice.
 */
const fetchSubjectThunk = createAsyncThunk(FETCH_SUBJECT, async ({ id: rawId, source_language }, { dispatch, getState, rejectWithValue }) => {
  const { uid: id, isGr } = checkRabashGroupArticles(rawId);
  const currentLangs = () => ({
    uiLanguage      : settingsGetUILangSelector(getState()),
    contentLanguages: settingsGetContentLanguagesSelector(getState())
  });
  let langs = currentLangs();

  if (!mdbGetFullUnitFetchedSelector(getState())[id]) {
    let res = await dispatch(mdbApi.endpoints.unit.initiate({ id, ...langs }, { subscribe: false }));
    if (isStaleResponse(res.error)) {
      // The content languages changed meanwhile: load it in the new ones.
      langs = currentLangs();
      res   = await dispatch(mdbApi.endpoints.unit.initiate({ id, ...langs }, { subscribe: false }));
    }

    if (res.error) {
      return rejectWithValue(res.error);
    }
  }

  const state                   = getState();
  const cu                      = mdbGetDenormContentUnitSelector(state, id);
  const fileFilter              = textPageGetFileFilterSelector(state);
  const { language: _language } = textPageGetFileSelector(state);
  const subject                 = cuToSubject(cu, fileFilter);

  const isSource      = subject.type === CT_SOURCE;
  let prefereLanguage = source_language || (isSource && _language);
  if (!prefereLanguage && typeof window !== 'undefined') {
    const query = getQuery(window.location);
    prefereLanguage = query.source_language || query.language;
  }

  prefereLanguage = prefereLanguage || (isSource && cu.original_language);

  // The file language comes from the user's own languages: without "Show
  // all content" (all languages) or the url language, as the saga picked it.
  const ownLanguages = settingsGetContentLanguagesSelector(state, true);
  const language     = selectSuitableLanguage([...ownLanguages, prefereLanguage], subject.languages, prefereLanguage);
  const file     = selectTextFile(subject.files, id, language, isSource, fileFilter);
  if (!file) {
    logger.warn(NAMESPACE, 'Did not find matching file', subject.files, id, language);
  }

  dispatch(mdbApi.endpoints.labels.initiate({ content_unit: id, language, ...langs }, { subscribe: false }));
  return { subject, file, isGr };
});

/** fetchSubject(id, sourceLanguage): same call shape the saga action had. */
export const fetchSubject = (id, source_language) => fetchSubjectThunk({ id, source_language });
fetchSubject.pending   = fetchSubjectThunk.pending;
fetchSubject.fulfilled = fetchSubjectThunk.fulfilled;
fetchSubject.rejected  = fetchSubjectThunk.rejected;
