import { isLocalHost, securityHeaders } from '../../server/security.mjs';

const cspFor = host => {
  const headers = {};
  const res     = { setHeader: (k, v) => (headers[k.toLowerCase()] = v), getHeader: k => headers[k.toLowerCase()], removeHeader: () => {} };
  securityHeaders({ headers: { host } }, res, () => {});
  return headers['content-security-policy'];
};

describe('upgrade-insecure-requests', () => {
  // WebKit applies it to http://localhost, so a local build stays blank in Safari and the iPhone e2e projects.
  it('is left out on a local build', () => {
    for (const host of ['localhost:3312', '127.0.0.1:3001', '[::1]:3000', 'kmedia.localhost'])
      expect(cspFor(host)).not.toContain('upgrade-insecure-requests');
  });

  it('stays on the site and on any other host', () => {
    for (const host of ['kabbalahmedia.info', 'kabbalahmedia.info:443', 'staging.kabbalahmedia.info', 'localhost.evil.com', undefined])
      expect(cspFor(host)).toContain('upgrade-insecure-requests');
  });

  it('keeps the rest of the policy the same on both', () => {
    const local = cspFor('localhost:3312').split(';').map(d => d.trim()).filter(Boolean);
    const site  = cspFor('kabbalahmedia.info').split(';').map(d => d.trim()).filter(Boolean);
    expect(site.filter(d => d !== 'upgrade-insecure-requests')).toEqual(local);
  });

  it('recognizes local hosts only', () => {
    expect(isLocalHost('localhost')).toBe(true);
    expect(isLocalHost('app.localhost:8080')).toBe(true);
    expect(isLocalHost('localhost.kabbalahmedia.info')).toBe(false);
    expect(isLocalHost('')).toBe(false);
  });
});
