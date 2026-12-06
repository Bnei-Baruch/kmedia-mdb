import React, { useContext } from 'react';
import clsx from 'clsx';

import { Grid, Container, Divider } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import PlaylistHeader from './PlaylistHeader';
import Info from '../widgets/Info/Info';
import Materials from '../widgets/UnitMaterials/Materials';
import PlaylistItems from './PlaylistItems';
import Recommended from '../widgets/Recommended/Main/Recommended';
import { DeviceInfoContext } from '../../../../helpers/app-contexts';
import { getEmbedFromQuery, hasPlayableFile, EMBED_TYPE_PLAYER, EMBED_TYPE_PLAYLIST } from '../../../../helpers/player';
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { playlistGetInfoSelector, playlistGetPlayedSelector } from '../../../../redux/selectors';

// Shown instead of the player when the unit has no mp4/mp3/HLS (e.g. only old WMV)
const NoPlayableFiles = () => {
  const { t } = useTranslation();
  return <div className="player__no-playable">{t('messages.no-playable-files')}</div>;
};

const PlaylistPage = ({ playerContainer }) => {
  const { isMobileDevice } = useContext(DeviceInfoContext);
  const location           = useLocation();
  const { isReady }        = useSelector(playlistGetInfoSelector);
  const { cuId }      = useSelector(playlistGetInfoSelector);
  const played             = useSelector(playlistGetPlayedSelector);
  const { embed, type }    = getEmbedFromQuery(location);

  if (embed && type === EMBED_TYPE_PLAYER) return playerContainer;
  if (type === EMBED_TYPE_PLAYLIST) {
    return (
      <Container className="avbox">
        <div id="avbox_playlist">
          <PlaylistHeader />
        </div>
        {isReady && playerContainer}
      </Container>
    );
  }

  const computerWidth = !isMobileDevice ? 10 : 16;

  return (
    <Grid padded={!isMobileDevice} className="avbox">
      <Grid.Column
        mobile={16}
        tablet={computerWidth}
        computer={computerWidth}
        className={clsx({ 'is-fitted': isMobileDevice })}>
        <div id="avbox_playlist">
          <PlaylistHeader/>
        </div>
        {isReady && (hasPlayableFile(played) ? playerContainer : <NoPlayableFiles/>)}
        <Container id="unit_container">
          <Info/>
          <Materials/>
        </Container>
      </Grid.Column>
      {
        !isMobileDevice && (
          <Grid.Column width={6}>
            {isReady && <PlaylistItems/>}
            <Divider hidden/>
            {isReady && <Recommended cuId={cuId} filterOutUnits={[]}/>}
          </Grid.Column>
        )
      }
    </Grid>
  );
};

export default PlaylistPage;
