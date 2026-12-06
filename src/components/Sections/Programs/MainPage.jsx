import { COLLECTION_PROGRAMS_TYPE, PAGE_NS_PROGRAMS, UNIT_PROGRAMS_TYPE } from '../../../helpers/consts';
import { programsListArgs, useUnitListQuery } from '../../../redux/api/lists';
import { toWipErr } from '../../../redux/api/errors';
import { useListPage } from '../../shared/useListPage';
import { useSectionCollections } from '../../shared/useSectionCollections';

import FilterLabels from '../../FiltersAside/FilterLabels';
import Pagination from '../../Pagination/Pagination';
import ResultsPageHeader from '../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../shared/SectionFiltersWithMobile';
import SectionHeader from '../../shared/SectionHeader';
import { getWipErr } from '../../shared/WipErr/WipErr';
import Filters from './Filters';
import ItemOfList from './ItemOfList';

const FILTER_PARAMS = { content_type: [...COLLECTION_PROGRAMS_TYPE, ...UNIT_PROGRAMS_TYPE] };

const MainPage = () => {
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(PAGE_NS_PROGRAMS, useUnitListQuery, programsListArgs);
  const { ids: items, total = 0 } = data || {};
  useSectionCollections(COLLECTION_PROGRAMS_TYPE);

  const wipErr          = getWipErr(isFetching, toWipErr(error));
  const filterComponent = <Filters namespace={PAGE_NS_PROGRAMS} baseParams={FILTER_PARAMS}/>;

  return (
    <>
      <SectionHeader section="programs"/>
      <SectionFiltersWithMobile namespace={PAGE_NS_PROGRAMS} filters={filterComponent}>
        <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize}/>
        <FilterLabels namespace={PAGE_NS_PROGRAMS}/>
        {
          wipErr || items?.map((id, i) => <ItemOfList id={id} key={i}/>)
        }
        <hr className="m-0 border-t"/>
        {total > 0 && <Pagination
          pageNo={pageNo}
          pageSize={pageSize}
          total={total}
          onChange={setPage}
        />}
      </SectionFiltersWithMobile>
    </>
  );
};

export default MainPage;
