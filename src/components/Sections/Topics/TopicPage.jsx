import { useContext, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { actions as listsActions } from '../../../redux/modules/lists';
import Pagination from '../../Pagination/Pagination';
import { DeviceInfoContext } from '../../../helpers/app-contexts';
import RenderPage from './RenderPage';
import RenderPageMobile from './RenderPageMobile';
import { useTopicDashboard } from './useTopicDashboard';
import { getPageFromLocation } from '../../Pagination/withPagination';
import { PAGE_NS_TOPICS } from '../../../helpers/consts';
import {
  tagsGetPathByIDSelector,
  tagsGetTagsSelector,
  settingsGetPageSizeSelector
} from '../../../redux/selectors';

const TopicPage = () => {
  const { id } = useParams();
  const { t } = useTranslation();
  const { isMobile } = useContext(DeviceInfoContext);

  const getPathByID = useSelector(tagsGetPathByIDSelector);
  const getTags = useSelector(tagsGetTagsSelector);

  // Refetches on topic, page, filters or language change.
  const { mediaTotal, textTotal } = useTopicDashboard().dashboard;
  const total = Math.max(mediaTotal, textTotal);
  const pageNo = getPageFromLocation(useLocation()) || 1;

  const dispatch = useDispatch();

  const pageSize = useSelector(settingsGetPageSizeSelector);

  const handleSetPage = useCallback(pageNo => dispatch(listsActions.setPage(PAGE_NS_TOPICS, pageNo)), [dispatch]);

  if (!getPathByID) {
    const tag = getTags ? getTags[id] : null;
    return (
      <div className="px-4">
        <h3 className="text-2xl font-bold py-4 text-black">
          {t('nav.sidebar.topic')}
          {' "'}
          {tag ? tag.label : id}
          {'" '}
          {t('nav.sidebar.not-found')}
        </h3>
      </div>
    );
  }

  return (
    <>
      {isMobile ? <RenderPageMobile /> : <RenderPage />}
      <hr className="m-0" />
      {
        total > 0 &&
        <Pagination
          pageNo={pageNo}
          pageSize={pageSize}
          total={total}
          onChange={handleSetPage}
        />
      }
    </>
  );
};

export default TopicPage;
