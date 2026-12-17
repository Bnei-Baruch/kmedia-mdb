import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { textPageGetFileSelector } from '../../../redux/selectors';

// When the file shown (the text in the language being read) was last updated:
// translators use it to see which translations changed lately.
const TextFileUpdatedAt = () => {
  const { t } = useTranslation();
  const file  = useSelector(textPageGetFileSelector);

  if (!file?.updated_at) return null;

  return (
    // <aside>: about the text, not part of it (Chrome's Reading mode skips it).
    <aside className="text-file-updated-at">
      <time dateTime={file.updated_at}>
        {t('page-with-text.updated-at', { date: file.updated_at })}
      </time>
    </aside>
  );
};

export default TextFileUpdatedAt;
