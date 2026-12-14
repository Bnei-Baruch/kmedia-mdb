import { getQuery } from '../../helpers/url';

// The page in a url (1 when missing or invalid).
export const getPageFromLocation = location => {
  const q = getQuery(location);
  const p = q.page ? Number.parseInt(q.page, 10) : 1;
  return Number.isNaN(p) || p <= 0 ? 1 : p;
};
