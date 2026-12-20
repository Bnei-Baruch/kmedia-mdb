import { useTranslation } from 'react-i18next';

const ResultsPageHeader = ({ pageNo, pageSize, total }) => {
  const { t } = useTranslation();
  let content;

  if (total === 0) {
    content = t('messages.no-results');
  } else if (total <= pageSize) {
    content = t('messages.pagination-results', { start: 1, end: total, total });
  } else {
    content = t('messages.pagination-results',
      {
        start: ((pageNo - 1) * pageSize) + 1,
        end: Math.min(total, pageNo * pageSize),
        total,
      }
    );
  }

  return <div className="p-[14px]">{content}</div>;
};


export default ResultsPageHeader;
