import { lazy, Suspense, useSyncExternalStore } from 'react';

const PdfClient = lazy(() => import('./pdfClient'));

export default function PDF(props) {
  const isClient = useSyncExternalStore(() => () => {}, () => true, () => false);

  if (!isClient) {
    // Without the app (bots, agents) the PDF is at least reachable.
    return props?.pdfFile ? <a href={props.pdfFile}>Download PDF</a> : null;
  }

  return (
    <Suspense fallback={null}>
      <PdfClient {...props} />
    </Suspense>
  );
}
