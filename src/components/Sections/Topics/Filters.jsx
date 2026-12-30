import FiltersHydrator from '../../FiltersAside/FiltersHydrator';
import useFilterStats from '../../FiltersAside/useFilterStats';
import FiltersAsideTitle from '../../FiltersAside/FiltersAsideTitle';
import { FN_SOURCES_MULTI } from '../../../helpers/consts';
import DateFilter from '../../FiltersAside/DateFilter';
import Language from '../../FiltersAside/LanguageFilter/Language';
import ContentType from '../../FiltersAside/ContentTypeFilter/ContentType';
import TagSourceFilter from '../../FiltersAside/TopicsFilter/TagSourceFilter';
import SubTopics from './SubTopics';

const Filters = ({ namespace, baseParams }) => {
  const handleOnHydrated = useFilterStats(namespace, baseParams, { countC: true, countL: true });

  return (
    <>
      <FiltersHydrator namespace={namespace} onHydrated={handleOnHydrated}/>
      <FiltersAsideTitle/>
      <SubTopics namespace={namespace} rootID={baseParams.tag}/>
      <TagSourceFilter namespace={namespace} filterName={FN_SOURCES_MULTI}/>
      <ContentType namespace={namespace}/>
      <Language namespace={namespace}/>
      <DateFilter namespace={namespace}/>
    </>
  );
};

export default Filters;
