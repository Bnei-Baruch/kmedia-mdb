import { lazy, Suspense, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

// pdf.js draws in the browser only, and is big: it loads when a PDF is shown.
const PdfPage = lazy(() => import('./PdfPage'));

const noSubscribe = () => () => {};

/**
 * A PDF page, drawn in the browser. The server render (and the first render in the browser, which
 * must match it) links to the file instead.
 */
const PdfView = ({ file, ...props }) => {
  const { t }    = useTranslation();
  const isClient = useSyncExternalStore(noSubscribe, () => true, () => false);

  if (!isClient) {
    return <a className="pdf_download" href={file}>{t('page-with-text.buttons.web.download')}</a>;
  }

  return (
    <Suspense fallback={null}>
      <PdfPage file={file} {...props} />
    </Suspense>
  );
};

export default PdfView;
