/**
 * RTK Query errors are { status, data } (or { status: 'FETCH_ERROR', error }).
 * WipErr and formatError expect helpers/http's error (with `response`); adapt until they learn RTK's.
 */
export const toWipErr = error => error && {
  message : `${error.error || error.status}`,
  response: { status: error.status, statusText: `${error.status}`, data: error.data }
};
