import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CopyToClipboard from '../../../shared/CopyToClipboard';
import { Popover } from '@headlessui/react';
import ToolbarPopoverButton from './ToolbarPopoverButton';
import { useSelector } from 'react-redux';

import ShareBar from '../../../Share/ShareBar';
import { DeviceInfoContext } from '../../../../helpers/app-contexts';
import useStateWithCallback from '../../../../helpers/use-state-with-callback';
import { textPageGetUrlInfoSelector, textPageGetFileSelector } from '../../../../redux/selectors';
import ToolbarBtnTooltip from './ToolbarBtnTooltip';
import { POPOVER_CONFIRMATION_TIMEOUT } from '../../../../helpers/consts';

const buildShareUrl = (url, params) => {
  const _url = new URL(url);
  for (const key in params) {
    _url.searchParams.set(key, params[key]);
  }

  return _url.toString();
};

// Mounted each time the popover opens, by mouse or keyboard, so the link has the selection of that moment.
const SharePanel = () => {
  const { t }              = useTranslation();
  const { isMobile } = useContext(DeviceInfoContext);

  const [isCopyOpen, setIsCopyOpen] = useStateWithCallback(false, isCopyOpen => {
    if (isCopyOpen) {
      timeout = setTimeout(() => setIsCopyOpen(false), POPOVER_CONFIRMATION_TIMEOUT);
    }
  });

  const { select, search, url } = useSelector(textPageGetUrlInfoSelector);

  const [urlWithParams] = useState(() => buildShareUrl(url, { ...select, ...search }));

  let timeout = undefined;

  const handleCopied = () => {
    clearPopupTimeout();
    setIsCopyOpen(true);
  };

  const clearPopupTimeout = () => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }
  };

  const buttonSize = isMobile ? 'tiny' : 'small';

  return (
    <>
      <ShareBar
        url={urlWithParams}
        buttonSize={buttonSize}
        messageTitle={t('sources-library.share-title')}
      />
      <div className="share-bar__message my-[11px] rounded bg-[#f8f8f9] py-[11px] px-[16.5px] text-[11px] shadow-[inset_0_0_0_1px_rgba(34,36,38,.22)]" dir="ltr">
        <div className="content">{urlWithParams}</div>
      </div>
      <div className="relative inline-block ms-[3.25px]">
        <CopyToClipboard text={urlWithParams} onCopy={handleCopied}>
          <button className="rounded bg-[#e0e1e2] py-[7.66px] px-[14.6px] text-[13px] leading-none font-bold text-black/60 hover:bg-[#cacbcd]">
            {t('buttons.copy')}
          </button>
        </CopyToClipboard>
        {isCopyOpen && (
          <div className="absolute z-10 bottom-full left-1/2 -translate-x-1/2 mb-2 rounded bg-gray-800 px-3 py-1 small text-white whitespace-nowrap">
            {t('messages.link-copied-to-clipboard')}
          </div>
        )}
      </div>
    </>
  );
};

const ShareTextBtn = () => {
  const noFile = !useSelector(textPageGetFileSelector);

  return (
    <Popover className="share-bar relative">
      <ToolbarPopoverButton textKey="share" disabled={noFile}>
        <ToolbarBtnTooltip
          textKey="share"
          className="text_mark_on_select_btn"
          disabled={noFile}
          icon={<span className="material-symbols-outlined" data-icon="share" aria-hidden="true" />}
        />
      </ToolbarPopoverButton>
      <Popover.Panel className="absolute z-10 end-0 mt-[10px] w-max bg-white rounded py-[11.66px] px-[14px] shadow-[0_2px_4px_0_rgba(34,36,38,.12),0_2px_10px_0_rgba(34,36,38,.15)]">
        <SharePanel />
      </Popover.Panel>
    </Popover>
  );
};

export default ShareTextBtn;
