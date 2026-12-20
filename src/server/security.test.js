import { securityHeaders } from '../../server/security.mjs';

// The Content-Security-Policy header the server sends, as { directive: [sources] }.
const csp = () => {
  const headers = {};
  const res     = { setHeader: (k, v) => (headers[k.toLowerCase()] = v), getHeader: k => headers[k.toLowerCase()], removeHeader: () => {} };
  securityHeaders({ headers: {} }, res, () => {});
  return Object.fromEntries(headers['content-security-policy'].split(';').map(d => {
    const [name, ...sources] = d.trim().split(/\s+/);
    return [name, sources];
  }));
};

describe('security headers', () => {
  // The twitter feed shows tweet videos with <video src="https://video.twimg.com/...">.
  it('lets the twitter feed play its videos', () => {
    expect(csp()['media-src']).toContain('video.twimg.com');
  });

  it('keeps the site\'s own media hosts', () => {
    expect(csp()['media-src']).toEqual(expect.arrayContaining(["'self'", 'blob:', '*.kabbalahmedia.info', '*.kab.info', '*.kab.sh']));
  });
});
