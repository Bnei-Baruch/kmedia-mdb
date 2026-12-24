import fs from 'fs';
import http from 'http';
import https from 'https';

/**
 * Local https (optional): HTTPS_CERT and HTTPS_KEY are paths to a PEM certificate and its key,
 * e.g. made by `yarn certs` (mkcert). Without them the server speaks plain http, as before.
 * Production runs behind nginx, which terminates TLS, and sets neither.
 */
export const httpsOptions = (env = process.env, readFile = fs.readFileSync) => {
  const { HTTPS_CERT: cert, HTTPS_KEY: key } = env;
  if (!cert && !key) return null;
  if (!cert || !key) throw new Error('Local https needs both HTTPS_CERT and HTTPS_KEY (see `yarn certs`)');
  return { cert: readFile(cert), key: readFile(key) };
};

// An http or https server (not listening yet) for the express app.
export const createAppServer = (app, env = process.env, readFile = fs.readFileSync) => {
  const tls = httpsOptions(env, readFile);
  return { server: tls ? https.createServer(tls, app) : http.createServer(app), scheme: tls ? 'https' : 'http' };
};
