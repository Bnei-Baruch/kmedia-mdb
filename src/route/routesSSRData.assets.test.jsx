import { createMemoryHistory } from 'history';

import { createStore } from '../redux/createStore';
import { actions as settingsActions } from '../redux/modules/settings';
import { aboutPage, likutPage } from './routesSSRData';
import { mockServer } from '../testing/server';
import * as fx from '../testing/fixtures';

// The server renders once the loaders' promises settle: what they load from
// the assets and the CMS must be in the store by then.
const ssrStore = path => {
  const s = createStore(undefined, createMemoryHistory({ initialEntries: [path] }));
  s.dispatch(settingsActions.setContentLanguages({ contentLanguages: ['en'] }));
  return s;
};

const later = body => () => new Promise(r => setTimeout(() => r(body), 20));

describe('SSR loaders with assets', () => {
  let server;
  afterEach(() => server.close());

  it('about: the page content is in the store when the loader settles', async () => {
    server = mockServer([[/cms\.test\/about\?/, later({ content: 'about' })]]);
    const s = ssrStore('/en/about');

    await aboutPage(s, { params: {} });

    expect(s.getState().assets.about.data).toEqual({ content: 'about' });
  });

  it('likut: the text html is in the store when the loader settles', async () => {
    const docx = { id: 'fen', name: 'l1_en.docx', language: 'en', type: 'text', mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    server = mockServer([
      [/content_units\/l1\?/, fx.unit('l1', { content_type: 'LIKUTIM', original_language: 'en', files: [docx] })],
      [/labels\?/, { labels: [] }],
      [/doc2html\/fen$/, later('<p>likut</p>')]
    ]);
    const s = ssrStore('/en/likutim/l1');

    await likutPage(s, { params: { id: 'l1' } });

    expect(s.getState().assets.doc2htmlById.fen.data).toBe('<p>likut</p>');
  });
});
