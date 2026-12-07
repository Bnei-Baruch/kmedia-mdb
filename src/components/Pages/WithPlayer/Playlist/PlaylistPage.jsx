import { useContext } from 'react';

import PlaylistHeader from './PlaylistHeader';
import Info from '../widgets/Info/Info';
import Materials from '../widgets/UnitMaterials/Materials';
import PlaylistItems from './PlaylistItems';
import Recommended from '../widgets/Recommended/Main/Recommended';
import { DeviceInfoContext } from '../../../../helpers/app-contexts';
import { getEmbedFromQuery, EMBED_TYPE_PLAYER, EMBED_TYPE_PLAYLIST } from '../../../../helpers/player';
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { playlistGetInfoSelector } from '../../../../redux/selectors';
import useLessonMarkup from '../widgets/LessonFlow/useLessonMarkup';
import LessonFlowPanel from '../widgets/LessonFlow/LessonFlowPanel';
import NowNext from '../widgets/LessonFlow/NowNext';
import { PlayerPlaceholder } from '../../../Player/PlayerContainer';

const PlaylistPage = ({ playerContainer }) => {
  const { isMobile } = useContext(DeviceInfoContext);
  const location = useLocation();
  const { isReady } = useSelector(playlistGetInfoSelector);
  const { cuId } = useSelector(playlistGetInfoSelector);
  const { embed, type } = getEmbedFromQuery(location);
  const markup          = useLessonMarkup();

  if (embed && type === EMBED_TYPE_PLAYER) return playerContainer;
  if (type === EMBED_TYPE_PLAYLIST) {
    return (
      <div className="px-4 avbox">
        <PlaylistHeader />
        {isReady && playerContainer}
      </div>
    );
  }

  return (
    <div className='avbox avbox--grid'>
      <div className='avbox__main'>
        <PlaylistHeader />
        {/* keep the player's box while the playlist builds — otherwise the page jumps when it appears */}
        {isReady ? playerContainer : <PlayerPlaceholder />}
        {isReady && markup && <NowNext markup={markup} />}
        <div id="unit_container">
          <Info />
          <Materials />
        </div>
      </div>
      {
        !isMobile && (
          <div className="avbox__aside">
            {
              isReady && markup ? (
                <LessonFlowPanel
                  markup={markup}
                  playlist={(
                    <>
                      <PlaylistItems />
                      <div className="h-[30px]" />
                      <Recommended cuId={cuId} filterOutUnits={[]} />
                    </>
                  )}
                />
              ) : (
                <>
                  {isReady && <PlaylistItems />}
                  <div className="h-[30px]" />
                  {isReady && <Recommended cuId={cuId} filterOutUnits={[]} />}
                </>
              )
            }
          </div>
        )
      }
    </div>
  );
};

export default PlaylistPage;
