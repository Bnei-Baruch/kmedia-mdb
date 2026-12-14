
import {
  COLLECTION_DAILY_LESSONS,
  COLLECTION_LESSONS_TYPE,
  CT_VIRTUAL_LESSONS,
  LESSON_AS_UNIT,
  PAGE_NS_LESSONS,
  UNIT_LESSONS_TYPE
} from '../../../helpers/consts';
import { lessonsListArgs, useSectionListQuery } from '../../../redux/api/lists';
import { toWipErr } from '../../../redux/api/errors';
import { useListPage } from '../../shared/useListPage';
import { useSectionHistory } from '../../shared/useSectionHistory';
import { useSectionCollections } from '../../shared/useSectionCollections';

import FilterLabels from '../../FiltersAside/FilterLabels';
import Pagination from '../../Pagination/Pagination';
import ResultsPageHeader from '../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../shared/SectionFiltersWithMobile';
import SectionHeader from '../../shared/SectionHeader';
import { getWipErr } from '../../shared/WipErr/WipErr';
import CollectionItem from './Filters/Collectiontem';
import DailyLessonItem from './Filters/DailyLessonItem';
import Filters from './Filters';
import UnitItem from './Filters/UnitItem';

const FILTER_PARAMS = { content_type: LESSON_AS_UNIT };

// The collections the filters list.
export const LESSONS_COLLECTIONS = [CT_VIRTUAL_LESSONS];

const MainPage = () => {
  const { data, isFetching, error, pageNo, pageSize, setPage } = useListPage(PAGE_NS_LESSONS, useSectionListQuery, lessonsListArgs);
  useSectionHistory(data);
  useSectionCollections(LESSONS_COLLECTIONS);
  const { items, total = 0 } = data || {};

  const wipErr = getWipErr(isFetching, toWipErr(error));
  const filterComponent = <Filters namespace={PAGE_NS_LESSONS} baseParams={FILTER_PARAMS} />;

  return (
    <>
      <SectionHeader section="lessons" />
      <SectionFiltersWithMobile filters={filterComponent} namespace={PAGE_NS_LESSONS}>
        <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
        <FilterLabels namespace={PAGE_NS_LESSONS} />
        {
          wipErr || items?.filter(({ id }) => !!id)
            .map(({ id, content_type }) => {
              switch (true) {
                case COLLECTION_DAILY_LESSONS.includes(content_type):
                  return <DailyLessonItem id={id} key={id} />;
                case COLLECTION_LESSONS_TYPE.includes(content_type):
                  return <CollectionItem id={id} key={id} />;
                case UNIT_LESSONS_TYPE.includes(content_type):
                  return <UnitItem id={id} key={id} />;
                default:
                  return null;
              }
            })
        }
        <hr className="m-0 border-t" />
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
