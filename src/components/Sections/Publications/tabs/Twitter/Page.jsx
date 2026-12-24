
import Pagination from '../../../../Pagination/Pagination';
import ResultsPageHeader from '../../../../Pagination/ResultsPageHeader';
import FilterLabels from '../../../../FiltersAside/FilterLabels';
import { getWipErr } from '../../../../shared/WipErr/WipErr';
import TwitterFeed from './Feed';

const renderTwitters = (tweets, limitLength) => {
  const length = limitLength || tweets.length;
  return (
    <div className="publications-twitter">
      {tweets.slice(0, length).map(item => <TwitterFeed twitter={item} key={item.twitter_id} />)}
    </div>
  );
};

const TwitterPage = ({
  items = [],
  wip = false,
  err = null,
  limitLength,
  pageNo,
  total,
  pageSize,
  namespace,
  onPageChange,
}) => (
  <div>
    <div className="px-4">
      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={namespace} />
      {getWipErr(wip, err) || (items.length > 0 ? renderTwitters(items, limitLength) : null)}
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

export default TwitterPage;
