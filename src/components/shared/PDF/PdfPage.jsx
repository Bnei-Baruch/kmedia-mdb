import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Document, Page } from 'react-pdf';
import 'react-pdf/dist/Page/TextLayer.css';

import './pdfWorker';
import { ErrorSplash, LoadingSplash } from '../Splash/Splash';

// The smallest zoom drawn: the text settings allow down to 0.
const MIN_ZOOM = 0.25;

// Follows an element's width, also when the layout changes without a window resize.
const useWidth = ref => {
  const [width, setWidth] = useState();

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const measure = () => setWidth(el.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return width;
};

/**
 * One page of a PDF (1-based), drawn for the container's width times `zoom`. Drawing again at
 * each zoom keeps the page sharp; the text layer lets the reader select, copy and search it.
 * A document or page that fails to load shows an error; it never moves to another page.
 */
const PdfPage = ({ file, page, zoom = 1, onNumPages }) => {
  const { t }                   = useTranslation();
  const ref                     = useRef(null);
  const width                   = useWidth(ref);
  const [numPages, setNumPages] = useState();

  const failed  = <ErrorSplash text={t('messages.server-error')} subtext={t('messages.failed-to-load-pdf-file')} />;
  const loading = <LoadingSplash text={t('messages.loading')} subtext={t('messages.loading-subtext')} />;

  const onLoadSuccess = ({ numPages: n }) => {
    setNumPages(n);
    onNumPages?.(n);
  };

  return (
    <div ref={ref} className="pdf_page" dir="ltr">
      <Document file={file} onLoadSuccess={onLoadSuccess} error={failed} loading={loading}>
        {
          numPages && width && (
            <Page
              pageNumber={Math.min(Math.max(page, 1), numPages)}
              width={width * Math.max(zoom, MIN_ZOOM)}
              renderAnnotationLayer={false}
              error={failed}
              loading={loading}
            />
          )
        }
      </Document>
    </div>
  );
};

export default PdfPage;
