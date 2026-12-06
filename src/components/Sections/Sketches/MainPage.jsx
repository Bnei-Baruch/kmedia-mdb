import { useEffect } from 'react';
import { shallowEqual, useDispatch, useSelector } from 'react-redux';

import { MT_IMAGE, PAGE_NS_SKETCHES, UNIT_LESSONS_TYPE, CT_VIDEO_PROGRAM_CHAPTER } from '../../../helpers/consts';
import { isEmpty } from '../../../helpers/utils';
import { SECTION_UNITS, sectionListArgs, useSectionListQuery } from '../../../redux/api/lists';
import { selectors as mdb } from '../../../redux/modules/mdb';
import { useListPage } from '../../shared/useListPage';
import { useSectionHistory } from '../../shared/useSectionHistory';
import { actions as assetsActions } from '../../../redux/modules/assets';

import FilterLabels from '../../FiltersAside/FilterLabels';
import Pagination from '../../Pagination/Pagination';
import ResultsPageHeader from '../../Pagination/ResultsPageHeader';
import SectionFiltersWithMobile from '../../shared/SectionFiltersWithMobile';
import SectionHeader from '../../shared/SectionHeader';
import Filters from './Filters';
import UnitItem from './UnitItem';
import MediaHelper from '../../../helpers/media';
import { isZipFile } from '../../Pages/WithPlayer/widgets/UnitMaterials/Sketches/helper';
import { assetsNestedGetZipByIdSelector } from '../../../redux/selectors';

export const SKETCHES_SHOWED_CTS = [...UNIT_LESSONS_TYPE, CT_VIDEO_PROGRAM_CHAPTER];
const FILTER_PARAMS              = {
  content_type: SKETCHES_SHOWED_CTS,
  media_type: MT_IMAGE,
  withViews: false,
  with_files: true
};

const LIST_PARAMS = { ...FILTER_PARAMS };
delete LIST_PARAMS.withViews;

export const sketchesListArgs = rest => sectionListArgs({ section: SECTION_UNITS, params: LIST_PARAMS, ...rest });

const NONE = [];

const MainPage = () => {
  const { data, pageNo, pageSize, setPage } = useListPage(PAGE_NS_SKETCHES, useSectionListQuery, sketchesListArgs);
  useSectionHistory(data);
  const { items = NONE, total = 0 }          = data || {};
  const cus                                  = useSelector(state => items.map(({ id }) => mdb.getUnitById(state.mdb, id)).filter(Boolean), shallowEqual);
  const getZipById                           = useSelector(assetsNestedGetZipByIdSelector);

  const dispatch = useDispatch();

  let wipAll;
  const zipIdsForFetch = cus.map(x => x.files || []).flat()
    .filter(x => MediaHelper.IsImage(x) && isZipFile(x))
    .map(x => x.id)
    .filter(id => {
      const x = getZipById(id) || false;
      const { wip, data } = x;
      if (wip) wipAll = true;
      return !wip && isEmpty(data);
    });

  useEffect(() => {
    if (!wipAll && zipIdsForFetch?.length > 0) {
      dispatch(assetsActions.unzipList(zipIdsForFetch));
    }
  }, [dispatch, zipIdsForFetch, wipAll]);

  return (<>
    <SectionHeader section="sketches" />
    <SectionFiltersWithMobile
      namespace={PAGE_NS_SKETCHES}
      filters={
        <Filters
          namespace={PAGE_NS_SKETCHES}
          baseParams={FILTER_PARAMS}
        />
      }
    >
      <ResultsPageHeader pageNo={pageNo} total={total} pageSize={pageSize} />
      <FilterLabels namespace={PAGE_NS_SKETCHES} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-[21px] gap-y-[14px] min-[768px]:gap-y-[24.5px]">
        {
          cus?.map(({ id }) => <UnitItem id={id} key={id} />)
        }
      </div>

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
