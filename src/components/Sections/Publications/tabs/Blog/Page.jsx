
import Pagination from '../../../../Pagination/Pagination';
import ResultsPageHeader from '../../../../Pagination/ResultsPageHeader';
import FilterLabels from '../../../../FiltersAside/FilterLabels';
import Helmets from '../../../../shared/Helmets/index';
import { getWipErr } from '../../../../shared/WipErr/WipErr';
import Feed from './Feed';

const BlogPage = ({
  items = [],
  wip = false,
  err = null,
  pageNo,
  total,
  pageSize,
  namespace,
  onPageChange,
}) => (
  <div>
    <Helmets.NoIndex />
    <div className="px-4">
      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={namespace} />
      {getWipErr(wip, err) || (items.length > 0 ? <Feed items={items} /> : null)}
    </div>
    <hr className="m-0" />
    <Pagination
      pageNo={pageNo}
      pageSize={pageSize}
      total={total}
      onChange={onPageChange}
    />
  </div>
);

export default BlogPage;
