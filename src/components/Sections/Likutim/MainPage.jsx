
import { CT_LIKUTIM, PAGE_NS_LIKUTIM } from '../../../helpers/consts';
import { unitListArgs, useUnitListQuery } from '../../../redux/api/lists';
import { toWipErr } from '../../../redux/api/errors';
import { useListPage } from '../../shared/useListPage';
import FilterLabels from '../../FiltersAside/FilterLabels';
import Pagination from '../../Pagination/Pagination';
import ResultsPageHeader from '../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../shared/SectionFiltersWithMobile';
import SectionHeader from '../../shared/SectionHeader';
import { getWipErr } from '../../shared/WipErr/WipErr';
import Filters from './Filters';
import SimpleListTemplate from '../../shared/ContentItem/SimpleListTemplate';

const FILTER_PARAMS = { content_type: [CT_LIKUTIM] };

export const likutimListArgs = rest => unitListArgs({ params: FILTER_PARAMS, ...rest });

const MainPage = () => {
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(PAGE_NS_LIKUTIM, useUnitListQuery, likutimListArgs);
  const { ids: items, total = 0 } = data || {};

  const wipErr = getWipErr(isFetching, toWipErr(error));

  return (<>
    <SectionHeader section="likutim" />
    <SectionFiltersWithMobile
      namespace={PAGE_NS_LIKUTIM}
      filters={
        <Filters
          namespace={PAGE_NS_LIKUTIM}
          baseParams={FILTER_PARAMS}
        />
      }
    >
      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={PAGE_NS_LIKUTIM} />
      {
        wipErr || items?.map(id => <SimpleListTemplate cuID={id} key={id} />)
      }
      <hr className="m-0" />
      {total > 0 && <Pagination
        pageNo={pageNo}
        pageSize={pageSize}
        total={total}
        onChange={setPage}
      />}
    </SectionFiltersWithMobile>
  </>);
};

export default MainPage;
