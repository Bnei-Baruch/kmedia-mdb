import dayjs from '../../helpers/dayjs';

import { DATE_FORMAT } from '../../helpers/consts';
import { createFilterDefinition } from './util';

const dateFilter = {
  name: 'date-filter',
  queryKey: 'dates',
  valueToQuery: value => {
    if (!value) {
      return null;
    }

    const { from, to } = value;
    return `${dayjs(from).format(DATE_FORMAT)}_${dayjs(to).format(DATE_FORMAT)}`;
  },
  queryToValue: queryValue => {
    // a broken or reversed range from a link is left out: the backend answers 500 to "Invalid Date"
    // and to a start after the end
    const [from, to] = `${queryValue}`.split('_').map(x => dayjs(x, DATE_FORMAT, true));
    if (!from?.isValid() || !to?.isValid() || from.isAfter(to)) {
      return null;
    }

    return { from: from.toDate(), to: to.toDate() };
  },
  valueToApiParam: value => {
    const { from, to } = value;
    return {
      start_date: dayjs(from).format(DATE_FORMAT),
      end_date: dayjs(to).format(DATE_FORMAT)
    };
  },
  valueToTagLabel: value => {
    if (!value) {
      return '';
    }

    const { from, to } = value;
    const mFrom        = dayjs(from);
    const mTo          = dayjs(to);

    if (mFrom.isSame(mTo, 'day')) {
      return mFrom.format('D MMM YYYY');
    }

    return `${mFrom.format('D MMM YYYY')} - ${mTo.format('D MMM YYYY')}`;
  }
};

export default createFilterDefinition(dateFilter);
