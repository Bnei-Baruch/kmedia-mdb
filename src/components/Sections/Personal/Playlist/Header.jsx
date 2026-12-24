import { useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@headlessui/react';

import { MY_NAMESPACE_PLAYLISTS } from '../../../../helpers/consts';
import Link from '../../../Language/MultiLanguageLink';
import { PlaylistPlay as PlaylistPlayIcon } from '../../../../images/icons';
import { useSelector } from 'react-redux';
import { settingsGetUIDirSelector } from '../../../../redux/selectors';

const PlaylistHeader = ({ confirmSuccess, save, playlist }) => {
  const { t } = useTranslation();
  const [isEditName, setIsEditName] = useState();
  const [name, setName] = useState();
  const [confirm, setConfirm] = useState();

  const uiDir = useSelector(settingsGetUIDirSelector);

  const handleChangeName = e => setName(e.target.value);

  const toggleEditName = () => {
    setName(playlist.name);
    setIsEditName(!isEditName);
  };

  const handleSave = () => {
    save(name);
    setIsEditName(false);
  };

  const remove = () => setConfirm(true);

  const handleConfirmCancel = () => setConfirm(false);

  return (
    <div className="px-4 bg-gray-100">
      <div className="summary-container gap-4">
        <div className="gap-2 flex items-center py-4">
          <PlaylistPlayIcon className="playlist_icon" />
          {isEditName && (
            <>
              <input
                type="text"
                value={name}
                onChange={handleChangeName}
                maxLength={30}
                className="rounded border border-gray-300 px-3 py-2"
              />
              <button
                className="button px-4 py-2 text-white uppercase"
                onClick={handleSave}
              >
                {t('buttons.save')}
              </button>
              <button
                className="rounded border border-gray-300 px-4 py-2"
                onClick={toggleEditName}
              >
                {t('buttons.cancel')}
              </button>
            </>
          )}
          <h2 className="my_header !p-0">
            {!isEditName ? playlist.name : ''}
            <span className="text-gray-500 text-lg font-normal ms-2">
              {`${playlist.total_items} ${t('pages.collection.items.programs-collection')}`}
            </span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button aria-label={t('personal.editPlaylist')} className="clear_button border-none bg-transparent" onClick={toggleEditName}>
            <span className="material-symbols-outlined text-2xl" data-icon="edit" aria-hidden="true" />
          </button>
          <Dialog open={!!confirm} onClose={handleConfirmCancel} className="relative">
            <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
            <div className="fixed inset-0 flex items-center justify-center p-4">
              <Dialog.Panel className="mx-auto max-w-sm rounded bg-white p-6" dir={uiDir}>
                <p>{t('personal.confirmRemovePlaylist', { name: playlist.name })}</p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    className="rounded border border-gray-300 px-4 py-2 small"
                    onClick={handleConfirmCancel}
                  >
                    {t('buttons.cancel')}
                  </button>
                  <button
                    className="rounded bg-blue-500 px-4 py-2 small text-white"
                    onClick={confirmSuccess}
                  >
                    {t('buttons.apply')}
                  </button>
                </div>
              </Dialog.Panel>
            </div>
          </Dialog>
          <button aria-label={t('buttons.remove')} className="clear_button border-none bg-transparent" onClick={remove}>
            <span className="material-symbols-outlined text-2xl" data-icon="delete" aria-hidden="true" />
          </button>
        </div>
      </div>
      {
        (playlist.total_items > 0) && (<Link to={`/${MY_NAMESPACE_PLAYLISTS}/${playlist.id}`}>
          <button className="clear_button inline-flex items-center border-none bg-transparent">
            <span className="material-symbols-outlined text-3xl margin-left-8 margin-right-8" data-icon="play_circle" aria-hidden="true" />
            {t('personal.playAll')}
          </button>
        </Link>)
      }
    </div>
  );
};

PlaylistHeader.propTypes = {
  playlist: PropTypes.object.isRequired,
  confirmSuccess: PropTypes.func,
  save: PropTypes.func
};

export default PlaylistHeader;
