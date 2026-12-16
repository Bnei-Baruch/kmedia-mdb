import Page from './Page';
import { useTranslation } from 'react-i18next';
import { getWipErr } from '../../../shared/WipErr/WipErr';
import useBuildMyPlaylist from './useBuildMyPlaylist';

const PlaylistMyContainer = ({ playerContainer }) => {
  const { t }            = useTranslation();
  const { isEmpty, err } = useBuildMyPlaylist();
  if (err)
    return getWipErr(false, err);

  if (isEmpty)
    return <h2 className="text-xl font-bold">{t('personal.playlistNoResult')}</h2>;

  return <Page playerContainer={playerContainer} />;
};

export default PlaylistMyContainer;
