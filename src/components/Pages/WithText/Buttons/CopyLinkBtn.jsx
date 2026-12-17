import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import CopyToClipboard from '../../../shared/CopyToClipboard';
import ToolbarBtnTooltip from './ToolbarBtnTooltip';
import { useSelector } from 'react-redux';
import { textPageGetUrlInfoSelector, textPageGetFileSelector } from '../../../../redux/selectors';
import { POPOVER_CONFIRMATION_TIMEOUT } from '../../../../helpers/consts';

let timeout;
const CopyLinkBtn = () => {
  const { t } = useTranslation();

  const { select, search, url } = useSelector(textPageGetUrlInfoSelector);
  const noFile                  = !useSelector(textPageGetFileSelector);

  const [urlWithParams, setUrlWithParams] = useState(url);
  const [open, setOpen]                   = useState(false);

  useEffect(() => {
    if (!url) return;

    const _url = new URL(url);

    const properties = { ...select, ...search };
    for (const key in properties) {
      _url.searchParams.set(key, properties[key]);
    }

    setUrlWithParams(_url.toString());
  }, [select, search, url]);

  const handleCopied = () => {
    clearTimeout(timeout);
    setOpen(true);
    timeout = setTimeout(() => setOpen(false), POPOVER_CONFIRMATION_TIMEOUT);
  };

  return (
    <div className="relative inline-block">
      <CopyToClipboard text={urlWithParams} onCopy={handleCopied}>
        <ToolbarBtnTooltip
          textKey="copy-link"
          className="text_mark_on_select_btn"
          disabled={noFile}
          icon={<span className="material-symbols-outlined" data-icon="link" aria-hidden="true" />}
        />
      </CopyToClipboard>
      {open && (
        <div className="absolute z-10 bottom-full left-1/2 -translate-x-1/2 mb-2 rounded bg-gray-800 px-3 py-1 small text-white whitespace-nowrap">
          {t('messages.link-copied-to-clipboard')}
        </div>
      )}
    </div>
  );
};

export default CopyLinkBtn;
