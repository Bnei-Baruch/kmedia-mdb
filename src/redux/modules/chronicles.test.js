import reducer, { selectors } from './chronicles';
import { actions as search } from './search';

// clientChronicles logs what the slice keeps as its last action, so an action
// the slice doesn't forward is never logged.
describe('chronicles slice', () => {
  const initial = reducer(undefined, { type: '@@init' });

  test.each([
    ['a started AI run', search.reasoningStarted({ sessionId: 's1' })],
    ['a delivered AI run', search.reasoningSearchSuccess({ searchResults: { session_id: 's1' }, query: 'q', requestKind: 'initial' })],
    ['a canceled AI run', search.reasoningCanceled({ sessionId: 's1' })],
    ['a failed AI run', search.reasoningFailure({ sessionId: 's1' })]
  ])('forwards %s', (_, action) => {
    const state = reducer(initial, action);

    expect(selectors.getLastAction(state)).toBe(action);
    expect(selectors.getActionsCount(state)).toBe(initial.actionsCount + 1);
  });

  test('does not forward other search actions', () => {
    expect(reducer(initial, search.reasoningStatusUpdate({ session_id: 's1', state: 'running' }))).toBe(initial);
  });
});
