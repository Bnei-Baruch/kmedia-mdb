// ignore styles and replace images with their final path from webpack manifest
require('ignore-styles');
require('file-loader');
const path     = require('path');
const manifest = require('../build/asset-manifest');
const logger   = require('./logger');
require('ignore-styles').default(undefined, (module, filename) => {
  if (filename.endsWith('.png')
    || filename.endsWith('.jpg')
    || filename.endsWith('.jpeg')) {
    module.exports = `${manifest[path.join('static', 'media', path.basename(filename))]}`;
  }
});

require('@babel/register')({
  ignore: [/(node_modules)/],
  presets: ['@babel/preset-env', '@babel/preset-react'],
  plugins: [
    '@babel/plugin-syntax-dynamic-import',
    'dynamic-import-node',
    'jaybe-react-loadable/babel',
    '@babel/plugin-transform-optional-chaining',
    '@babel/plugin-transform-class-properties',
    '@babel/plugin-transform-nullish-coalescing-operator',
    '@babel/plugin-transform-export-namespace-from',
    '@babel/plugin-proposal-throw-expressions',
  ],
});

require('dotenv').config({ quiet: true });

const app = process.env.NODE_ENV === 'development'
  ? require('./app-dev')
  : require('./app-prod');

const PORT = process.env.SERVER_PORT || 3001;

app.listen(PORT, error => {
  if (error) {
    return logger.error(`something bad happened: ${error} :(`);
  }

  return logger.info(`App listening on port ${PORT}!`);
});

app.on('error', error => {
  if (error.syscall !== 'listen') {
    throw error;
  }

  const bind = typeof PORT === 'string'
    ? `Pipe ${PORT}`
    : `Port ${PORT}`;

  // handle specific listen errors with friendly messages
  switch (error.code) {
    case 'EACCES':
      logger.error(`${bind} requires elevated privileges`);
      process.exit(1);
      break;
    case 'EADDRINUSE':
      logger.error(`${bind} is already in use`);
      process.exit(1);
      break;
    default:
      throw error;
  }
});
