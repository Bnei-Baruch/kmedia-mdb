import { fireEvent, screen, waitFor } from '@testing-library/react';

import TrimBtn from '../components/Share/TrimBtn';
import DownloadTrim from '../components/Share/DownloadTrim';
import { ClientChroniclesContext } from '../helpers/app-contexts';
import player from '../redux/modules/player';
import playlist from '../redux/modules/playlist';
import { mockServer } from '../testing/server';
import { renderPage } from '../testing/renderPage';

const initial = reducer => reducer(undefined, { type: '@@INIT' });

// A video file in the player, with a 00:10 - 01:10 share range selected.
const preloadedState = {
  player  : {
    ...initial(player),
    file         : { id: 'file1', src: 'http://cdn.test/file1.mp4', duration: 300, is_hls: false },
    shareStartEnd: { start: 10, end: 70 }
  },
  playlist: { ...initial(playlist), info: { language: 'en', quality: 'HD', mediaType: 'video' } }
};

const renderTrim = chronicles => renderPage(
  <ClientChroniclesContext.Provider value={chronicles}>
    <TrimBtn/>
    <DownloadTrim/>
  </ClientChroniclesContext.Provider>,
  { preloadedState }
);

// The download icon is a Headless UI PopoverButton (a span with no text).
const clickTrim = container => fireEvent.click(container.querySelector('[id^="headlessui-popover-button"]'));

describe('Trim (player download of a selected range)', () => {
  let server;
  afterEach(() => server.close());

  it('asks the trimmer for the range, shows progress, then the file', async () => {
    let finish;
    server = mockServer([[/trimmer\.test/, () => new Promise(r => {
      finish = r;
    })]]);
    const append        = vi.fn();
    const { container } = renderTrim({ append });

    clickTrim(container);

    expect(await screen.findByText(/messages\.trimmed-content-wip/)).toBeTruthy();
    expect(server.calls).toEqual(['http://trimmer.test/trim?sstart=00m10s&send=01m10s&uid=file1']);
    expect(append).toHaveBeenCalledWith('download', expect.objectContaining({ uid: 'file1' }));

    finish({ download: 'http://trimmer.test/files/cut.mp4?dl=1', link: 'http://trimmer.test/files/cut.mp4' });

    expect(await screen.findByText('1. cut.mp4')).toBeTruthy();
    expect(screen.queryByText(/messages\.trimmed-content-wip/)).toBeNull();
    expect(container.querySelector('a[href="http://trimmer.test/files/cut.mp4?dl=1"]')).toBeTruthy();
  });

  it('two clicks on the same range make two files', async () => {
    let n  = 0;
    server = mockServer([[/trimmer\.test/, () => {
      n += 1;
      return { download: `http://t/${n}?dl`, link: `http://t/cut${n}.mp4` };
    }]]);
    const { container } = renderTrim(null);

    clickTrim(container);
    clickTrim(container);

    expect(await screen.findByText('2. cut2.mp4')).toBeTruthy();
    expect(screen.getByText('1. cut1.mp4')).toBeTruthy();
  });

  it('a failed trim clears the progress row', async () => {
    server = mockServer([[/trimmer\.test/, { status: 500, body: {} }]]);
    const { container, store } = renderTrim(null);

    clickTrim(container);

    await waitFor(() => expect(store.getState().trim.errors).toHaveLength(1));
    expect(store.getState().trim.wips).toHaveLength(0);
    expect(screen.queryByText(/messages\.trimmed-content-wip/)).toBeNull();
  });
});
