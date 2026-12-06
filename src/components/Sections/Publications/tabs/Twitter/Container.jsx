import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';

import { useTweetsQuery } from '../../../../../redux/api/publications';
import { toWipErr } from '../../../../../redux/api/errors';
import { useFiltersFollowUrl } from '../../../../FiltersAside/useFiltersFollowUrl';
import { usePageInUrl } from '../../../../Pagination/usePageInUrl';
import SectionFiltersWithMobile from '../../../../shared/SectionFiltersWithMobile';
import {
  settingsGetContentLanguagesSelector,
  settingsGetPageSizeSelector,
  settingsGetUILangSelector
} from '../../../../../redux/selectors';
import { twitterTabArgs } from '../../publicationsArgs';
import Filters from '../../Filters';
import Page from './Page';

// Page and filters come from the url; a change there (or in the languages or
// page size) is a new request.
const TwitterContainer = ({ namespace }) => {
  const location         = useLocation();
  const pageSize         = useSelector(settingsGetPageSizeSelector);
  const uiLanguage       = useSelector(settingsGetUILangSelector);
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);
  const [pageNo, setPage] = usePageInUrl();
  useFiltersFollowUrl(namespace);

  const args = useMemo(
    () => twitterTabArgs({ location, pageSize, uiLanguage, contentLanguages }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [location.search, pageSize, uiLanguage, contentLanguages]
  );
  const { data, isFetching, error } = useTweetsQuery(args);

  return (
    <SectionFiltersWithMobile namespace={namespace} filters={<Filters namespace={namespace} />}>
      <Page
        namespace={namespace}
        items={data?.tweets}
        wip={isFetching}
        err={toWipErr(error)}
        pageNo={pageNo}
        total={data?.total || 0}
        pageSize={pageSize}
        onPageChange={setPage}
      />
    </SectionFiltersWithMobile>
  );
};

export default TwitterContainer;
