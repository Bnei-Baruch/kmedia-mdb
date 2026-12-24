import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { getQuery, splitPathByLanguage, stringify } from '../../../helpers/url';
import { textPageGetSettings } from '../../../redux/selectors';
import PdfPager from './PdfPager';
import PdfView from './PdfView';
import { TAAS_LAST_PAGE, taasChapterOf, taasChapterPages } from './helper';

/**
 * A TES chapter's PDF, numbered by the book's pages: `?page=` is a book page. A page outside the
 * chapter opens the chapter that holds it.
 */
const TaasBook = ({ file, uid }) => {
  const location        = useLocation();
  const navigate        = useNavigate();
  const { pdfZoom = 1 } = useSelector(textPageGetSettings);

  const query           = getQuery(location);
  const { first, last } = taasChapterPages(uid) ?? { first: 1, last: TAAS_LAST_PAGE };
  const page            = Math.min(Math.max(Number(query.page) || first, first), last);

  const chapterPath = p => {
    const sources = `/sources/${taasChapterOf(p)}`;
    if (/\/sources\/[^/]+/.test(location.pathname)) return location.pathname.replace(/\/sources\/[^/]+/, sources);

    // A lesson's Sources tab: another chapter opens on its own source page
    const { language } = splitPathByLanguage(location.pathname);
    return language ? `/${language}${sources}` : sources;
  };

  const goTo = p => {
    const inChapter = p >= first && p <= last;
    const pathname  = inChapter ? location.pathname : chapterPath(p);
    navigate({ pathname, search: stringify({ ...(inChapter ? query : {}), page: p }) });
  };

  const pager = <PdfPager page={page} first={1} last={TAAS_LAST_PAGE} onPage={goTo} />;

  return (
    <div>
      {pager}
      <div className="position_relative">
        <div className="theme_pdf"></div>
        <PdfView file={file} page={page - first + 1} zoom={pdfZoom} />
      </div>
      {pager}
    </div>
  );
};

export default TaasBook;
