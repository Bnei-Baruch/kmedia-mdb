import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import CopyToClipboard from '../../../../shared/CopyToClipboard';
import { Popover } from '@headlessui/react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';

import ShareBar from '../../../../Share/ShareBar';
import { DeviceInfoContext } from '../../../../../helpers/app-contexts';
import useStateWithCallback from '../../../../../helpers/use-state-with-callback';
import { textPageGetUrlInfoSelector } from '../../../../../redux/selectors';
import { POPOVER_CONFIRMATION_TIMEOUT } from '../../../../../helpers/consts';
import { getQuery } from '../../../../../helpers/url';

let timeout;
const ShareScanBtn = () => {
  const { t }              = useTranslation();
  const { isMobile } = useContext(DeviceInfoContext);

  const [isCopyOpen, setIsCopyOpen] = useStateWithCallback(false, isCopyOpen => {
    if (isCopyOpen) {
      timeout = setTimeout(() => setIsCopyOpen(false), POPOVER_CONFIRMATION_TIMEOUT);
    }
  });

  const { scanPage } = getQuery(useLocation());
  let { url } = useSelector(textPageGetUrlInfoSelector);
  if (url) {
    const _url = new URL(url);
    _url.searchParams.set('scan', true);
    if (Number(scanPage) > 1) _url.searchParams.set('scanPage', scanPage);
    url = _url.toString();
  }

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
    <Popover className="share-bar relative">
      <Popover.Button className="scan_btn">
        <span className="material-symbols-outlined" data-icon="share" aria-hidden="true" />
        {t('page-with-text.buttons.web.share')}
      </Popover.Button>
      <Popover.Panel className="absolute z-10 mt-2">
        <ShareBar
          url={url}
          buttonSize={buttonSize}
          messageTitle={t('sources-library.share-title')}
        />
        <div className="share-bar__message text_ellipsis rounded bg-blue-50 p-2 small mt-2">
          {url}
        </div>
        <div className="relative inline-block mt-2">
          <CopyToClipboard text={url} onCopy={handleCopied}>
            <button className="px-3 py-1 small rounded border border-gray-300 hover:bg-gray-50">
              {t('buttons.copy')}
            </button>
          </CopyToClipboard>
          {isCopyOpen && (
            <div className="absolute z-10 bottom-full left-1/2 -translate-x-1/2 mb-2 rounded bg-gray-800 px-3 py-1 small text-white whitespace-nowrap">
              {t('messages.link-copied-to-clipboard')}
            </div>
          )}
        </div>
      </Popover.Panel>
    </Popover>
  );
};

export default ShareScanBtn;
