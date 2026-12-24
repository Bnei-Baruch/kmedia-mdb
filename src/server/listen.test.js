import http from 'http';
import https from 'https';

import { createAppServer, httpsOptions } from '../../server/listen.mjs';

const readFile = path => `pem of ${path}`;

describe('local https', () => {
  it('stays on http when neither file is given', () => {
    expect(httpsOptions({}, readFile)).toBeNull();
    const { server, scheme } = createAppServer(() => {}, {}, readFile);
    expect(scheme).toBe('http');
    expect(server).toBeInstanceOf(http.Server);
    expect(server).not.toBeInstanceOf(https.Server);
  });

  it('reads the certificate and key when both are given', () => {
    expect(httpsOptions({ HTTPS_CERT: 'c.pem', HTTPS_KEY: 'k.pem' }, readFile))
      .toEqual({ cert: 'pem of c.pem', key: 'pem of k.pem' });
  });

  it('refuses half a setup instead of silently serving http', () => {
    expect(() => httpsOptions({ HTTPS_CERT: 'c.pem' }, readFile)).toThrow(/both HTTPS_CERT and HTTPS_KEY/);
    expect(() => httpsOptions({ HTTPS_KEY: 'k.pem' }, readFile)).toThrow(/both HTTPS_CERT and HTTPS_KEY/);
  });
});
