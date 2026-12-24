import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@headlessui/react';
import NeedToLogin from '../../../../Sections/Personal/NeedToLogin';
import { settingsGetUIDirSelector } from '../../../../../redux/selectors';

const NeedToLoginModal = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const uiDir           = useSelector(settingsGetUIDirSelector);
  const handleClose     = () => setOpen(false);
  return (
    <Dialog
      open={open}
      onClose={handleClose}
      className="relative"
    >
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-4" dir={uiDir}>
        <Dialog.Panel className="bg-white rounded-lg shadow-xl max-w-lg w-full p-6 relative">
          <button
            aria-label={t('buttons.close')}
            className="absolute top-2 end-2"
            onClick={handleClose}
          >
            <span className="material-symbols-outlined" data-icon="close" aria-hidden="true" />
          </button>
          <NeedToLogin/>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
};

export default NeedToLoginModal;
