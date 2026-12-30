import { FN_SOURCES_MULTI, FN_TOPICS_MULTI } from '../../../helpers/consts';
import FiltersHydrator from '../../FiltersAside/FiltersHydrator';
import useFilterStats from '../../FiltersAside/useFilterStats';
import FiltersAsideTitle from '../../FiltersAside/FiltersAsideTitle';
import DateFilter from '../../FiltersAside/DateFilter';
import Language from '../../FiltersAside/LanguageFilter/Language';
import MediaTypeFilter from '../../FiltersAside/MediaTypeFilter/MediaType';
import OriginalLanguageFilter from '../../FiltersAside/OriginalLanguageFilter/OriginalLanguage';
import TagSourceFilter from '../../FiltersAside/TopicsFilter/TagSourceFilter';
import ContentTypesFilter from './ContentTypesFilter';

const Filters = ({ namespace, baseParams }) => {
  const handleOnHydrated = useFilterStats(namespace, { ...baseParams, with_media: true, with_original_languages: true });

  return (
    <>
      <FiltersHydrator namespace={namespace} onHydrated={handleOnHydrated}/>
      <FiltersAsideTitle/>
      <ContentTypesFilter namespace={namespace}/>
      <TagSourceFilter namespace={namespace} filterName={FN_TOPICS_MULTI}/>
      <TagSourceFilter namespace={namespace} filterName={FN_SOURCES_MULTI}/>
      <Language namespace={namespace}/>
      <OriginalLanguageFilter namespace={namespace}/>
      <DateFilter namespace={namespace}/>
      <MediaTypeFilter namespace={namespace}/>
    </>
  );
};

export default Filters;
