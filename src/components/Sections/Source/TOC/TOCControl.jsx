import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { actions } from '../../../../redux/modules/textPage';
import TocToggleBtn from './TocToggleBtn';

const TocControl = ({ textKey }) => {
  const { t }       = useTranslation();
  const dispatch    = useDispatch();
  const handleClose = () => dispatch(actions.setTocIsActive());

  return (
    <div className="toc_control max-sm:justify-end">
      <TocToggleBtn withText={false} textKey={textKey} />
      <button
        aria-label={t('buttons.close')}
        className="toc_close p-1"
        onClick={handleClose}
      >
        <span className="material-symbols-outlined" data-icon="close" aria-hidden="true" />
      </button>
    </div>

  );
};

export default TocControl;
