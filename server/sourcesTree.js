// The sources tree (~4,800 sources, ~650 KB) is the same on every page of a UI language. Instead of sending it
// in each page's window.__data, the page names a file with it, /sources-tree/<language>.<hash>.json, that the
// browser keeps for a year: the hash changes whenever the tree does.
import crypto from 'crypto';
import zlib from 'zlib';
import serialize from 'serialize-javascript';

import Api from '../src/helpers/Api';
import { ALL_LANGUAGES } from '../src/helpers/consts';
import { setById } from '../src/redux/modules/sources';
import logger from '../src/logger/logger.js';

const NAMESPACE = 'sourcesTree';

export const SOURCES_TREE_PATH = '/sources-tree/';

// The latest tree of each UI language: { hash, json }
const trees   = new Map();
// Trees being asked from the backend, by language, and when they were asked last
const pending = new Map();
const askedAt = new Map();

const FILE_RE = /^([a-z]{2,3})\.([0-9a-f]{16})\.json$/;

// An unknown hash asks the backend again at most this often per language
const REFRESH_MS = 60 * 1000;

const remember = ({ byId, roots, uiLang }) => {
  const json = JSON.stringify({ byId, roots, uiLang });
  let tree   = trees.get(uiLang);
  if (tree?.json !== json) {
    tree = { json, hash: crypto.createHash('sha256').update(json).digest('hex').slice(0, 16) };
    trees.set(uiLang, tree);
  }

  return tree;
};

const SOURCES_FETCH_TIMEOUT_MS = 10000;

export const sourcesTreeUrl = sources => `${SOURCES_TREE_PATH}${sources.uiLang}.${remember(sources).hash}.json`;

/**
 * The page's state without the sources tree, and a script that starts loading the tree's file
 * (window.__sources, read in app-client.jsx before hydrateRoot).
 * A tree the server could not load stays in the state as it is (empty).
 */
export const splitSources = state => {
  const { sources } = state;
  if (!sources?.loaded || !sources.uiLang) return { state, script: '' };

  const url = sourcesTreeUrl(sources);
  return {
    state : { ...state, sources: { ...sources, byId: {}, roots: [], loaded: false } },
    // A stalled request gives up after 10 s, so hydration falls back to asking the backend instead of never starting.
    script: `window.__sources=fetch(${serialize(url)},typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(${SOURCES_FETCH_TIMEOUT_MS})}:{}).then(function(r){return r.ok?r.json():null}).catch(function(){return null});`
  };
};

const loadTree = uiLang => {
  if (!pending.has(uiLang)) {
    askedAt.set(uiLang, Date.now());
    const p = Api.sqdata({ ui_language: uiLang, content_languages: [uiLang] })
      .then(res => {
        if (!res || res.status >= 400) throw new Error(`sqdata answered ${res?.status}`);
        const { sources } = res.data;
        return remember({ byId: setById(sources, uiLang), roots: sources.map(x => x.id), uiLang });
      })
      .finally(() => pending.delete(uiLang));
    pending.set(uiLang, p);
  }

  return pending.get(uiLang);
};

// GET /sources-tree/<language>.<hash>.json
export async function sourcesTreeFile(req, res, next) {
  const [, uiLang, hash] = FILE_RE.exec(req.params.file) || [];
  if (!ALL_LANGUAGES.includes(uiLang)) {
    res.status(404).end();
    return;
  }

  let tree = trees.get(uiLang);
  // Another server instance rendered the page, or this one restarted since
  if (!tree || (tree.hash !== hash && !(askedAt.get(uiLang) > Date.now() - REFRESH_MS))) {
    try {
      tree = await loadTree(uiLang);
    } catch (err) {
      logger.error(NAMESPACE, 'loading the tree', uiLang, err);
      next(err);
      return;
    }
  }

  // A file for an older tree gets the current one, which the browser must not keep under the old name
  res.set({
    'Content-Type' : 'application/json; charset=utf-8',
    'Cache-Control': tree.hash === hash ? 'public, max-age=31536000, immutable' : 'no-cache',
    'Vary'         : 'Accept-Encoding'
  });

  // Compressed once per tree, at the best quality (a quarter smaller than the compression middleware's)
  if (/\bbr\b/.test(req.headers?.['accept-encoding'] || '')) {
    tree.br ??= zlib.brotliCompressSync(tree.json, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } });
    res.set('Content-Encoding', 'br');
    res.send(tree.br);
    return;
  }

  res.send(tree.json);
}
