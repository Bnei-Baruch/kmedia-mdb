import { useContext } from 'react';
import { useSelector } from 'react-redux';

import { useTranslation } from 'react-i18next';
import { DeviceInfoContext } from '../../../helpers/app-contexts';
import { MT_AUDIO, PLAYER_OVER_MODES } from '../../../helpers/consts';
import { pause, play } from '../../../pkg/jwpAdapter/adapter';
import { playerGetFileSelector, playerGetOverModeSelector, playerIsPlaySelector } from '../../../redux/selectors';
import WebWrapTooltip from '../../shared/WebWrapTooltip';
import { PlayerContext } from '../PlayerContainerClient';

const PlayPauseBg = () => {
  const { t }                        = useTranslation();
  const ctx                          = useContext(PlayerContext);
  const { isMobile } = useContext(DeviceInfoContext);

  const isPlay   = useSelector(playerIsPlaySelector);
  const mode     = useSelector(playerGetOverModeSelector);
  const { type } = useSelector(playerGetFileSelector) || false;

  const handleClick = () => {
    isPlay ? pause() : play()?.play();
  };

  const handleMouseMove = () => ctx.showControls();

  return (
    <div
      className="controls__pause_bg"
      role="button"
      aria-label={t(`player.controls.${isPlay ? 'pause' : 'play'}`)}
      onClick={handleClick}
      onMouseMove={handleMouseMove}
    >
      {
        (mode === PLAYER_OVER_MODES.firstTime || type === MT_AUDIO || isMobile) && (
          <WebWrapTooltip
            content={t(`player.controls.${isPlay ? 'pause' : 'play'}`)}
            trigger={
              <div className="controls__pause">
                <span className="material-symbols-outlined" data-icon={isPlay ? 'pause' : 'play_arrow'} aria-hidden="true" />
              </div>
            }
          />
        )
      }
    </div>
  );
};

export default PlayPauseBg;
