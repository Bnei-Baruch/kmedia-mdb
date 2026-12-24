import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { actions, NOTE_STATUS } from '../../../../../redux/modules/myNotes';

const NoteRemoveBtn = () => {
  const { t }        = useTranslation();
  const dispatch     = useDispatch();
  const handleRemove = () => {
    dispatch(actions.setStatus(NOTE_STATUS.remove));
  };

  return (
    <button
      aria-label={t('buttons.remove')}
      className="clear_button"
      onClick={handleRemove}
    >
      <span className="material-symbols-outlined" data-icon="delete" aria-hidden="true" />
    </button>
  );
};

export default NoteRemoveBtn;
