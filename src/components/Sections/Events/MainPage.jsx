import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import {
  CT_FRIENDS_GATHERING,
  CT_HOLIDAY,
  CT_MEAL,
  EVENT_PAGE_CTS,
  EVENT_TYPES,
  PAGE_NS_EVENTS,
  CT_EVENT_PART
} from '../../../helpers/consts';
import { SECTION_EVENTS, sectionListArgs, useSectionListQuery } from '../../../redux/api/lists';
import { toWipErr } from '../../../redux/api/errors';
import { actions as prepareActions } from '../../../redux/modules/preparePage';
import FilterLabels from '../../FiltersAside/FilterLabels';
import Pagination from '../../Pagination/Pagination';
import ResultsPageHeader from '../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../shared/SectionFiltersWithMobile';
import SectionHeader from '../../shared/SectionHeader';
import { getWipErr } from '../../shared/WipErr/WipErr';
import { useListPage } from '../../shared/useListPage';
import { useSectionHistory } from '../../shared/useSectionHistory';
import CollectionItem from './CollectionItem';
import Filters from './Filters';
import UnitItem from './UnitItem';
import { settingsGetContentLanguagesSelector } from '../../../redux/selectors';

const BASE_PARAMS = { content_type: EVENT_PAGE_CTS };

export const eventsListArgs = rest => sectionListArgs({ section: SECTION_EVENTS, params: BASE_PARAMS, ...rest });

const MainPage = () => {
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(PAGE_NS_EVENTS, useSectionListQuery, eventsListArgs);
  useSectionHistory(data);
  const { items, total = 0 } = data || {};
  const contentLanguages     = useSelector(settingsGetContentLanguagesSelector);

  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(prepareActions.fetchCollections(PAGE_NS_EVENTS, { content_type: CT_HOLIDAY }));
  }, [contentLanguages, dispatch]);

  const wipErr = getWipErr(isFetching, toWipErr(error));
  return (<>
    <SectionHeader section="events" />
    <SectionFiltersWithMobile
      namespace={PAGE_NS_EVENTS}
      filters={
        <Filters
          namespace={PAGE_NS_EVENTS}
          baseParams={BASE_PARAMS}
        />
      }
    >
      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={PAGE_NS_EVENTS} />
      {
        wipErr || items?.map(
          ({ id, content_type }, i) => {
            switch (true) {
              case EVENT_TYPES.includes(content_type):
                return <CollectionItem id={id} key={i} />;
              case [CT_MEAL, CT_FRIENDS_GATHERING, CT_EVENT_PART].includes(content_type):
                return <UnitItem id={id} key={i} />;
              default:
                return null;
            }
          }
        )
      }
      <hr className="m-0 border-t" />
      {
        total > 0 && <Pagination
          pageNo={pageNo}
          pageSize={pageSize}
          total={total}
          onChange={setPage}
        />
      }
    </SectionFiltersWithMobile>
  </>);
};

export default MainPage;
