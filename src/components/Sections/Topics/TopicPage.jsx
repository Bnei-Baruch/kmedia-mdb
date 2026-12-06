import { useContext } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import Pagination from '../../Pagination/Pagination';
import { DeviceInfoContext } from '../../../helpers/app-contexts';
import RenderPage from './RenderPage';
import RenderPageMobile from './RenderPageMobile';
import { useTopicDashboard } from './useTopicDashboard';
import { usePageInUrl } from '../../Pagination/usePageInUrl';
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
  const [pageNo, setPage] = usePageInUrl();

  const pageSize = useSelector(settingsGetPageSizeSelector);

  const handleSetPage = page => setPage(page, { push: true });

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
