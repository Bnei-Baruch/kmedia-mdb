import logger from '../logger/logger.js';
import { kcUpdateToken } from '../pkg/ksAdapter/adapter';
import { request } from './http';
import { MY_NAMESPACE_LABELS, MY_NAMESPACE_PLAYLIST_EDIT, MY_NAMESPACE_PLAYLISTS } from './consts';
import {
  assetUrl,
  backendUrl,
  cmsUrl,
  makeParams,
  MDB_REST_API_URL,
  PERSONAL_API_BACKEND
} from './urls';

const NAMESPACE = 'Api_Requests';

export class Requests {
  static get = async path => {
    try {
      logger.log(NAMESPACE, 'Requests.get', path);
      return await request({ url: backendUrl(path) });
    } catch (err) {
      logger.error(NAMESPACE, `Requests.get failed for ${backendUrl(path)}: ${err?.message}`);
      return err?.response;
    }
  };

  static getAsset = path => request({ url: assetUrl(path) });

  static getCMS = (item, options) => {
    let url;
    switch (item) {
      case 'banner':
        url = `${cmsUrl('banners-list')}?${makeParams({ content_languages: options.contentLanguages })}`;
        break;
      case 'person':
        url = `${cmsUrl('persons')}/${options.id}?${makeParams({ content_languages: options.contentLanguages })}`;
        break;
      case 'about':
        url = `${cmsUrl('about')}?${makeParams({ content_languages: options.contentLanguages })}`;
        break;
      default:
        return null;
    }

    return request({ url });
  };

  static auth = (params, url, token, method = 'GET', retry = true) => {
    const config = {
      url,
      method,
      headers: { 'Content-Type': 'application/json', 'Authorization': `bearer ${token}` }
    };

    if (method === 'GET') {
      config.url = `${url}?${makeParams(params)}`;
    } else {
      config.data = JSON.stringify(params);
    }

    return request(config)
      .catch(err => {
        if (err.response?.status === 401 && retry) {
          return kcUpdateToken()
            .then(token => Requests.auth(params, url, token, method, false));
        }

        logger.error(NAMESPACE, 'auth request failed', err);
        return err;
      });
  };
}

class Api {
  static collection = (
    {
      id,
      ui_language,
      content_languages
    }) => Requests.get(`collections/${id}?${makeParams({
      ui_language,
      content_languages
    })}`
  );

  static unit = (
    {
      id,
      ui_language,
      content_languages
    }) => Requests.get(`content_units/${id}?${makeParams({ ui_language, content_languages })}`);

  static latestLesson = (
    {
      ui_language,
      content_languages
    }) => Requests.get(`latestLesson?${makeParams({ ui_language, content_languages })}`);

  static sqdata = ({ ui_language, content_languages }) => Requests.get(`sqdata?${makeParams({
    ui_language,
    content_languages
  })}`);

  static collections = ({ contentTypes: content_type, pageNo: page_no, pageSize: page_size, ...rest }) => (
    Requests.get(`collections?${makeParams({ page_no, page_size, content_type, ...rest })}`)
  );

  static units = ({ contentTypes: content_type, pageNo: page_no, pageSize: page_size, ...rest }) => (
    Requests.get(`content_units?${makeParams({ page_no, page_size, content_type, ...rest })}`)
  );

  static unitsStats = ({ contentTypes: content_type, ...rest }) => (
    Requests.get(`stats/cu_class?${makeParams({ content_type, ...rest })}`)
  );

  static collectionsStats = ({ contentTypes: content_type, ...rest }) => (
    Requests.get(`stats/c_class?${makeParams({ content_type, ...rest })}`)
  );

  static labelsStats = rest => (
    Requests.get(`stats/label_class?${makeParams(rest)}`)
  );

  static elasticStats = ({ q, ui_language, content_languages }) => (
    Requests.get(`stats/search_class?${makeParams({ q, ui_language, content_languages })}`)
  );

  static labels = params => Requests.get(`labels?${makeParams(params)}`);

  static getAsset = path => Requests.getAsset(path);

  static getUnzipUIDs = ({ path, ids }) => {
    const params = makeParams({ uid: ids });
    return Requests.getAsset(`${path}?${params}`);
  };

  static getCMS = (item, options) => Requests.getCMS(item, options);

  static my = (namespace, params, token, method = 'GET') => {
    let urlParam = namespace;
    if (namespace === MY_NAMESPACE_PLAYLIST_EDIT)
      urlParam = MY_NAMESPACE_PLAYLISTS;

    if (params.id) {
      urlParam = `${urlParam}/${params.id}`;
      delete params.id;
    }

    if (namespace === MY_NAMESPACE_PLAYLISTS && params.changeItems) {
      let p;
      switch (method) {
        case 'POST':
          p = 'add_items';
          break;
        case 'PUT':
          p = 'update_items';
          break;
        case 'DELETE':
          p = 'remove_items';
          break;
        default:
          p = '';
      }

      urlParam = `${urlParam}/${p}`;
      delete params.changeItems;
    }

    let isNotREST = false;
    if (namespace === MY_NAMESPACE_LABELS && method === 'GET') {
      isNotREST = true;
    }

    const url = `${PERSONAL_API_BACKEND}${isNotREST ? '' : 'rest/'}${urlParam}`;
    return Requests.auth(params, url, token, method);
  };

  static myNotes = (params, token, method = 'GET') => {
    let url = `${PERSONAL_API_BACKEND}rest/notes`;
    if (params.id) {
      url = `${url}/${params.id}`;
      delete params.id;
    }

    return Requests.auth(params, url, token, method);
  };

  static postLanguages = (data, token) => Requests.auth(data, `${PERSONAL_API_BACKEND}settings`, token, 'POST');
  static getLanguages  = token => Requests.auth({}, `${PERSONAL_API_BACKEND}languages`, token, 'GET');

  static reactionsCount = params => {
    const url    = `${PERSONAL_API_BACKEND}reaction_count?${makeParams(params)}`;
    const config = { url, method: 'GET' };
    return request(config);
  };

  static mdbCreateLabel = (params, token) => {
    const url     = `${MDB_REST_API_URL}labels/`;
    const headers = { 'Content-Type': 'application/json', 'Authorization': `bearer ${token}` };
    const config  = { url, headers, method: 'POST', data: JSON.stringify(params) };
    return request(config);
  };
}

export default Api;
