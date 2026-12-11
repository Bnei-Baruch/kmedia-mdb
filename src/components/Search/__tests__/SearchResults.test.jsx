import { vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { ClientChroniclesContext } from '../../../helpers/app-contexts';
import SearchResults from '../SearchResults';

const mockDispatch = vi.fn();
let mockState;

vi.mock('react-redux', async () => ({
  ...(await vi.importActual('react-redux')),
  useDispatch: () => mockDispatch,
  useSelector: selector => selector(mockState)
}));
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual('react-router-dom')),
  useLocation: () => ({ pathname: '/en/search', search: '?q=initial', hash: '' })
}));
vi.mock('../../../redux/selectors', () => ({
  searchGetQueryResultSelector: state => state.queryResult,
  searchGetReasoningPreviousSearchesSelector: state => state.previousSearches || [],
  searchGetReasoningRequestKindSelector: state => state.requestKind,
  searchGetReasoningResultSelector: state => state.result,
  searchGetReasoningStatusSelector: state => state.status,
  searchGetSearchTypeSelector: state => state.searchType,
  searchGetWipSelector: state => state.wip,
  searchGetErrorSelector: () => null,
  searchGetPageNoSelector: () => 1,
  settingsGetPageSizeSelector: () => 20,
  settingsGetUILangSelector: () => 'en',
  authGetUserSelector: () => ({ id: 'user' }),
  sourcesAreLoadedSelector: () => true,
  tagsAreLoadedSelector: () => true,
  filtersGetFiltersSelector: () => ({})
}));
vi.mock('../../../filters', () => ({ filtersTransformer: { toApiParams: () => ({}) } }));
vi.mock('../SearchResultHooks', () => ({
  SearchResultOneItem: ({ title, logo, click }) => (
    <div>
      {logo}
      <button type="button" onClick={() => click(`/link/${title}`)}>{title}</button>
    </div>
  )
}));
vi.mock('../Filters', () => ({ default: () => null }));
vi.mock('../../Language/MultiLanguageLink', () => ({ default: ({ to, ...rest }) => <a href="#" {...rest} /> }));
vi.mock('../../shared/Helmets', () => ({ default: { Basic: () => null, NoIndex: () => null } }));
vi.mock('../../Sections/Publications/tabs/Twitter/Feed', () => ({ default: () => null }));

describe('agentic follow-up scrolling', () => {
  const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    mockDispatch.mockClear();
    HTMLElement.prototype.scrollIntoView = vi.fn();
    mockState = {
      searchType: 'agentic_rapid',
      queryResult: {},
      requestKind: null,
      wip: false,
      status: { state: 'completed', phase: 'done' },
      result: { session_id: 'session', query: 'initial', results: [], no_results: true, followups_remaining: 2 }
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  });

  test.each(['button', 'enter'])('dismisses the keyboard and scrolls to the new status after submission with %s', method => {
    const { container, rerender } = render(<SearchResults />);
    const input = screen.getByPlaceholderText('search.agentic.followupPlaceholder');
    input.focus();
    fireEvent.change(input, { target: { value: 'follow-up question' } });

    if (method === 'button') {
      fireEvent.click(screen.getByRole('button', { name: 'search.agentic.followupButton' }));
    } else {
      fireEvent.keyDown(input, { key: 'Enter' });
    }

    expect(input).not.toHaveFocus();
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'search/reasoningFollowup', payload: { query: 'follow-up question' } });
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();

    mockState = { ...mockState, wip: true, requestKind: 'followup', status: { state: 'pending', query: 'follow-up question' } };
    rerender(<SearchResults />);
    act(() => vi.runOnlyPendingTimers());

    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    expect(HTMLElement.prototype.scrollIntoView.mock.instances[0])
      .toBe(container.querySelector('.agentic-search__status-anchor--followup'));

    mockState = { ...mockState, wip: false, requestKind: null, status: { state: 'completed' }, result: { ...mockState.result, query: 'follow-up question' } };
    rerender(<SearchResults />);
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenLastCalledWith({ behavior: 'smooth', block: 'start' });
  });

  test('does not scroll when rendering regular search', () => {
    mockState.searchType = 'regular';
    render(<SearchResults />);
    act(() => vi.runOnlyPendingTimers());
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('agentic result click chronicles', () => {
  const sourceResult = (mdbUid, title) => ({
    mdb_uid: mdbUid, result_type: 'sources', content_type: 'SOURCE', relevance: 'high', title, reason: 'r', highlights: []
  });

  const renderWithChronicles = () => {
    const chronicles = { reasoningSearchSelected: vi.fn() };
    render(
      <ClientChroniclesContext.Provider value={chronicles}>
        <SearchResults />
      </ClientChroniclesContext.Provider>
    );
    return chronicles.reasoningSearchSelected;
  };

  beforeEach(() => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  test('reports final and previous result clicks with rank and session', () => {
    mockState = {
      searchType: 'agentic',
      queryResult: {},
      requestKind: null,
      wip: false,
      status: { session_id: 'session', state: 'completed', phase: 'done' },
      previousSearches: [{ session_id: 'session', query: 'first', results: [sourceResult('prev0001', 'Previous')] }],
      result: {
        session_id: 'session',
        query: 'second',
        results: [sourceResult('abc00001', 'First'), sourceResult('abc00002', 'Second')],
        followups_remaining: 2
      }
    };
    const selected = renderWithChronicles();

    fireEvent.click(screen.getByRole('button', { name: 'Second' }));
    expect(selected).toHaveBeenLastCalledWith({
      session_id  : 'session',
      mdb_uid     : 'abc00002',
      result_type : 'sources',
      content_type: 'SOURCE',
      relevance   : 'high',
      rank        : 1,
      source      : 'final',
      link        : '/link/Second'
    });

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(selected).toHaveBeenLastCalledWith(expect.objectContaining({ mdb_uid: 'prev0001', rank: 0, source: 'previous' }));
  });

  test('reports rapid preview clicks with the running session, including logo links', () => {
    mockState = {
      searchType: 'agentic_rapid',
      queryResult: {},
      requestKind: 'initial',
      wip: true,
      status: {
        session_id: 'rapid-session',
        state: 'running',
        phase: 'thinking',
        query: 'q',
        rapid_results_available: true,
        rapid_results: [sourceResult('rapid001', 'Rapid')]
      },
      result: null
    };
    const selected = renderWithChronicles();

    fireEvent.click(screen.getByRole('button', { name: 'Rapid' }));
    expect(selected).toHaveBeenLastCalledWith(expect.objectContaining({
      session_id: 'rapid-session', mdb_uid: 'rapid001', rank: 0, source: 'rapid_preview'
    }));

    selected.mockClear();
    fireEvent.click(document.querySelector('.agentic-search__results .icon').closest('a'));
    expect(selected).toHaveBeenCalledWith(expect.objectContaining({ mdb_uid: 'rapid001', source: 'rapid_preview' }));
  });
});
