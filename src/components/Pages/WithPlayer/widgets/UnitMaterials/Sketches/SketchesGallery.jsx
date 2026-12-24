import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import ImageGallery from 'react-image-gallery';
import { settingsGetUIDirSelector } from '../../../../../../redux/selectors';
import logger from '../../../../../../logger/logger.js';

const NAMESPACE = 'SketchesGallery';

const SketchesGallery = ({ items }) => {
  const { t } = useTranslation();
  const uiDir = useSelector(settingsGetUIDirSelector);

  const handleImageError = event => logger.error(NAMESPACE, 'Image Gallery loading error ', event.target);

  const renderLeftNav = (onClick, disabled) => (
    <button
      aria-label={t('buttons.previous')}
      className="image-gallery-left-nav bg-black text-white px-2 py-1 rounded small"
      disabled={disabled}
      onClick={onClick}
    >
      <span className="material-symbols-outlined" data-icon="chevron_left" aria-hidden="true" />
    </button>
  );

  const renderRightNav = (onClick, disabled) => (
    <button
      aria-label={t('buttons.next')}
      className="image-gallery-right-nav bg-black text-white px-2 py-1 rounded small"
      disabled={disabled}
      onClick={onClick}
    >
      <span className="material-symbols-outlined" data-icon="chevron_right" aria-hidden="true" />
    </button>
  );

  const renderFullscreenButton = (onClick, isFullscreen) => (
    <button
      aria-label={t(isFullscreen ? 'page-with-text.buttons.web.fullscreen-off' : 'page-with-text.buttons.web.fullscreen-on')}
      className="image-gallery-fullscreen-button bg-black text-white px-2 py-1 rounded small"
      onClick={onClick}
    >
      <span className="material-symbols-outlined" data-icon={isFullscreen ? 'fullscreen_exit' : 'fullscreen'} aria-hidden="true" />
    </button>
  );

  return (
    <ImageGallery
      lazyLoad
      showFullscreenButton
      isRTL={uiDir === 'rtl'}
      items={items}
      thumbnailPosition="top"
      showPlayButton={false}
      showBullets={false}
      showIndex={items.length > 1}
      showThumbnails={items.length > 1}
      onImageError={handleImageError}
      renderLeftNav={renderLeftNav}
      renderRightNav={renderRightNav}
      renderFullscreenButton={renderFullscreenButton}
    />
  );
};

export default SketchesGallery;
