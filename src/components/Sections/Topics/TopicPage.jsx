import { useContext } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';

import Pagination from '../../Pagination/Pagination';
import PageNotFound from '../../shared/PageNotFound';
import { DeviceInfoContext } from '../../../helpers/app-contexts';
import RenderPage from './RenderPage';
import RenderPageMobile from './RenderPageMobile';
import { useTopicDashboard } from './useTopicDashboard';
import { usePageInUrl } from '../../Pagination/usePageInUrl';
import {
  tagsAreLoadedSelector,
  tagsGetTagByIdSelector,
  settingsGetPageSizeSelector
} from '../../../redux/selectors';

const TopicPage = () => {
  const { id } = useParams();
  const { isMobile } = useContext(DeviceInfoContext);

  const isUnknown = useSelector(state => tagsAreLoadedSelector(state) && !tagsGetTagByIdSelector(state)(id));

  // Refetches on topic, page, filters or language change.
  const { mediaTotal, textTotal } = useTopicDashboard().dashboard;
  const total = Math.max(mediaTotal, textTotal);
  const [pageNo, setPage] = usePageInUrl();

  const pageSize = useSelector(settingsGetPageSizeSelector);

  const handleSetPage = page => setPage(page, { push: true });

  // The backend ignores an unknown tag and answers with unrelated items.
  if (isUnknown) {
    return <PageNotFound />;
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
