import dayjs from '../../../../../helpers/dayjs';
import LocalDateTime from '../../../../shared/LocalDateTime';

import Link from '../../../../Language/MultiLanguageLink';

export const renderBlogItemForHomepage = (item, uiLang, t) => {
  const { url, title, content, created_at: ts } = item;
  const mts = dayjs(ts);
  const internalUrl = `/${uiLang}/publications/blog/${item.blog}/${item.wp_id}`;
  const dir = item.blog.includes('il') ? 'rtl' : 'ltr';

  const pHtml = `<span class="date">${mts.format('lll')} - </span>${content.replace(/href="\/publications\/blog\//gi, `href="/${uiLang}/publications/blog/`)}<section>...</section></section>`;

  return (
    <div key={url} className="post" style={{ direction: dir }}>
      <h3 className="text-blue-600 text-[18px]">
        <a className="remove-indent" href={internalUrl} dangerouslySetInnerHTML={{ __html: title }} />
      </h3>
      <div>
        <div className="entry" dangerouslySetInnerHTML={{ __html: pHtml }} />
        <Link className="read-more-link remove-indent" to={internalUrl}>{t('publications.read-more')}</Link>
      </div>
    </div>
  );
};

export const renderBlogItemForPublications = (item, uiLang) => {
  const { url, title, content, created_at: ts } = item;
  const dir = item.blog.includes('il') ? 'rtl' : 'ltr';

  const pHtml = content.replace(/href="\/publications\/blog\//gi, `href="/${uiLang}/publications/blog/`);

  return (
    <div key={url} className="post" style={{ direction: dir }}>
      <h3 className="post__header">
        <div dangerouslySetInnerHTML={{ __html: title }} />
        <div className="post__subheader">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <LocalDateTime ts={ts} />
          </a>
        </div>
      </h3>
      <div className="post__body">
        <div className="entry" dangerouslySetInnerHTML={{ __html: pHtml }} />
      </div>
    </div>
  );
};
