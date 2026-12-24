import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { actions } from '../../../redux/modules/player';
import { PLAYER_OVER_MODES } from '../../../helpers/consts';
import { stopBubbling } from '../../../helpers/utils';

const CloseBtn = ({ className }) => {
  const { t }    = useTranslation();
  const dispatch = useDispatch();

  const handleClose = e => {
    stopBubbling(e);
    dispatch(actions.setOverMode(PLAYER_OVER_MODES.none));
  };

  return (
    <div className={className} role="button" aria-label={t('buttons.close')} onClick={handleClose}>
      <span className="material-symbols-outlined" data-icon="close" aria-hidden="true" />
    </div>
  );
};

export default CloseBtn;
