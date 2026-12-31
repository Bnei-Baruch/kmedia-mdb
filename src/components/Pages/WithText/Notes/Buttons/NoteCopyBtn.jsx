import { useTranslation } from 'react-i18next';
import CopyWithPopupBtn from '../../../../shared/CopyWithPopupBtn';

const NoteCopyBtn = ({ text }) => {
  const { t } = useTranslation();

  return (
    <CopyWithPopupBtn text={text}>
      <button className="clear_button" aria-label={t('buttons.copy')}>
        <span className="material-symbols-outlined" data-icon="file_copy" aria-hidden="true" />
      </button>
    </CopyWithPopupBtn>
  );
};

export default NoteCopyBtn;
