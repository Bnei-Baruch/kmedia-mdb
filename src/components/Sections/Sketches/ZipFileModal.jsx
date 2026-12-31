import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@headlessui/react';
import ImageGallery from 'react-image-gallery';
import FallbackImage from '../../shared/FallbackImage';
import { assetUrl } from '../../../helpers/urls';
import { imageGalleryItem } from '../../Pages/WithPlayer/widgets/UnitMaterials/Sketches/helper';
import { settingsGetUIDirSelector, assetsNestedGetZipByIdSelector } from '../../../redux/selectors';

const ZipFileModal = ({ id, path }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const getZipById = useSelector(assetsNestedGetZipByIdSelector);
  const uiDir      = useSelector(settingsGetUIDirSelector);
  const ref        = useRef();

  const { data: { uniq, full } } = getZipById(id);

  const uniqIdx  = uniq.findIndex(x => x.path === path);
  const prev     = uniq?.[uniqIdx - 1] || null;
  const startIdx = prev ? full.findIndex(x => x.path === prev.path) + 1 : 0;
  const endIdx   = full.findIndex(x => x.path === path);

  const items = full.slice(startIdx, endIdx + 1).map(imageGalleryItem);

  const renderLeftNav = (onClick, disabled) => (
    <button
      aria-label={t('buttons.previous')}
      className="image-gallery-left-nav bg-black text-white small px-3 py-1 rounded"
      disabled={disabled}
      onClick={onClick}
    >
      <span className="material-symbols-outlined" data-icon="chevron_left" aria-hidden="true" />
    </button>
  );

  const renderRightNav = (onClick, disabled) => (
    <button
      aria-label={t('buttons.next')}
      className="image-gallery-right-nav bg-black text-white small px-3 py-1 rounded"
      disabled={disabled}
      onClick={onClick}
    >
      <span className="material-symbols-outlined" data-icon="chevron_right" aria-hidden="true" />
    </button>
  );

  const renderFullscreenButton = (onClick, isFullscreen) => (
    <button
      aria-label={t(isFullscreen ? 'page-with-text.buttons.web.fullscreen-off' : 'page-with-text.buttons.web.fullscreen-on')}
      className="image-gallery-fullscreen-button bg-black text-white small px-3 py-1 rounded"
      onClick={onClick}
    >
      <span className="material-symbols-outlined" data-icon={isFullscreen ? 'compress' : 'expand'} aria-hidden="true" />
    </button>
  );

  return (
    <>
      <FallbackImage
        src={assetUrl(path.substring(8))}
        width={280}
        className="unit-logo"
        onClick={() => setOpen(true)}
      />
      <Dialog open={open} onClose={() => setOpen(false)} className="relative">
        <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <Dialog.Panel className="bg-white rounded shadow-xl max-w-3xl w-full p-4 relative" dir={uiDir}>
            <button
              aria-label={t('buttons.close')}
              className="absolute top-2 end-2 text-gray-500 hover:text-black"
              onClick={() => setOpen(false)}
            >
              <span className="material-symbols-outlined" data-icon="close" aria-hidden="true" />
            </button>
            <ImageGallery
              startIndex={items.length - 1}
              ref={ref}
              lazyLoad
              showFullscreenButton
              isRTL={uiDir === 'rtl'}
              items={items}
              thumbnailPosition="top"
              showPlayButton={false}
              showBullets={false}
              showIndex={items.length > 1}
              showThumbnails={items.length > 1}
              renderLeftNav={renderLeftNav}
              renderRightNav={renderRightNav}
              renderFullscreenButton={renderFullscreenButton}
            />
          </Dialog.Panel>
        </div>
      </Dialog>
    </>
  );
};

export default ZipFileModal;
