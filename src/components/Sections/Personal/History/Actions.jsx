import { useState, useRef } from 'react';

import { useClickOutside } from '../../../shared/useClickOutside';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';

import { removeMy } from '../../../../redux/modules/my';
import { MY_NAMESPACE_HISTORY } from '../../../../helpers/consts';
import PlaylistInfo from '../../../Pages/WithPlayer/widgets/Info/SavePlaylistItemBtn';
import { getMyItemKey } from '../../../../helpers/my';
import { stopBubbling } from '../../../../helpers/utils';

const Actions = ({ history }) => {
  const { t } = useTranslation();
  const [open, setOpen]          = useState();
  const dispatch                 = useDispatch();
  const menuRef                  = useRef(null);
  const { id, content_unit_uid } = history;
  const { key }                  = getMyItemKey(MY_NAMESPACE_HISTORY, history);

  const removeItem = e => {
    stopBubbling(e);
    dispatch(removeMy(MY_NAMESPACE_HISTORY, { id, key }));
  };

  const handleOpen = e => {
    stopBubbling(e);
    setOpen(true);
  };

  const handleClose = e => {
    if (e) stopBubbling(e);
    setOpen(false);
  };

  useClickOutside(() => setOpen(false), [menuRef]);

  return (
    <div className="relative inline-block cu_item_dropdown" ref={menuRef}>
      <button aria-label={t('buttons.more')} className="p-1" onClick={open ? handleClose : handleOpen}>
        <span className="material-symbols-outlined" data-icon="more_vert" aria-hidden="true" />
      </button>
      {/* keep mounted when closed: the save-to-playlist modal lives inside */}
      <div className={`absolute end-0 z-10 mt-1 w-48 rounded border border-gray-200 bg-white shadow-lg ${open ? '' : 'hidden'}`}>
        <div className="px-4 py-2">
          <PlaylistInfo cuID={content_unit_uid} t={t} handleClose={handleClose}/>
        </div>
        <button
          className="flex w-full items-center gap-2 px-4 py-2 text-left small hover:bg-gray-100"
          onClick={removeItem}
        >
          <span className="material-symbols-outlined text-base" data-icon="cancel" aria-hidden="true" />
          {t('personal.removeHistory')}
        </button>
      </div>
    </div>
  );
};

export default Actions;
