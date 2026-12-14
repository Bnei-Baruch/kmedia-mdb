import logger from '../logger/logger.js';
import { request } from './http';
import { assetUrl, backendUrl, cmsUrl, makeParams } from './urls';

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
}

export default Api;
