import { act, render } from '@testing-library/react';

import Headroom, { headroomAction } from './Headroom';

const H = 80; // header height

describe('headroomAction', () => {
  it('leaves the header in the page flow while it scrolls away with the page', () => {
    expect(headroomAction(0, 40, H, 'unfixed')).toBe('none');
    expect(headroomAction(40, 80, H, 'unfixed')).toBe('none');
  });

  it('hides it once scrolled past it: at once from the page flow, animated when shown fixed', () => {
    expect(headroomAction(0, 300, H, 'unfixed')).toBe('unpin-snap');
    expect(headroomAction(300, 301, H, 'pinned')).toBe('unpin');
  });

  it('shows it again after scrolling up more than 5px, or anywhere within its height', () => {
    expect(headroomAction(500, 497, H, 'unpinned')).toBe('none');
    expect(headroomAction(500, 494, H, 'unpinned')).toBe('pin');
    expect(headroomAction(82, 79, H, 'unpinned')).toBe('pin');
    expect(headroomAction(500, 400, H, 'pinned')).toBe('none');
  });

  it('puts it back in the page flow at the top', () => {
    expect(headroomAction(50, 0, H, 'pinned')).toBe('unfix');
    expect(headroomAction(50, 0, H, 'unpinned')).toBe('unfix');
    expect(headroomAction(10, 0, H, 'unfixed')).toBe('none');
  });

  it('does nothing when scrolling down while hidden', () => {
    expect(headroomAction(400, 600, H, 'unpinned')).toBe('none');
  });
});

describe('<Headroom>', () => {
  const setScroll = y => {
    window.scrollY = y;
    act(() => { window.dispatchEvent(new Event('scroll')); });
  };

  beforeEach(() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { cb(0); return 0; });
    // a long page: the scroll positions below are within bounds
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 });
    window.scrollY = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.scrollHeight;
  });

  const inner = container => container.querySelector('.headroom-wrapper > div');

  it('renders the same markup and classes as react-headroom did', () => {
    const { container } = render(<Headroom><nav>menu</nav></Headroom>);
    expect(inner(container).className).toBe('headroom headroom--unfixed');
    expect(inner(container).style.position).toBe('relative');
    expect(inner(container).textContent).toBe('menu');
  });

  it('hides on scrolling down, shows on scrolling up, returns to the page flow at the top', () => {
    vi.useFakeTimers();
    const { container } = render(<Headroom><nav>menu</nav></Headroom>);

    setScroll(300);
    expect(inner(container).className).toBe('headroom headroom--unpinned headroom-disable-animation');
    expect(inner(container).style.position).toBe('fixed');
    expect(inner(container).style.transform).toBe('translate3D(0, -100%, 0)');

    setScroll(250);
    expect(inner(container).className).toBe('headroom headroom--pinned headroom--scrolled');
    expect(inner(container).style.transform).toBe('translate3D(0, 0, 0)');

    setScroll(400);
    expect(inner(container).className).toBe('headroom headroom--unpinned headroom--scrolled');

    setScroll(0);
    act(() => { vi.runAllTimers(); });
    expect(inner(container).className).toBe('headroom headroom--unfixed headroom-disable-animation');
    expect(inner(container).style.position).toBe('relative');
    vi.useRealTimers();
  });

  it('ignores overscroll past the bottom of the page', () => {
    const { container } = render(<Headroom><nav>menu</nav></Headroom>);
    setScroll(4900); // 4900 + the window height > 5000
    expect(inner(container).className).toBe('headroom headroom--unfixed');
  });

  it('stops listening when unmounted', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<Headroom><nav>menu</nav></Headroom>);
    unmount();
    expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
  });
});
