import { useEffect } from 'react';
import { createMemoryHistory } from 'history';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import { createStore } from '../../../redux/createStore';
import { renderPage } from '../../../testing/renderPage';
import ScanPDF from '../../Pages/WithText/Buttons/ToggleScan/ScanPDF';
import ScanZoom from '../../Pages/WithText/Buttons/ToggleScan/ScanZoom';
import { ScanZoomContext } from '../../Pages/WithText/Buttons/ToggleScan/ScanZoomContext';
import PdfView from './PdfView';
import TaasBook from './TaasBook';
import { TAAS_LAST_PAGE, isTaas, taasChapterOf, taasChapterPages } from './helper';

// pdf.js can't draw in jsdom. The stand-in reports `pages` pages for any file, shows the page and width
// it was asked to draw, and shows its error for a file named "broken".
let pages = 4;
vi.mock('./pdfWorker', () => ({}));
vi.mock('react-pdf/dist/Page/TextLayer.css', () => ({}));
vi.mock('react-pdf', () => ({
  Document: ({ file, onLoadSuccess, error, children }) => {
    const broken = file.includes('broken');
    useEffect(() => {
      if (!broken) onLoadSuccess({ numPages: pages });
    }, [file]); // eslint-disable-line react-hooks/exhaustive-deps
    return broken ? error : <div data-testid="pdf" data-file={file}>{children}</div>;
  },
  Page: ({ pageNumber, width }) => <div data-testid="pdf-page" data-page={pageNumber} data-width={width} />
}));

// jsdom lays nothing out: the viewer's container is 800px wide.
beforeEach(() => {
  pages = 4;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 800 });
});
afterEach(() => vi.restoreAllMocks());

const drawn = async () => {
  const page = await screen.findByTestId('pdf-page');
  return { page: Number(page.dataset.page), width: Number(page.dataset.width) };
};

const stateWith = (textPage = {}) => {
  const state    = JSON.parse(JSON.stringify(createStore(undefined, createMemoryHistory()).getState()));
  state.textPage = { ...state.textPage, ...textPage, settings: { ...state.textPage.settings, ...textPage.settings } };
  return state;
};

const url = history => history.location.pathname + history.location.search;

describe('TES pages', () => {
  it('knows the book pages each chapter holds', () => {
    expect(taasChapterPages('7scSATcZ')).toEqual({ first: 1, last: 8 });
    expect(taasChapterPages('LIMg3y94')).toEqual({ first: 9, last: 12 });
    expect(taasChapterPages('P727ETJu')).toEqual({ first: 2080, last: TAAS_LAST_PAGE });
  });

  it('a part or another source is not a chapter, though a part is TES', () => {
    expect(taasChapterPages('9xNFLSSp')).toBeUndefined();
    expect(isTaas('9xNFLSSp')).toBe(true);
    expect(taasChapterPages('other')).toBeUndefined();
    expect(isTaas('other')).toBe(false);
  });

  it('finds the chapter of a book page', () => {
    expect(taasChapterOf(1)).toBe('7scSATcZ');
    expect(taasChapterOf(8)).toBe('7scSATcZ');
    expect(taasChapterOf(9)).toBe('LIMg3y94');
    expect(taasChapterOf(TAAS_LAST_PAGE)).toBe('P727ETJu');
  });
});

describe('TaasBook', () => {
  const book = (path, settings) => renderPage(<TaasBook file="https://cdn.test/chapter.pdf" uid="LIMg3y94" />, {
    path, preloadedState: stateWith({ settings })
  });

  it('opens on the chapter\'s first book page', async () => {
    book('/he/sources/LIMg3y94');

    expect(await drawn()).toEqual({ page: 1, width: 800 });
    expect(screen.getAllByRole('textbox')[0].getAttribute('placeholder')).toBe(`9/${TAAS_LAST_PAGE}`);
  });

  it('shows the book page in the URL', async () => {
    book('/he/sources/LIMg3y94?page=11');

    expect((await drawn()).page).toBe(3);
  });

  it('draws again at the text settings\' zoom instead of stretching the page', async () => {
    book('/he/sources/LIMg3y94', { pdfZoom: 0.5 });

    expect((await drawn()).width).toBe(400);
  });

  it('turns pages in the chapter as history entries', async () => {
    const { history } = book('/he/sources/LIMg3y94?page=10');
    await drawn();

    fireEvent.click(screen.getAllByRole('button', { name: /simple-mode.next/ })[0]);
    expect(url(history)).toBe('/he/sources/LIMg3y94?page=11');
    expect((await drawn()).page).toBe(3);

    act(() => history.back());
    expect((await drawn()).page).toBe(2);
  });

  it('opens the next chapter after its last page, and the previous one before its first', async () => {
    const { history } = book('/he/sources/LIMg3y94?page=12');
    await drawn();
    fireEvent.click(screen.getAllByRole('button', { name: /simple-mode.next/ })[0]);
    expect(url(history)).toBe('/he/sources/rhRuFdIP?page=13');

    act(() => history.push('/he/sources/LIMg3y94?page=9'));
    await drawn();
    fireEvent.click(screen.getAllByRole('button', { name: /simple-mode.prev/ })[0]);
    expect(url(history)).toBe('/he/sources/7scSATcZ?page=8');
  });

  it('in a lesson\'s Sources tab, turns pages in place and opens another chapter on its source page', async () => {
    const { history } = book('/he/lessons/cu/abcdefgh?activeTab=sources&page=11');
    await drawn();
    fireEvent.click(screen.getAllByRole('button', { name: /simple-mode.next/ })[0]);
    expect(url(history)).toBe('/he/lessons/cu/abcdefgh?activeTab=sources&page=12');

    await drawn();
    fireEvent.click(screen.getAllByRole('button', { name: /simple-mode.next/ })[0]);
    expect(url(history)).toBe('/he/sources/rhRuFdIP?page=13');
  });

  it('goes to a typed book page, in another chapter too', async () => {
    const { history } = book('/he/sources/LIMg3y94');
    await drawn();

    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: '30' } });
    fireEvent.submit(screen.getAllByRole('textbox')[0].closest('form'));

    expect(url(history)).toBe('/he/sources/QCnCAagn?page=30');
  });

  it.each(['0', 'abc', String(TAAS_LAST_PAGE + 1)])('ignores the typed page %s', async value => {
    const { history } = book('/he/sources/LIMg3y94');
    await drawn();

    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value } });
    fireEvent.submit(screen.getAllByRole('textbox')[0].closest('form'));

    expect(url(history)).toBe('/he/sources/LIMg3y94');
  });

  it('can\'t go before the book\'s first page or after its last', async () => {
    renderPage(<TaasBook file="https://cdn.test/chapter.pdf" uid="7scSATcZ" />, { path: '/he/sources/7scSATcZ', preloadedState: stateWith() });
    await drawn();

    expect(screen.getAllByRole('button', { name: /simple-mode.prev/ })[0]).toBeDisabled();
  });

  // The old viewer took a page that failed to load as "go to the next page".
  it('shows a file that fails to load as an error and stays on its page', async () => {
    const { history } = renderPage(<TaasBook file="https://cdn.test/broken.pdf" uid="LIMg3y94" />, {
      path: '/he/sources/LIMg3y94?page=10', preloadedState: stateWith()
    });

    expect(await screen.findByText('messages.failed-to-load-pdf-file')).toBeInTheDocument();
    expect(url(history)).toBe('/he/sources/LIMg3y94?page=10');
  });
});

describe('PdfView', () => {
  // The server can't draw; it links to the file, in the reader's language.
  it('links to the file in the server render', () => {
    const html = renderToString(<PdfView file="https://cdn.test/chapter.pdf" page={1} />);

    expect(html).toContain('href="https://cdn.test/chapter.pdf"');
    expect(html).toContain('page-with-text.buttons.web.download');
    expect(html).not.toContain('Download PDF');
  });
});

describe('ScanPDF', () => {
  const scan = (path, zoom = 100) => renderPage(
    <ScanZoomContext.Provider value={{ zoom, setZoom: () => {} }}><ScanPDF /></ScanZoomContext.Provider>,
    { path, preloadedState: stateWith({ scanFile: { id: 'scan1', name: 'scan.pdf' } }) }
  );

  it('shows the scan page in the URL', async () => {
    scan('/he/sources/s1?scan=true&scanPage=3');

    expect((await drawn()).page).toBe(3);
    expect(screen.getByRole('textbox').getAttribute('placeholder')).toBe('3/4');
  });

  it('opens on the first page without one in the URL', async () => {
    scan('/he/sources/s1?scan=true');

    expect((await drawn()).page).toBe(1);
  });

  it('turns pages as history entries', async () => {
    const { history } = scan('/he/sources/s1?scan=true&scanPage=2');
    await drawn();

    fireEvent.click(screen.getByRole('button', { name: 'simple-mode.next' }));
    expect(url(history)).toBe('/he/sources/s1?scan=true&scanPage=3');

    act(() => history.back());
    expect((await drawn()).page).toBe(2);
  });

  it('goes to a typed page within the scan', async () => {
    const { history } = scan('/he/sources/s1?scan=true');
    await drawn();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '5' } });
    fireEvent.submit(screen.getByRole('textbox').closest('form'));
    expect(url(history)).toBe('/he/sources/s1?scan=true');

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '4' } });
    fireEvent.submit(screen.getByRole('textbox').closest('form'));
    expect(url(history)).toBe('/he/sources/s1?scan=true&scanPage=4');
  });

  it('draws again at the scan zoom', async () => {
    scan('/he/sources/s1?scan=true', 150);

    expect((await drawn()).width).toBe(1200);
  });

  it('closing drops the scan and its page from the URL', async () => {
    const { history } = scan('/he/sources/s1?scan=true&scanPage=2&srchstart=x');
    await drawn();

    fireEvent.click(screen.getByRole('button', { name: /buttons.close/ }));

    expect(url(history)).toBe('/he/sources/s1?srchstart=x');
  });
});

describe('ScanZoom', () => {
  const zoomAt = zoom => {
    const setZoom = vi.fn();
    renderPage(<ScanZoomContext.Provider value={{ zoom, setZoom }}><ScanZoom /></ScanZoomContext.Provider>);
    return setZoom;
  };

  it('zooms in and out by 10%', () => {
    const setZoom = zoomAt(100);
    fireEvent.click(screen.getByRole('button', { name: 'pdf.zoom-in' }));
    fireEvent.click(screen.getByRole('button', { name: 'pdf.zoom-out' }));

    expect(setZoom.mock.calls).toEqual([[110], [90]]);
  });

  it('stays between 50% and 300%', async () => {
    zoomAt(300);
    expect(screen.getByRole('button', { name: 'pdf.zoom-in' })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'pdf.zoom-out' })).toBeEnabled());
  });
});
