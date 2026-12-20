import { useTranslation } from 'react-i18next';

import PdfPager from '../../../../shared/PDF/PdfPager';
import AddScanBookmarkBtn from './AddScanBookmarkBtn';
import DownloadScanBtn from './DownloadScanBtn';
import ScanBtnTpl from './ScanBtnTpl';
import ScanZoom from './ScanZoom';
import ShareScanBtn from './ShareScanBtn';

const ScanToolbar = ({ numPages, page, goToPage, close }) => {
  const { t } = useTranslation();

  return (
    <div className="text__scan_toolbar">
      <div className="btn_group">
        <DownloadScanBtn/>
        <div className="divider"></div>
        <AddScanBookmarkBtn/>
        <div className="divider"></div>
        <ShareScanBtn/>
      </div>
      <PdfPager page={page} last={numPages} onPage={goToPage} withButtons={false}/>
      <div className="btn_group">
        <ScanZoom/>
        <ScanBtnTpl
          onClick={close}
          icon="close"
          text={t('buttons.close')}
        />
        <div className="divider"></div>
      </div>
    </div>
  );
};

export default ScanToolbar;
