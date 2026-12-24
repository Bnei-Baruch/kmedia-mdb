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
    expect(csp()['media-src']).toContain('*.twimg.com');
  });

  it('keeps the site\'s own media hosts', () => {
    expect(csp()['media-src']).toEqual(expect.arrayContaining(["'self'", 'blob:', '*.kabbalahmedia.info', '*.kab.info', '*.kab.sh']));
  });

  // The pdf.js worker is served from the site itself; *.kabbalahmedia.info does not match the bare domain.
  it('lets the PDF viewer start its worker from the site itself', () => {
    expect(csp()['worker-src']).toEqual(expect.arrayContaining(["'self'", 'blob:']));
  });
});
