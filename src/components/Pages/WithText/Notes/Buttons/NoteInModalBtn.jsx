import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { actions, NOTE_STATUS } from '../../../../../redux/modules/myNotes';
import { myNotesGetStatusSelector } from '../../../../../redux/selectors';

const NoteInModalBtn = () => {
  const { t }    = useTranslation();
  const dispatch = useDispatch();
  const status   = useSelector(myNotesGetStatusSelector);

  const active = status === NOTE_STATUS.editModal || status === NOTE_STATUS.modal;
  const handle = () => {
    switch (status) {
      case NOTE_STATUS.modal:
        dispatch(actions.setStatus(NOTE_STATUS.none));
        break;
      case NOTE_STATUS.editModal:
        dispatch(actions.setStatus(NOTE_STATUS.edit));
        break;
      case NOTE_STATUS.none:
        dispatch(actions.setStatus(NOTE_STATUS.modal));
        break;
      case NOTE_STATUS.edit:
        dispatch(actions.setStatus(NOTE_STATUS.editModal));
        break;
      default:
        dispatch(actions.setStatus(NOTE_STATUS.none));
    }
  };

  return (
    <button
      aria-label={t('buttons.expand')}
      className={`clear_button ${active ? 'active' : ''}`}
      onClick={handle}
    >
      <span className="material-symbols-outlined" data-icon="open_in_full" aria-hidden="true" />
    </button>
  );
};

export default NoteInModalBtn;
