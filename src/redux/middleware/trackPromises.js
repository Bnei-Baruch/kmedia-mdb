/**
 * Keeps the promises dispatch returns (thunks, RTK Query requests) until they
 * settle, so the server can wait for every fetch a render started, awaited
 * by its loader or not. It goes first, so it sees what the thunk middleware
 * returns, also for dispatches from inside thunks and listeners.
 */
export const createPromiseTracker = () => {
  const pending = new Set();

  const middleware = () => next => action => {
    const result = next(action);
    if (result && typeof result.then === 'function') {
      const done = () => pending.delete(result);
      pending.add(result);
      Promise.resolve(result).then(done, done);
    }

    return result;
  };

  // Resolves when nothing is pending, including what settling promises started.
  const settled = async () => {
    while (pending.size > 0) {
      await Promise.allSettled([...pending]); // eslint-disable-line no-await-in-loop -- new ones may start meanwhile
    }
  };

  return { middleware, settled };
};
