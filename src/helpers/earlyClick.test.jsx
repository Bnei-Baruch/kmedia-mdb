import { act, useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { EARLY_CLICK_JS, replayEarlyClick } from './earlyClick';

const App = () => {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}><span id="icon">search</span></button>
      <a href="#x" onClick={() => setCount(count + 10)}>link</a>
      <output>{count}</output>
    </div>
  );
};

const count = () => document.querySelector('output').textContent;

describe('a click made before hydration', () => {
  let root;
  const onRecoverableError = vi.fn();

  const hydrate = () => act(async () => {
    root = hydrateRoot(document.getElementById('root'), <App/>, { onRecoverableError });
    replayEarlyClick();
  });

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    onRecoverableError.mockClear();
    document.body.innerHTML = `<div id="root">${renderToString(<App/>)}</div>`;
    // innerHTML does not run scripts
    new Function(EARLY_CLICK_JS)();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    // The server markup was hydrated, not thrown away.
    expect(onRecoverableError).not.toHaveBeenCalled();
  });

  test('is repeated once the page works', async () => {
    document.getElementById('icon').click();
    await hydrate();
    expect(count()).toBe('1');
  });

  test('is repeated once, however many times it was made', async () => {
    document.getElementById('icon').click();
    document.getElementById('icon').click();
    await hydrate();
    expect(count()).toBe('1');
  });

  test('is repeated with the same modifier keys', async () => {
    const onClick = vi.fn();
    document.getElementById('icon').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true, shiftKey: true }));
    document.getElementById('root').addEventListener('click', onClick);
    await hydrate();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0][0]).toMatchObject({ ctrlKey: true, shiftKey: true, metaKey: false, altKey: false, button: 0 });
  });

  test('on a link is left to the browser', async () => {
    document.querySelector('a').click();
    await hydrate();
    expect(count()).toBe('0');
  });

  test('outside the app is not repeated, and does not replace one inside it', async () => {
    const onBanner = vi.fn();
    const banner   = document.createElement('button');
    banner.addEventListener('click', onBanner);
    document.body.append(banner);

    document.getElementById('icon').click();
    banner.click();
    await hydrate();
    expect(onBanner).toHaveBeenCalledTimes(1);
    expect(count()).toBe('1');
  });

  test('later clicks are not recorded', async () => {
    await hydrate();
    await act(() => document.getElementById('icon').click());
    expect(count()).toBe('1');
    expect(window.__earlyClick).toBeUndefined();
  });
});
