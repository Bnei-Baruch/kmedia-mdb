import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { ScanZoomContext } from './ScanZoomContext';
import ScanBtnTpl from './ScanBtnTpl';

export const MIN_SCAN_ZOOM = 50;
export const MAX_SCAN_ZOOM = 300;
const STEP                 = 10;

const ScanZoom = () => {
  const { t }             = useTranslation();
  const { zoom, setZoom } = useContext(ScanZoomContext);

  return (
    <div className="btn_group">
      <ScanBtnTpl onClick={() => setZoom(Math.max(zoom - STEP, MIN_SCAN_ZOOM))} icon="zoom_out" label={t('pdf.zoom-out')} disabled={zoom <= MIN_SCAN_ZOOM}/>
      <span>{`${zoom}%`}</span>
      <ScanBtnTpl onClick={() => setZoom(Math.min(zoom + STEP, MAX_SCAN_ZOOM))} icon="zoom_in" label={t('pdf.zoom-in')} disabled={zoom >= MAX_SCAN_ZOOM}/>
    </div>
  );
};

export default ScanZoom;
