/**
 * Keeps the promises dispatch returns (thunks, RTK Query requests) until they
 * settle, so the server can wait for every fetch a render started, awaited
 * by its loader or not. It goes first, so it sees what the thunk middleware
 * returns, also for dispatches from inside thunks and listeners.
 *
 * Server only: watching a promise attaches a rejection handler to it, so in
 * the browser an unawaited rejected dispatch would no longer be reported.
 */
export const SETTLE_TIMEOUT_MS = 20000;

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

  const drain = async () => {
    while (pending.size > 0) {
      await Promise.allSettled([...pending]); // eslint-disable-line no-await-in-loop -- new ones may start meanwhile
    }
  };

  // Resolves true when nothing is pending, including what settling promises
  // started; false if that takes longer than `ms` (a hung request must not
  // hang the render).
  const settled = async (ms = SETTLE_TIMEOUT_MS) => {
    let timer;
    const timeout = new Promise(resolve => {
      timer = setTimeout(resolve, ms, false);
    });
    try {
      return await Promise.race([drain().then(() => true), timeout]);
    } finally {
      clearTimeout(timer);
    }
  };

  return { middleware, settled };
};
