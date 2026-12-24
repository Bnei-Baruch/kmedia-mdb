import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { actions, NOTE_STATUS } from '../../../../../redux/modules/myNotes';

const NoteCloseBtn = () => {
  const { t }    = useTranslation();
  const dispatch = useDispatch();

  const handleClose = () => {
    dispatch(actions.setStatus(NOTE_STATUS.none));
    dispatch(actions.setSelected(null));
  };

  return (
    <button
      aria-label={t('buttons.close')}
      className="clear_button"
      onClick={handleClose}
    >
      <span className="material-symbols-outlined" data-icon="close" aria-hidden="true" />
    </button>
  );
};

export default NoteCloseBtn;
