import { vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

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
  searchGetReasoningPreviousSearchesSelector: () => [],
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
vi.mock('../SearchResultHooks', () => ({}));
vi.mock('../Filters', () => ({ default: () => null }));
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
