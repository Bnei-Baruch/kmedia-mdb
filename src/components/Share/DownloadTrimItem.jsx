import { useState, useContext } from 'react';
import { faDownload, faCopy } from '@fortawesome/free-solid-svg-icons';
import { Popover, PopoverPanel } from '@headlessui/react';
import { useTranslation } from 'react-i18next';
import CopyToClipboard from '../shared/CopyToClipboard';
import { DeviceInfoContext } from '../../helpers/app-contexts';
import Icon from '../Icon';
import { POPOVER_CONFIRMATION_TIMEOUT } from '../../helpers/consts';

const DownloadTrimItem = ({ item, pos }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  const { link, download, name } = item;
  const { isMobile }       = useContext(DeviceInfoContext);

  const handleCopy = () => {
    setOpen(true);
    setTimeout(() => setOpen(false), POPOVER_CONFIRMATION_TIMEOUT);
  };

  return (
    <div className="flex py-3" key={`file_${pos}`}>
      <div className={isMobile ? 'flex-[11]' : 'flex-[13]'}>
        {`${pos}. ${name}`}
      </div>
      <div className={`${isMobile ? 'flex-[5]' : 'flex-[3]'} flex items-center justify-end gap-2`}>
        {/* Not a Headless UI PopoverButton: its onClick calls preventDefault(),
            which cancels the link navigation and breaks the download. */}
        <div
          className="relative inline-block"
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
        >
          <a
            href={download}
            aria-label={t('player.download.download-button')}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center px-2 py-1 border border-blue-500 text-blue-500 rounded hover:bg-blue-50"
          >
            <Icon icon={faDownload} />
          </a>
          {showTooltip && (
            <div
              role="tooltip"
              className="absolute z-50 bottom-full mb-1 left-1/2 -translate-x-1/2 rounded bg-gray-800 text-white shadow-lg px-2 py-1 text-xs whitespace-nowrap"
            >
              {t('player.download.download-button')}
            </div>
          )}
        </div>
        <Popover className="relative inline-block">
          <div className="inline-block">
            <CopyToClipboard text={link} onCopy={handleCopy}>
              <button
                aria-label={t('buttons.copy')}
                className="inline-flex items-center justify-center px-2 py-1 border border-blue-500 text-blue-500 rounded hover:bg-blue-50"
              >
                <Icon icon={faCopy} />
              </button>
            </CopyToClipboard>
          </div>
          {open && (
            <PopoverPanel
              static
              className="absolute z-50 top-full mt-1 right-0 rounded bg-white shadow-lg border border-gray-200 px-3 py-2 small whitespace-nowrap"
            >
              {t('messages.link-copied-to-clipboard')}
            </PopoverPanel>
          )}
        </Popover>
      </div>
    </div>
  );
};

export default DownloadTrimItem;
