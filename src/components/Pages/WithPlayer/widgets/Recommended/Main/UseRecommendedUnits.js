import { useSelector } from 'react-redux';
import {
  mdbGetDenormCollectionSelector,
  mdbGetDenormContentUnitSelector,
  sourcesGetSourceByIdSelector,
  tagsGetTagByIdSelector
} from '../../../../../../redux/selectors';

// The entities (units, collections, sources, tags) of the named feeds' items.
const useRecommendedUnits = (feeds, feedNames) => useSelector(state => feedNames.reduce((acc, feedName) => {
  acc[feedName] = (feeds?.[feedName] || []).map(item =>
    mdbGetDenormContentUnitSelector(state, item.uid) ||
    mdbGetDenormCollectionSelector(state, item.uid) ||
    sourcesGetSourceByIdSelector(state)(item.uid) ||
    tagsGetTagByIdSelector(state)(item.uid)).filter(item => !!item);
  return acc;
}, {}));

export default useRecommendedUnits;
