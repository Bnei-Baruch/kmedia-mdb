import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Provider } from 'react-redux';
import { createMemoryHistory } from 'history';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';

import { createStore } from '../../../redux/createStore';
import NeedToLogin from './NeedToLogin';

const user = { id: 'u1', name: 'User' };

const Page = () => NeedToLogin() ?? <div>my lists</div>;

const page = auth => (
  <Provider store={createStore(auth && { auth }, createMemoryHistory())}>
    <Page/>
  </Provider>
);

// What the server sends (it has no user), hydrated in a browser with the given auth.
const hydrate = async auth => {
  const container     = document.createElement('div');
  container.innerHTML = renderToString(page());
  document.body.appendChild(container);
  const serverText = container.textContent;

  const onRecoverableError = vi.fn();
  let root;
  await act(async () => {
    root = hydrateRoot(container, page(auth), { onRecoverableError });
  });

  return { container, root, serverText, onRecoverableError };
};

describe('NeedToLogin', () => {
  let hydrated;
  afterEach(async () => {
    if (!hydrated) return;
    await act(async () => hydrated.root.unmount());
    hydrated.container.remove();
    hydrated = null;
  });

  test('a logged-in user hydrates the server page without a mismatch', async () => {
    hydrated = await hydrate({ user, token: 'token' });

    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(hydrated.container.textContent).toBe('my lists');
  });

  test('a logged-out user gets the login prompt after hydration', async () => {
    hydrated = await hydrate({ user: null, token: null });

    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(hydrated.container.querySelector('.need_to_login')).not.toBeNull();
  });

  test('the server page shows loading, not the login prompt', async () => {
    hydrated = await hydrate({ user, token: 'token' });

    expect(hydrated.serverText).toContain('messages.loading');
    expect(hydrated.serverText).not.toContain('personal.needToLogin');
  });

  test('opened from the menu, there is no loading state', () => {
    render(page({ user, token: 'token' }));

    expect(screen.getByText('my lists')).toBeInTheDocument();
  });
});
