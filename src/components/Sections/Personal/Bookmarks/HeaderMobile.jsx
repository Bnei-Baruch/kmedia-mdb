import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { Dialog } from '@headlessui/react';

import {
  MY_BOOKMARK_FILTER_FOLDER_ID,
  MY_BOOKMARK_FILTER_QUERY,
  MY_NAMESPACE_FOLDERS
} from '../../../../helpers/consts';
import { actions as filtersActions } from '../../../../redux/modules/bookmarkFilter';
import { getMyItemKey } from '../../../../helpers/my';
import FolderList from './Folders/List';
import {
  bookmarkFilterGetByKeySelector,
  myGetItemByKeySelector,
  settingsGetUIDirSelector,
  settingsGetLeftRightByDirSelector
} from '../../../../redux/selectors';

const BookmarkHeaderMobile = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState();

  const folder_id = useSelector(state => bookmarkFilterGetByKeySelector(state, MY_BOOKMARK_FILTER_FOLDER_ID));
  const query     = useSelector(state => bookmarkFilterGetByKeySelector(state, MY_BOOKMARK_FILTER_QUERY));

  const { key: fKey } = getMyItemKey(MY_NAMESPACE_FOLDERS, { id: folder_id });
  const folder        = useSelector(state => myGetItemByKeySelector(state, MY_NAMESPACE_FOLDERS, fKey));

  const dispatch = useDispatch();

  const handleSearch = query => dispatch(filtersActions.addFilter(MY_BOOKMARK_FILTER_QUERY, query));

  const handleToggle = () => setOpen(!open);

  const removeFolderFilter = e => {
    dispatch(filtersActions.deleteFilter(MY_BOOKMARK_FILTER_FOLDER_ID));
    e.stopPropagation();
  };

  const placeholder = !folder ? t('personal.bookmark.searchBookmarks') : `${t('personal.bookmark.filterByFolder')}: ${folder.name}`;

  const uiDir     = useSelector(settingsGetUIDirSelector);
  const leftRight = useSelector(settingsGetLeftRightByDirSelector);

  const trigger = (
    <div>
      <span
        className="inline-flex items-center cursor-pointer py-[10.5px] text-[18px] font-bold leading-none text-[#2185d0]"
        onClick={handleToggle}
      >
        <span className="material-symbols-outlined text-[18px]! text-[#767676] ltr:mr-[13.5px] rtl:ml-[13.5px]" data-icon="folder_open" aria-hidden="true" />
        {t('personal.bookmark.folders')}
        <span className="material-symbols-outlined text-[18px]! mx-[8px]" data-icon={leftRight === 'right' ? 'arrow_right' : 'arrow_left'} aria-hidden="true" />
      </span>
      {
        folder && (
          <span className="inline-flex items-center large no-border">
            {folder.name}
            <button
              aria-label={t('buttons.remove')}
              className="no-padding no-shadow inline-flex items-center border-none bg-transparent"
              onClick={removeFolderFilter}
            >
              <span className="material-symbols-outlined small text-gray-400 margin-left-8 margin-right-8" data-icon="cancel" aria-hidden="true" />
            </button>
          </span>
        )
      }
    </div>
  );

  return (
    <div className="p-[14px]">
      <h2 className="my_header justify-start! p-0! mb-[4px]! leading-[1.28571429em]">
        <span className="material-symbols-outlined display-iblock" data-icon="bookmark" aria-hidden="true" />
        {t('personal.bookmark.title')}
      </h2>

      {trigger}
      <Dialog open={!!open} onClose={handleToggle} className="relative">
        <div className="fixed inset-0 bg-black/30" aria-hidden="true"/>
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <Dialog.Panel className="relative mx-auto w-full max-w-lg rounded bg-white p-6" dir={uiDir}>
            <button aria-label={t('buttons.close')} className="absolute top-2 end-2" onClick={handleToggle}>
              <span className="material-symbols-outlined" data-icon="close" aria-hidden="true" />
            </button>
            <div className="no-padding">
              <div className="flex flex-wrap">
                <FolderList close={handleToggle}/>
              </div>
            </div>
          </Dialog.Panel>
        </div>
      </Dialog>
      <div className="relative bookmark_search_mobile">
        <span className="material-symbols-outlined pointer-events-none absolute ltr:left-0 rtl:right-0 top-1/2 -translate-y-1/2 w-[37px] text-center text-[16px]! opacity-50" data-icon="search" aria-hidden="true" />
        <input
          className="w-full rounded-[4px] py-[8px] ps-[42.74px] pe-[16px] text-[16px] leading-[1.21428571em]"
          placeholder={placeholder}
          defaultValue={query}
          onChange={e => handleSearch(e.target.value)}
        />
      </div>
    </div>
  );
};

export default BookmarkHeaderMobile;
