
import { CT_ARTICLE } from '../../../../../helpers/consts';
import { useUnitListQuery } from '../../../../../redux/api/lists';
import { toWipErr } from '../../../../../redux/api/errors';
import { unitListPageArgs } from '../../../../Pages/UnitList/useUnitList';
import FilterLabels from '../../../../FiltersAside/FilterLabels';
import Pagination from '../../../../Pagination/Pagination';
import ResultsPageHeader from '../../../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../../../shared/SectionFiltersWithMobile';
import { getWipErr } from '../../../../shared/WipErr/WipErr';
import { useListPage } from '../../../../shared/useListPage';
import TextListTemplate from '../../../../shared/ContentItem/TextListTemplate';
import Filters from './Filters';

const NAMESPACE     = 'publications-articles';
const FILTER_PARAMS = { content_type: CT_ARTICLE };
// The SSR loader (cuListPage) builds the same args.
const buildArgs     = unitListPageArgs(FILTER_PARAMS);

const ArticlesList = () => {
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(NAMESPACE, useUnitListQuery, buildArgs);
  const { ids: items, total = 0 } = data || {};

  const wipErr = getWipErr(isFetching, toWipErr(error));

  return (
    <SectionFiltersWithMobile
      namespace={NAMESPACE}
      filters={<Filters namespace={NAMESPACE} baseParams={FILTER_PARAMS} />}
    >
      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={NAMESPACE} />
      {wipErr || items?.map(id => <TextListTemplate cuID={id} key={id} withCCUInfo={true} />)}
      <hr className="m-0 border-t" />
      {total > 0 && (
        <Pagination
          pageNo={pageNo}
          pageSize={pageSize}
          total={total}
          onChange={setPage}
        />
      )}
    </SectionFiltersWithMobile>
  );
};

export default ArticlesList;
