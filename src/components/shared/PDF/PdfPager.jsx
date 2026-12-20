import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { settingsGetUIDirSelector } from '../../../redux/selectors';

/**
 * Previous, next and a "go to page" box for pages `first`..`last`. `last` is unknown until the
 * document loads; the buttons stay disabled until then. Without `withButtons` only the box shows.
 */
const PdfPager = ({ page, first = 1, last, onPage, withButtons = true }) => {
  const { t }             = useTranslation();
  const uiDir             = useSelector(settingsGetUIDirSelector);
  const [value, setValue] = useState('');

  useEffect(() => setValue(''), [page]);

  const submit = e => {
    e.preventDefault();
    const n = Number.parseInt(value, 10);
    if (last && n >= first && n <= last) onPage(n);
  };

  const [back, forward] = uiDir === 'rtl' ? ['chevron_right', 'chevron_left'] : ['chevron_left', 'chevron_right'];

  return (
    <form className="pdf_pagination" onSubmit={submit}>
      {
        withButtons && (
          <button type="button" onClick={() => onPage(page - 1)} disabled={!last || page <= first}>
            <span className="material-symbols-outlined" aria-hidden="true">{back}</span>
            <span>{t('simple-mode.prev')}</span>
          </button>
        )
      }
      <div className="pdf_input_wrapper">
        <input
          type="text"
          inputMode="numeric"
          value={value}
          onChange={e => setValue(e.currentTarget.value)}
          placeholder={`${page}/${last ?? '…'}`}
          aria-label={last ? t('pdf.page-of', { page, total: last }) : t('pdf.go-to-page')}
        />
        <button type="submit" className="material-symbols-outlined" aria-label={t('pdf.go-to-page')}>search</button>
      </div>
      {
        withButtons && (
          <button type="button" onClick={() => onPage(page + 1)} disabled={!last || page >= last}>
            <span>{t('simple-mode.next')}</span>
            <span className="material-symbols-outlined" aria-hidden="true">{forward}</span>
          </button>
        )
      }
    </form>
  );
};

export default PdfPager;
