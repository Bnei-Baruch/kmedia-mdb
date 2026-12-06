import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';

import { PAGE_NS_LESSONS } from '../../../helpers/consts';
import { collectionListArgs, useUnitListQuery } from '../../../redux/api/lists';
import { toWipErr } from '../../../redux/api/errors';
import FilterLabels from '../../FiltersAside/FilterLabels';
import PageHeader from '../../Pages/Collection/Header';
import Pagination from '../../Pagination/Pagination';
import ResultsPageHeader from '../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../shared/SectionFiltersWithMobile';
import { getWipErr } from '../../shared/WipErr/WipErr';
import { useListPage } from '../../shared/useListPage';
import Filters from './Filters';
import ItemOfList from './ItemOfList';
import { mdbGetDenormCollectionSelector } from '../../../redux/selectors';

const LessonPage = () => {
  const { id: cid } = useParams();

  const namespace = `${PAGE_NS_LESSONS}_${cid}`;

  const collection = useSelector(state => mdbGetDenormCollectionSelector(state, cid));

  const buildArgs = useMemo(() => collectionListArgs(cid), [cid]);
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(namespace, useUnitListQuery, buildArgs, [buildArgs]);
  const { ids: items, total = 0 } = data || {};
  const baseParams                = useMemo(() => ({ collection: [cid] }), [cid]);

  const wipErr = getWipErr(isFetching, toWipErr(error));

  return (<>
    <PageHeader collection={collection} namespace={namespace} title="lessons-collection" />

    <SectionFiltersWithMobile
      namespace={namespace}
      filters={
        <Filters
          namespace={namespace}
          baseParams={baseParams}
        />
      }
    >

      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={namespace} />
      {
        wipErr || items?.map((id, i) => <ItemOfList id={id} ccu={collection} key={i} />)
      }
      <hr className="m-0 border-t" />
      {total > 0 && <Pagination
        pageNo={pageNo}
        pageSize={pageSize}
        total={total}
        onChange={setPage}
      />}
    </SectionFiltersWithMobile>
  </>);
};

export default LessonPage;
