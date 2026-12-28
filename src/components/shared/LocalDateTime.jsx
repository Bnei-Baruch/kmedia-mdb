import { useSyncExternalStore } from 'react';

import dayjs from '../../helpers/dayjs';

const subscribe = () => () => {};

/**
 * Formats a timestamp in the viewer's timezone without breaking hydration:
 * the server (and the hydration pass) render it in UTC, the client switches to local time right after.
 */
const LocalDateTime = ({ ts, format = 'lll' }) => {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  const d        = isClient ? dayjs(ts) : dayjs.utc(ts);
  return d.isValid() ? d.format(format) : null;
};

export default LocalDateTime;
