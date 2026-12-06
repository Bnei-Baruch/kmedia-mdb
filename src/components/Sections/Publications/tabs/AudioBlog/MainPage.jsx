
import { CT_BLOG_POST } from '../../../../../helpers/consts';
import { unitListArgs, useUnitListQuery } from '../../../../../redux/api/lists';
import { toWipErr } from '../../../../../redux/api/errors';
import FilterLabels from '../../../../FiltersAside/FilterLabels';
import Pagination from '../../../../Pagination/Pagination';
import ResultsPageHeader from '../../../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../../../shared/SectionFiltersWithMobile';
import { getWipErr } from '../../../../shared/WipErr/WipErr';
import { useListPage } from '../../../../shared/useListPage';
import Filters from './Filters';
import SimpleListTemplate from '../../../../shared/ContentItem/SimpleListTemplate';

const NAMESPACE     = 'publications-audio-blog';
const FILTER_PARAMS = { content_type: CT_BLOG_POST };
const buildArgs     = rest => unitListArgs({ params: FILTER_PARAMS, ...rest });

const AudioBlogMainPage = () => {
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(NAMESPACE, useUnitListQuery, buildArgs);
  const { ids: items, total = 0 } = data || {};

  const wipErr = getWipErr(isFetching, toWipErr(error));

  return (
    <SectionFiltersWithMobile
      namespace={NAMESPACE}
      filters={<Filters namespace={NAMESPACE} />}
    >
      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={NAMESPACE} />
      {wipErr || items?.map(id => <SimpleListTemplate cuID={id} key={id} icon="audio"/>)}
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

export default AudioBlogMainPage;
