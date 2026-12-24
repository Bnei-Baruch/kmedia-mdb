import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { actions, NOTE_STATUS } from '../../../../../redux/modules/myNotes';
import { myNotesGetStatusSelector } from '../../../../../redux/selectors';

const NoteEditBtn = () => {
  const { t }    = useTranslation();
  const status   = useSelector(myNotesGetStatusSelector);
  const dispatch = useDispatch();

  const active = status === NOTE_STATUS.editModal || status === NOTE_STATUS.edit;

  const handleEdit = () => {
    switch (status) {
      case NOTE_STATUS.modal:
        dispatch(actions.setStatus(NOTE_STATUS.editModal));
        break;
      case NOTE_STATUS.editModal:
        dispatch(actions.setStatus(NOTE_STATUS.modal));
        break;
      case NOTE_STATUS.none:
        dispatch(actions.setStatus(NOTE_STATUS.edit));
        break;
      case NOTE_STATUS.edit:
        dispatch(actions.setStatus(NOTE_STATUS.none));
        break;
      default:
        dispatch(actions.setStatus(NOTE_STATUS.none));
    }
  };

  return (
    <button
      aria-label={t('buttons.edit')}
      className={`clear_button ${active ? 'active' : ''}`}
      onClick={handleEdit}
    >
      <span className="material-symbols-outlined" data-icon="edit" aria-hidden="true" />
    </button>
  );
};

export default NoteEditBtn;
