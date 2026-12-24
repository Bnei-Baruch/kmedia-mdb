import dayjs from '../../../helpers/dayjs';
import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { ClientChroniclesContext, DeviceInfoContext } from '../../../helpers/app-contexts';
import { getQuery, updateQuery } from '../../../helpers/url';
import { isEmpty, isToday, noop } from '../../../helpers/utils';
import { settingsGetContentLanguagesSelector } from '../../../redux/selectors';
import { simpleModeApi } from '../../../redux/api/simpleMode';
import Page from './Page';
import { groupOtherMediaByType, renderCollection } from './RenderListHelpers';

const noSubscribe = () => () => {};

// The server's query (its loader's): while hydrating, the only simple mode query in the store.
// date: the day it rendered; fetchedOn: the server's today.
const serverQuerySelector = state => Object.values(state[simpleModeApi.reducerPath]?.queries ?? {})
  .find(q => q?.endpointName === 'simpleMode');

const urlDate = location => {
  const qdate = getQuery(location)?.date;
  return qdate && dayjs(qdate).isValid() ? qdate : null;
};

const SimpleModeContainer = () => {
  const contentLanguages = useSelector(settingsGetContentLanguagesSelector);

  const { browserName } = useContext(DeviceInfoContext);
  const chronicles = useContext(ClientChroniclesContext);

  const navigate = useNavigate();
  const location = useLocation();

  const [filesLanguages, setFilesLanguages] = useState(contentLanguages);

  // Without a date in the URL the server renders its own today, which around midnight is not the
  // reader's: hydrate with the server's day, then switch to the reader's.
  const hydrating = !useSyncExternalStore(noSubscribe, () => true, () => false);
  const serverDay   = useSelector(state => (hydrating ? serverQuerySelector(state)?.originalArgs?.date : undefined));
  const serverToday = useSelector(state => {
    const q = hydrating ? serverQuerySelector(state) : undefined;
    return q?.data?.fetchedOn ?? q?.error?.fetchedOn;
  });
  const [selectedDate, setSelectedDate] = useState(() => {
    const day = urlDate(location) ?? serverDay;
    return day ? dayjs(day, 'YYYY-MM-DD').toDate() : new Date();
  });

  useEffect(() => {
    if (!urlDate(location) && !isToday(selectedDate)) {
      setSelectedDate(new Date());
    }
    // On mount only: a later day without a URL date is the reader's choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setFilesLanguages(contentLanguages);
  }, [contentLanguages]);

  const handleDayClick = (selDate, { disabled } = {}) => {
    if (disabled) {
      return;
    }

    const currentDate = dayjs(selDate).format('YYYY-MM-DD');

    updateQuery(navigate, location, query => ({
      ...query,
      date: currentDate,
    }));

    setSelectedDate(selDate);
  };

  const helpChooseLang = () => {
    scrollToTop();
  };

  const scrollToTop = () => {
    browserName.toLowerCase() === 'chrome' || browserName.toLowerCase() === 'firefox'
      ? window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
      : window.scrollTo(0, 0);
  };

  const chroniclesAppend = chronicles ? chronicles.append.bind(chronicles) : noop;
  const renderUnitOrCollection = (item, filesLanguages, t) =>
    isEmpty(item.content_units)
      ? groupOtherMediaByType(item, filesLanguages, t, helpChooseLang, chroniclesAppend)
      : renderCollection(item, filesLanguages, t, helpChooseLang, chroniclesAppend);

  // While hydrating, the server's answer: the selected day against the server's today; without
  // its stamp (its request never ended), it rendered its today when the URL has no date.
  function isTodaySelected() {
    if (!hydrating) return isToday(selectedDate);
    if (serverToday) return dayjs(selectedDate).format('YYYY-MM-DD') === serverToday;
    return urlDate(location) ? isToday(selectedDate) : true;
  }

  const pageProps = {
    selectedDate,
    isTodaySelected: isTodaySelected(),
    filesLanguages,
    renderUnit: renderUnitOrCollection,
    onDayClick: handleDayClick,
    onLanguageChange: selected => setFilesLanguages(selected),
  };

  return <Page {...pageProps} />;
};

export default SimpleModeContainer;
