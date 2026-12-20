import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { vi } from 'vitest';

import { createStore } from '../../redux/createStore';
import Login from './Login';
import MenuItems from './MenuItems';

const user = { id: 'u1', name: 'User' };

const page = auth => (
  <Provider store={createStore({ auth }, createMemoryHistory())}>
    <MemoryRouter initialEntries={['/en']}>
      <div className="header"><Login/></div>
      <div className="sidebar"><MenuItems simple/></div>
    </MemoryRouter>
  </Provider>
);

// The server page (it has no user; likelyLoggedIn from the cookie), hydrated with what Keycloak said.
const hydrate = async (likelyLoggedIn, kcUser) => {
  const container     = document.createElement('div');
  container.innerHTML = renderToString(page({ user: undefined, token: null, likelyLoggedIn }));
  document.body.appendChild(container);
  const server = {
    header : container.querySelector('.header').innerHTML,
    sidebar     : container.querySelector('.sidebar').textContent,
    sidebarLinks: [...container.querySelectorAll('.sidebar a')].map(a => a.getAttribute('href'))
  };

  const onRecoverableError = vi.fn();
  let root;
  await act(async () => {
    root = hydrateRoot(container, page({ user: kcUser, token: kcUser ? 'token' : null, likelyLoggedIn }), { onRecoverableError });
  });

  return { container, root, server, onRecoverableError };
};

describe('Login in the header and the sidebar', () => {
  let hydrated;
  afterEach(async () => {
    await act(async () => hydrated.root.unmount());
    hydrated.container.remove();
  });

  it('logged in last time: the server shows the account place, not Login; the user\'s letter after hydration', async () => {
    hydrated = await hydrate(true, user);

    expect(hydrated.server.header).toContain('auth-button');
    expect(hydrated.server.header).not.toContain('personal.login');
    expect(hydrated.server.sidebar).not.toContain('personal.needToLogin');
    expect(hydrated.server.sidebarLinks).toEqual(expect.arrayContaining(['/en/personal', '/en/bookmarks']));
    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(hydrated.container.querySelector('.header').textContent).toBe('U');
    expect(hydrated.container.querySelector('.sidebar').textContent).not.toContain('personal.needToLogin');
  });

  it('logged in last time, logged out since: Login after hydration', async () => {
    hydrated = await hydrate(true, null);

    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(hydrated.container.querySelector('.header').textContent).toContain('personal.login');
    expect(hydrated.container.querySelector('.sidebar').textContent).toContain('personal.needToLogin');
  });

  it('no cookie: the server shows Login as before; a user who logged in gets the letter', async () => {
    hydrated = await hydrate(false, user);

    expect(hydrated.server.header).toContain('personal.login');
    expect(hydrated.server.sidebar).toContain('personal.needToLogin');
    expect(hydrated.server.sidebarLinks).not.toContain('/en/personal');
    expect(hydrated.onRecoverableError).not.toHaveBeenCalled();
    expect(hydrated.container.querySelector('.header').textContent).toBe('U');
  });
});
