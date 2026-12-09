// Backend addresses from the environment, and the urls built from them.

export const API_BACKEND          = process.env.REACT_APP_API_BACKEND;
export const ASSETS_BACKEND       = process.env.REACT_APP_ASSETS_BACKEND;
export const CMS_BACKEND          = process.env.REACT_APP_CMS_BACKEND || `${API_BACKEND}cms/`;
const IMAGINARY_URL               = process.env.REACT_APP_IMAGINARY_URL;
const IMAGINARY_INTERNAL_HOST     = process.env.REACT_APP_IMAGINARY_INTERNAL_HOST || 'localhost';
const API_FEED                    = process.env.REACT_APP_FEED;
export const CHRONICLES_BACKEND   = process.env.REACT_APP_CHRONICLES_BACKEND;
export const PERSONAL_API_BACKEND = process.env.REACT_APP_PERSONAL_API_BACKEND;
export const FILE_TRIMMER_API     = process.env.REACT_APP_FILE_TRIMMER_API;
export const MDB_REST_API_URL     = process.env.REACT_APP_MDB_REST_API_URL || `${API_BACKEND}mdb-api/`;

export const backendUrl               = path => `${API_BACKEND}${path}`;
export const feedUrl                  = path => `${API_FEED}${path}`;
export const assetUrl                 = path => `${ASSETS_BACKEND}${path}`;
export const cmsUrl                   = path => `${CMS_BACKEND}${path}`;
export const cLogoUrl                 = path => `${cmsUrl(`images/logos/${path}`)}`;
export const chroniclesBackendEnabled = CHRONICLES_BACKEND !== undefined;

// A query string; undefined and null values are left out, an array repeats its key.
export const makeParams = params => (
  `${Object
    .entries(params)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(pair => {
      const key   = pair[0];
      const value = pair[1];

      if (Array.isArray(value)) {
        return value.map(val => `${key}=${encodeURIComponent(val)}`).join('&');
      }

      return `${key}=${encodeURIComponent(value)}`;
    })
    //can happen if parameter value is empty array
    .filter(p => p !== '')
    .join('&')}`
);

// An image resized by imaginary. A path without a host is read from the internal host.
// (action is not used: every image goes through the thumbnail endpoint.)
export const imaginary = (action, params) => {
  const url = params.url.startsWith('http') ? params.url : `http://${IMAGINARY_INTERNAL_HOST}${params.url}`;
  return `${IMAGINARY_URL}thumbnail?${makeParams({ ...params, url })}`;
};
