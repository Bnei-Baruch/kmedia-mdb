import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { getQuery, stringify } from '../../../../../helpers/url';
import { physicalFile } from '../../../../../helpers/utils';
import { settingsGetUIDirSelector, textPageGetScanFileSelector } from '../../../../../redux/selectors';
import PdfView from '../../../../shared/PDF/PdfView';
import ScanToolbar from './ScanToolbar';
import { ScanZoomContext } from './ScanZoomContext';

// The page of the scan is `?scanPage=` (1 when missing), so it can be linked and Back steps through pages.
const ScanPDF = () => {
  const { t }                   = useTranslation();
  const location                = useLocation();
  const navigate                = useNavigate();
  const file                    = useSelector(textPageGetScanFileSelector);
  const uiDir                   = useSelector(settingsGetUIDirSelector);
  const { zoom }                = useContext(ScanZoomContext);
  const [numPages, setNumPages] = useState();

  const { scan, scanPage, ...rest } = getQuery(location);
  const page = Math.max(Number(scanPage) || 1, 1);

  const goTo  = p => navigate({ pathname: location.pathname, search: stringify({ ...rest, scan, scanPage: p }) });
  const close = () => navigate({ pathname: location.pathname, search: stringify(rest) });

  const [iconBack, iconForward] = uiDir === 'ltr' ? ['arrow_back', 'arrow_forward'] : ['arrow_forward', 'arrow_back'];

  return (
    <div className="text__scan">
      <ScanToolbar numPages={numPages} page={page} goToPage={goTo} close={close} />
      <div className="text__scan_content" dir={uiDir}>
        <div className="text__scan_prev_next">
          {
            numPages > 1 && (
              <button
                type="button"
                onClick={() => goTo(page - 1)}
                className="text__scan-left bg-blue-600 text-white rounded hover:bg-blue-700"
                disabled={page < 2}
                aria-label={t('simple-mode.prev')}
              >
                <span className="material-symbols-outlined" data-icon={iconBack} aria-hidden="true" />
              </button>
            )
          }
        </div>
        <div className="text__scan_pdf">
          <PdfView file={physicalFile(file)} page={page} zoom={zoom / 100} onNumPages={setNumPages} />
        </div>
        <div className="text__scan_prev_next">
          {
            numPages > 1 && (
              <button
                type="button"
                onClick={() => goTo(page + 1)}
                className="text__scan-right bg-blue-600 text-white rounded hover:bg-blue-700"
                disabled={page >= numPages}
                aria-label={t('simple-mode.next')}
              >
                <span className="material-symbols-outlined" data-icon={iconForward} aria-hidden="true" />
              </button>
            )
          }
        </div>
      </div>
    </div>
  );
};

export default ScanPDF;
