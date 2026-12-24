import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { Dialog } from '@headlessui/react';
import { clsx } from 'clsx';

import { editMy, removeMy } from '../../../../../redux/modules/my';
import { MY_NAMESPACE_FOLDERS } from '../../../../../helpers/consts';
import { getMyItemKey } from '../../../../../helpers/my';
import { stopBubbling } from '../../../../../helpers/utils';
import { settingsGetUIDirSelector } from '../../../../../redux/selectors';

const FolderItem = ({ folder, selectedId, selectFolder }) => {
  const { t } = useTranslation();
  const [edit, setEdit] = useState();
  const [name, setName] = useState();
  const [confirm, setConfirm] = useState();

  const uiDir = useSelector(settingsGetUIDirSelector);

  const { id } = folder;
  const { key } = getMyItemKey(MY_NAMESPACE_FOLDERS, folder);

  const isAll = id === 'all';
  const isSelect = isAll ? !selectedId : id === selectedId;

  const dispatch = useDispatch();

  const handleSelectFolder = () => selectFolder(isAll ? null : id);

  const handleEditFolder = () => {
    setEdit(true);
    setName(folder.name);
  };

  const handleChangeName = e => {
    stopBubbling(e);
    setName(e.target.value);
  };

  const handleKeyDown = e => {
    if (e.key === 'Enter') {
      handleUpdateFolder();
    }
  };

  const handleUpdateFolder = e => {
    if (e) stopBubbling(e);
    dispatch(editMy(MY_NAMESPACE_FOLDERS, { id, name }));
    setEdit(false);
  };

  const toggleConfirm = () => setConfirm(!confirm);

  const handleConfirmSuccess = () => dispatch(removeMy(MY_NAMESPACE_FOLDERS, { id, key }));

  return (
    <div className={clsx('group flex flex_nowrap items-center justify-between min-h-[45px] p-[7px]', { 'bg-[rgba(66,131,202,.16)]': isSelect })} key={id}>
      <div className="flex-1 flex items-center gap-[3.5px] cursor-pointer" onClick={handleSelectFolder}>
        {!edit && <span className="material-symbols-outlined text-[17px]!" data-icon="folder_open" aria-hidden="true" />}
        {
          !edit ? folder.name : (
            <input
              className="w-full rounded border border-gray-300 px-2 py-1"
              onChange={handleChangeName}
              onClick={stopBubbling}
              onKeyDown={handleKeyDown}
              onFocus={e => e.target.select()}
              defaultValue={folder.name}
            />
          )
        }
      </div>
      {
        isAll ? null : (
          <div className={clsx('flex gap-1 flex-nowrap items-center', { 'invisible group-hover:visible': !edit })}>
            {
              edit ?
                (
                  <button aria-label={t('buttons.save')} className="cursor-pointer rounded-[4px] p-[8.25px] leading-none text-black/60" onClick={handleUpdateFolder}>
                    <span className="material-symbols-outlined text-[14px]!" data-icon="check" aria-hidden="true" />
                  </button>
                ) :
                (
                  <button aria-label={t('buttons.edit')} className="cursor-pointer rounded-[4px] p-[8.25px] leading-none text-black/60" onClick={handleEditFolder}>
                    <span className="material-symbols-outlined text-[14px]!" data-icon="edit" aria-hidden="true" />
                  </button>
                )
            }
            <button aria-label={t('buttons.remove')} className="cursor-pointer rounded-[4px] p-[8.25px] leading-none text-black/60" onClick={toggleConfirm}>
              <span className="material-symbols-outlined text-[14px]!" data-icon="delete" aria-hidden="true" />
            </button>

            <Dialog open={!!confirm} onClose={toggleConfirm} className="relative">
              <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
              <div className="fixed inset-0 flex items-center justify-center p-4">
                <Dialog.Panel className="mx-auto max-w-sm rounded bg-white p-6" dir={uiDir}>
                  <p>{t('personal.bookmark.confirmRemoveFolder', { name: folder.name })}</p>
                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      className="rounded border border-gray-300 px-4 py-2 small"
                      onClick={toggleConfirm}
                    >
                      {t('buttons.cancel')}
                    </button>
                    <button
                      className="rounded bg-blue-500 px-4 py-2 small text-white"
                      onClick={handleConfirmSuccess}
                    >
                      {t('buttons.apply')}
                    </button>
                  </div>
                </Dialog.Panel>
              </div>
            </Dialog>
          </div>
        )
      }
    </div>
  );
};

export default FolderItem;
