import { useCallback } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { getWipErr } from '../../shared/WipErr/WipErr';
import { FrownSplash } from '../../shared/Splash/Splash';
import { isEmpty, isToday } from '../../../helpers/utils';
import dayjs from '../../../helpers/dayjs';
import { SectionLogo } from '../../../helpers/images';
import logger from '../../../logger/logger.js';
import {
  mdbGetDenormCollectionWUnitsSelector,
  mdbGetDenormContentUnitSelector,
  settingsGetUILangSelector
} from '../../../redux/selectors';
import { useSimpleModeQuery } from '../../../redux/api/simpleMode';
import { useInterval } from '../../../helpers/timer';

const NAMESPACE = 'SimpleModeList';

const SimpleModeList = ({ filesLanguages, renderUnit, selectedDate }) => {
  const { t } = useTranslation();
  const uiLanguage = useSelector(settingsGetUILangSelector);

  // The date as the server render asks it, so the browser reuses its answer.
  const { isError, isLoading, isSuccess, error, data, refetch } = useSimpleModeQuery({
    date: dayjs(selectedDate).format('YYYY-MM-DD'),
    uiLanguage,
    contentLanguages: filesLanguages
  });

  // Today's list grows during the day: ask again every minute.
  const callback = useCallback(() => isToday(selectedDate) && refetch(), [selectedDate, refetch]);
  useInterval(callback, 60 * 1000);

  const dataLessons = isSuccess ? data.lessons : [];
  const dataOthers = isSuccess ? data.others : [];
  const lessons = useSelector(state => dataLessons.map(x => mdbGetDenormCollectionWUnitsSelector(state, x.id)).filter(x => !isEmpty(x)));
  const others = useSelector(state => dataOthers.map(x => mdbGetDenormContentUnitSelector(state, x.id)).filter(x => !isEmpty(x)));

  const wipErr = getWipErr(isLoading, isError);
  if (wipErr) {
    if (error) {
      logger.error(NAMESPACE, '========> SimpleModeList error', error);
    }

    return wipErr;
  }

  if (!isSuccess || (lessons.length === 0 && others.length === 0)) {
    return <FrownSplash text={t('simple-mode.no-files-found-for-date')} />;
  }

  return (
    <div>
      {
        lessons.length > 0 &&
        <div>
          <h2 className="simple-mode-type-header">
            <SectionLogo name="lessons" width="1em" height="1em" />
            {t('simple-mode.today-lessons')}
          </h2>
          <div>
            {lessons.map(x => renderUnit(x, filesLanguages, t))}
          </div>
        </div>
      }
      {
        others.length > 0 &&
        <div>
          {renderUnit(others, filesLanguages, t)}
        </div>
      }
    </div>
  );
};

SimpleModeList.propTypes = {
  filesLanguages: PropTypes.arrayOf(PropTypes.string).isRequired,
  renderUnit: PropTypes.func.isRequired,
  selectedDate: PropTypes.string.isRequired,
};

export default SimpleModeList;
