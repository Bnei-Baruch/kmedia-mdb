import { FN_TOPICS_MULTI } from '../../../../../helpers/consts';
import FiltersHydrator from '../../../../FiltersAside/FiltersHydrator';
import useFilterStats from '../../../../FiltersAside/useFilterStats';
import FiltersAsideTitle from '../../../../FiltersAside/FiltersAsideTitle';
import DateFilter from '../../../../FiltersAside/DateFilter';
import Language from '../../../../FiltersAside/LanguageFilter/Language';
import TagSourceFilter from '../../../../FiltersAside/TopicsFilter/TagSourceFilter';
import CollectionsFilter from './CollectionsFilter';
import PublishersFilter from './PublishersFilter';

const Filters = ({ namespace, baseParams }) => {
  const handleOnHydrated = useFilterStats(namespace, baseParams);

  return (
    <>
      <FiltersHydrator namespace={namespace} onHydrated={handleOnHydrated} />
      <FiltersAsideTitle/>
      <CollectionsFilter namespace={namespace} />
      <PublishersFilter namespace={namespace} />
      <TagSourceFilter namespace={namespace} filterName={FN_TOPICS_MULTI} />
      <Language namespace={namespace} />
      <DateFilter namespace={namespace} />
    </>
  );
};

export default Filters;
