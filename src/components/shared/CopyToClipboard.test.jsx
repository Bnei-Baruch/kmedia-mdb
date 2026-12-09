import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import CopyToClipboard from './CopyToClipboard';

const setClipboard = clipboard => Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });

describe('CopyToClipboard', () => {
  afterEach(() => {
    setClipboard(undefined);
    delete document.execCommand;
  });

  it('copies with the Clipboard API, then calls onCopy and keeps the child\'s onClick', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard({ writeText });
    const onCopy  = vi.fn();
    const onClick = vi.fn();

    render(<CopyToClipboard text="https://kab.info/x" onCopy={onCopy}><button onClick={onClick}>copy</button></CopyToClipboard>);
    fireEvent.click(screen.getByText('copy'));

    await waitFor(() => expect(onCopy).toHaveBeenCalledWith('https://kab.info/x', true));
    expect(writeText).toHaveBeenCalledWith('https://kab.info/x');
    expect(onClick).toHaveBeenCalled();
  });

  it('falls back to a hidden textarea when the Clipboard API is blocked (embed iframe)', async () => {
    setClipboard({ writeText: () => Promise.reject(new Error('not allowed')) });
    let copied;
    document.execCommand = vi.fn(() => {
      copied = document.querySelector('textarea').value;
      return true;
    });
    const onCopy = vi.fn();

    render(<CopyToClipboard text="<iframe>" onCopy={onCopy}><span>embed</span></CopyToClipboard>);
    fireEvent.click(screen.getByText('embed'));

    await waitFor(() => expect(onCopy).toHaveBeenCalledWith('<iframe>', true));
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(copied).toBe('<iframe>');
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('reports a failed copy', async () => {
    document.execCommand = vi.fn(() => false);
    const onCopy = vi.fn();

    render(<CopyToClipboard text="t" onCopy={onCopy}><span>x</span></CopyToClipboard>);
    fireEvent.click(screen.getByText('x'));

    await waitFor(() => expect(onCopy).toHaveBeenCalledWith('t', false));
  });
});
