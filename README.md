## Overview

BB Archive public site front-end.

[![CircleCI](https://circleci.com/gh/Bnei-Baruch/kmedia-mdb.svg?style=shield&circle-token=eca42e6b560ebed2a45ee2c737457c1006ff4a59)](https://circleci.com/gh/Bnei-Baruch/kmedia-mdb)
[![Maintainability](https://api.codeclimate.com/v1/badges/0be642c3213449758fb2/maintainability)](https://codeclimate.com/github/Bnei-Baruch/kmedia-mdb/maintainability)
[![Test Coverage](https://api.codeclimate.com/v1/badges/0be642c3213449758fb2/test_coverage)](https://codeclimate.com/github/Bnei-Baruch/kmedia-mdb/test_coverage)
[![Coverage Status](https://coveralls.io/repos/github/Bnei-Baruch/kmedia-mdb/badge.svg?branch=master)](https://coveralls.io/github/Bnei-Baruch/kmedia-mdb?branch=master)

## License
   [![license](https://img.shields.io/badge/license-MIT-green.svg)](https://github.com/Bnei-Baruch/kmedia-mdb/blob/master/LICENSE)
           
   This project is licensed under the terms of the [MIT license](/LICENSE.md).

## Contributing

Develop your feature locally and submit a pull request.

Make sure you have [Node.js](https://nodejs.org) and [Yarn](https://yarnpkg.com/) installed. Then:

1. Clone this repo
```shell
$ git clone https://github.com/Bnei-Baruch/kmedia-mdb.git
```

2. Install all dependencies
```shell
$ cd kmedia-mdb
$ yarn install
```

3. Configure environment
```shell
$ cp .env.sample .env
```
Open `.env` in your favorite editor and set all variables to their appropriate values.


4. Run dev server
```shell
$ yarn start
```

### Local https (optional)

Some things behave differently over https: `Secure` cookies (Safari drops them on http), APIs
browsers allow only on secure origins (clipboard, service workers, camera and microphone),
mixed-content and `upgrade-insecure-requests` rules, and opening the site from a phone on the LAN.
To serve the local server over https with a certificate your machine trusts:

```shell
$ brew install mkcert          # once (Linux: see https://github.com/FiloSottile/mkcert)
$ mkcert -install              # once: adds a local root certificate to the system trust store
$ yarn certs                   # writes .certs/localhost.pem and .certs/localhost-key.pem
```

Then set both paths (in `.env`, or on the command line) and start as usual:

```shell
HTTPS_CERT=.certs/localhost.pem
HTTPS_KEY=.certs/localhost-key.pem
```

The server then answers on `https://localhost:<SERVER_PORT>`; without the two variables it
stays on http. For a phone on the LAN, add the computer's address to the `yarn certs`
command and install mkcert's root certificate (`mkcert -CAROOT`) on the phone.
e2e against it: `BASE_URL=https://localhost:3001 npx playwright test`.

Login: Keycloak (`kmedia-public` client) sends the browser back only to addresses listed in the
client's valid redirect URIs: `http://localhost:*` and `https://localhost:*`. Any other address,
such as the computer's LAN address on a phone, bounces to Keycloak's "Invalid parameter:
redirect_uri" page on load.

## Player API
[Kabbalahmedia Embedded Player API](public/KMedia%20Player%20Api.pdf)
## Thanks


<a href="https://www.jetbrains.com" target="_blank" title="JetBrains">
<img alt="JetBrains logo" src="https://cdn.rawgit.com/JetBrains/logos/706c8cc4/web/jetbrains/jetbrains-variant-3.svg">
</a>

<strong>Thank You </strong> [JetBrains](https://www.jetbrains.com) **!** 
For your most generous support. The best IDEs and dev tools ever.


<a href="https://www.browserstack.com" target="_blank" title="BrowserStack">
<img alt="BrowserStack logo" src="https://www.browserstack.com/images/layout/browserstack-logo-600x315.png" width="180" height="95">
</a>

We send our thanks to the wonderful folks at [BrowserStack](https://www.browserstack.com) for granting us free access to their excellent testing platform.


