import { useContext } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from '../../../../helpers/dayjs';
import { DATE_FORMAT } from '../../../../helpers/consts';
import { actions as mdbActions, loadDatepickerCO } from '../../../../redux/modules/mdb';
import ButtonDayPicker from '../../../shared/DayPicker/ButtonDayPicker';
import { canonicalLink } from '../../../../helpers/links';
import { DeviceInfoContext } from '../../../../helpers/app-contexts';
import { isEmpty } from '../../../../helpers/utils';
import { getEmbedFromQuery, EMBED_TYPE_PLAYLIST } from '../../../../helpers/player';
import {
  mdbGetDatepickerCOSelector,
  mdbGetDenormCollectionWUnitsSelector,
  playlistGetInfoSelector,
  settingsGetUILangSelector
} from '../../../../redux/selectors';

const LessonDatePicker = () => {
  const { t } = useTranslation();
  const { isMobile } = useContext(DeviceInfoContext);

  const navigate = useNavigate();
  const uiLang   = useSelector(settingsGetUILangSelector);
  const location = useLocation();
  const { type } = getEmbedFromQuery(location);

  const { isReady, cId } = useSelector(playlistGetInfoSelector);
  const collection       = useSelector(state => mdbGetDenormCollectionWUnitsSelector(state, cId)) || false;
  const dpId             = useSelector(mdbGetDatepickerCOSelector);
  const dpCollection     = useSelector(state => mdbGetDenormCollectionWUnitsSelector(state, dpId)) || false;

  const dispatch = useDispatch();
  if (!isEmpty(dpCollection?.content_units) && collection.id !== dpCollection.id) {
    const to = canonicalLink(dpCollection.content_units[0]);
    if (type === EMBED_TYPE_PLAYLIST) {
      to.search = 'embed=2';
    }

    navigate({ ...to, pathname: `/${uiLang}${to.pathname}` });
    dispatch(mdbActions.nullDatepickerCO());
  }

  if (!isReady) {
    return null;
  }

  // date is the picked calendar day at local midnight: format it in local time, not UTC
  const fetchNextCO = date => {
    const filmDate = dayjs(date);
    dispatch(loadDatepickerCO({
      start_date: filmDate.format(DATE_FORMAT),
      end_date  : filmDate.format(DATE_FORMAT)
    }));
  };

  // Local midnight too: new Date('YYYY-MM-DD') is UTC midnight, which is the day before west of UTC
  const filmDay = collection.film_date ? dayjs(collection.film_date).toDate() : null;

  return (
    <ButtonDayPicker
      label={isMobile ? collection.film_date : t('values.date', { date: collection.film_date })}
      uiLang={uiLang}
      onDayChange={fetchNextCO}
      value={filmDay}
      withLabel={true}
    />
  );
};

export default LessonDatePicker;
