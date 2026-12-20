import { healthCheckKC } from './adapter';

const response = (status, onRead) => ({ status, ok: status < 400, text: vi.fn(async () => { onRead?.(); return '{}'; }) });

describe('healthCheckKC', () => {
  afterEach(() => vi.restoreAllMocks());

  // An unread body keeps the request open in the browser, so the page never goes network-idle.
  it('reads the response body', async () => {
    const resp = response(200);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(resp);
    await healthCheckKC();
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/realms\/main\/\.well-known\/openid-configuration$/), { cache: 'no-store' });
    expect(resp.text).toHaveBeenCalledOnce();
  });

  it('fails, after reading the body, when the server answers with an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const resp = response(503);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(resp);
    await expect(healthCheckKC()).rejects.toThrow('keycloak server returned 503');
    expect(resp.text).toHaveBeenCalledOnce();
    expect(console.error).toHaveBeenCalledWith('KC health check failed:', 'keycloak server returned 503');
  });

  it('fails when the server cannot be reached', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(healthCheckKC()).rejects.toThrow('Failed to fetch');
  });
});
