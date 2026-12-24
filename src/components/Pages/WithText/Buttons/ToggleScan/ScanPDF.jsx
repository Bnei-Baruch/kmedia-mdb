import { useState, useEffect, useRef, useCallback, useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getQuery, stringify } from '../../../../../helpers/url';
import { Document, Page } from 'react-pdf';
import '../../../../shared/PDF/pdfWorker';
import { ErrorSplash, LoadingSplash } from '../../../../shared/Splash/Splash';
import { physicalFile } from '../../../../../helpers/utils';
import { useSelector } from 'react-redux';
import { textPageGetScanFileSelector, settingsGetUIDirSelector } from '../../../../../redux/selectors';
import { useTranslation } from 'react-i18next';
import ScanToolbar from './ScanToolbar';
import { ScanZoomContext } from './ScanZoomContext';

const ScanPDF = () => {
  const { t }              = useTranslation();
  const location           = useLocation();
  const navigate           = useNavigate();
  // eslint-disable-next-line no-unused-vars
  const { scan: _scan, ...query } = getQuery(location);
  const file               = useSelector(textPageGetScanFileSelector);
  const ref                = useRef(null);

  const [width, setWidth]           = useState();
  const [numPages, setNumPages]     = useState();
  const [inputValue, setInputValue] = useState(1);
  const { zoom }                    = useContext(ScanZoomContext);
  const uiDir                       = useSelector(settingsGetUIDirSelector);

  useEffect(() => {
    if (!ref.current) {
      return null;
    }

    const setDivSize = () => setWidth(ref.current.getBoundingClientRect().width);
    setDivSize();
    window.addEventListener('resize', setDivSize);
    return () => {
      window.removeEventListener('resize', setDivSize);
    };
  }, []);

  const close = useCallback(() => {
    navigate({ pathname: location.pathname, search: stringify(query) });
  }, [query, location, navigate]);

  const pagePrev = () => setInputValue(inputValue - 1);
  const pageNext = () => setInputValue(inputValue + 1);
  const goToPage = useCallback(setInputValue, [setInputValue]);

  const onDocumentLoadSuccess         = ({ numPages: _numPages }) => setNumPages(_numPages);
  const _file                         = physicalFile(file);
  let iconBack, iconForward;
  if (uiDir === 'ltr') {
    iconBack    = 'arrow_back';
    iconForward = 'arrow_forward';
  } else {
    iconForward = 'arrow_back';
    iconBack    = 'arrow_forward';
  }

  return (
    <div className="text__scan">
      <ScanToolbar
        numPages={numPages}
        page={inputValue}
        goToPage={goToPage}
        close={close}
      />
      <div className="text__scan_content" dir={uiDir}>
        <div className="text__scan_prev_next">
          {
            numPages > 1 && (
              <button
                aria-label={t('buttons.previous')}
                onClick={pagePrev}
                className="text__scan-left bg-blue-600 text-white rounded hover:bg-blue-700"
                disabled={inputValue < 2}
              >
                <span className="material-symbols-outlined" data-icon={iconBack} aria-hidden="true" />
              </button>
            )
          }
        </div>
        <div className="text__scan_pdf" ref={ref} style={{ zoom: `${zoom}%` }}>
          <Document
            file={_file}
            onLoadSuccess={onDocumentLoadSuccess}
            error={<ErrorSplash text={t('messages.server-error')} subtext={t('messages.failed-to-load-pdf-file')}/>}
            loading={<LoadingSplash text={t('messages.loading')} subtext={t('messages.loading-subtext')}/>}
          >
            {
              numPages &&
              (
                <Page
                  width={width}
                  pageNumber={(inputValue)}
                  renderAnnotationLayer={false}
                  renderTextLayer={false}
                />
              )
            }
          </Document>
        </div>
        <div className="text__scan_prev_next">
          {
            numPages > 1 && (
              <button
                aria-label={t('buttons.next')}
                onClick={pageNext}
                className="text__scan-right bg-blue-600 text-white rounded hover:bg-blue-700"
                disabled={inputValue + 1 > numPages}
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
