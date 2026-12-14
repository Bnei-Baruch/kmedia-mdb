import { useSelector } from 'react-redux';

import { collectionsByTypeArgs, useCollectionsByTypeQuery } from '../../redux/api/mdb';
import { settingsGetContentLanguagesSelector, settingsGetUILangSelector } from '../../redux/selectors';

/**
 * Loads (into mdb) the collections of contentType that a section's filters
 * list, in the settings' languages. Pages that show them at once share one
 * request; after the last one unmounts the cache keeps them for
 * keepUnusedDataFor (backendApi), then the next visit asks again.
 */
export const useSectionCollections = contentType => {
  const uiLanguage       = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);
  useCollectionsByTypeQuery(collectionsByTypeArgs(contentType, { uiLanguage, contentLanguages }));
};
