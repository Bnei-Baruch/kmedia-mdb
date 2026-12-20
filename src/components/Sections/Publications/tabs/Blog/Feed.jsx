import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { renderBlogItemForHomepage, renderBlogItemForPublications } from './renderFeedHelpers';
import { settingsGetUILangSelector } from '../../../../../redux/selectors';

const BlogFeed = ({ items = [], snippetVersion = false, limitLength = null }) => {
  const { t } = useTranslation();
  const uiLang = useSelector(settingsGetUILangSelector);
  const length = limitLength || items.length;

  return (
    <div className="blog-posts">
      {
        snippetVersion
          ? items.slice(0, length).map(item => renderBlogItemForHomepage(item, uiLang, t))
          : items.map(item => renderBlogItemForPublications(item, uiLang))
      }
    </div>
  );
};

export default BlogFeed;
