import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';

import { CT_ARTICLE } from '../../../../../helpers/consts';
import { useUnitListQuery } from '../../../../../redux/api/lists';
import { toWipErr } from '../../../../../redux/api/errors';
import { unitListPageArgs } from '../../../../Pages/UnitList/useUnitList';
import { actions as mdbActions } from '../../../../../redux/modules/mdb';
import CollectionHeader from '../../../../Pages/Collection/Header';
import FilterLabels from '../../../../FiltersAside/FilterLabels';
import Pagination from '../../../../Pagination/Pagination';
import ResultsPageHeader from '../../../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../../../shared/SectionFiltersWithMobile';
import { getWipErr } from '../../../../shared/WipErr/WipErr';
import { useListPage } from '../../../../shared/useListPage';
import TextListTemplate from '../../../../shared/ContentItem/TextListTemplate';
import {
  mdbGetCollectionByIdSelector,
  mdbGetWipFn,
} from '../../../../../redux/selectors';
import Filters from './CollectionFilters';

const NAMESPACE = 'publications-collection';

const PublicationCollection = () => {
  const { id } = useParams();

  const [collection]               = useSelector(state => mdbGetCollectionByIdSelector(state, [id]));
  const mdbWip                     = useSelector(mdbGetWipFn);

  // The SSR loader (collectionPage) builds the same args.
  const buildArgs = useMemo(() => unitListPageArgs({ content_type: CT_ARTICLE, collection: id }), [id]);
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(NAMESPACE, useUnitListQuery, buildArgs, [buildArgs]);
  const { ids: items, total = 0 } = data || {};

  const dispatch = useDispatch();

  useEffect(() => {
    if (!Object.prototype.hasOwnProperty.call(mdbWip.collections, id)) {
      dispatch(mdbActions.fetchCollection(id));
    }
  }, [id, mdbWip, dispatch]);

  const wipErr = getWipErr(isFetching, toWipErr(error));

  return (
    <SectionFiltersWithMobile
      namespace={NAMESPACE}
      filters={<Filters namespace={NAMESPACE} />}
    >
      <CollectionHeader collection={collection} namespace={NAMESPACE} />
      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={NAMESPACE} />
      {wipErr || items?.map(cuID => <TextListTemplate cuID={cuID} key={cuID} />)}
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

export default PublicationCollection;
