import { FN_SOURCES_MULTI, FN_TOPICS_MULTI } from '../../../helpers/consts';
import FiltersHydrator from '../../FiltersAside/FiltersHydrator';
import useFilterStats from '../../FiltersAside/useFilterStats';
import FiltersAsideTitle from '../../FiltersAside/FiltersAsideTitle';
import Language from '../../FiltersAside/LanguageFilter/Language';
import DateFilter from '../../FiltersAside/DateFilter';
import TagSourceFilter from '../../FiltersAside/TopicsFilter/TagSourceFilter';

const Filters = ({ namespace, baseParams }) => {
  const handleOnHydrated = useFilterStats(namespace, baseParams);

  return (
    <>
      <FiltersHydrator namespace={namespace} onHydrated={handleOnHydrated}/>
      <FiltersAsideTitle/>
      <TagSourceFilter namespace={namespace} filterName={FN_TOPICS_MULTI}/>
      <TagSourceFilter namespace={namespace} filterName={FN_SOURCES_MULTI}/>
      <Language namespace={namespace}/>
      <DateFilter namespace={namespace}/>
    </>
  );
};

export default Filters;
