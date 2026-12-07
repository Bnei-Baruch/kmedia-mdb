ARG cdn_url="https://cdn.kabbalahmedia.info/"
ARG cdn_hls_url="https://cdn.kab.info/"
ARG public_base="https://kabbalahmedia.info/"
ARG feed_api_url="https://kabbalahmedia.info/feed_api/"
ARG personal_api_url="https://kabbalahmedia.info/backend/my/"
ARG chronicles_url="https://chronicles.kli.one/"
ARG file_trimmer_api_url="https://trim.kab.sh/rest/trim"
ARG mdb_rest_api_url="https://staging-archive.kabbalahmedia.info/mdb-api/"
ARG archive_stt_url="https://ai-tools.kab.info/archive-stt/"
ARG kc_api_url="https://accounts.kab.info/auth"
ARG agentic_search_mode="both"

# FROM bneibaruch/kmedia_base:30 AS build
FROM node:24 AS build
RUN corepack enable

LABEL maintainer="edoshor@gmail.com"

ARG cdn_url
ARG cdn_hls_url
ARG public_base
ARG feed_api_url
ARG personal_api_url
ARG chronicles_url
ARG file_trimmer_api_url
ARG mdb_rest_api_url
ARG archive_stt_url
ARG kc_api_url
ARG agentic_search_mode

WORKDIR /app

ENV REACT_APP_ENV=production \
    REACT_APP_AGENTIC_SEARCH_MODE=${agentic_search_mode} \
    REACT_APP_API_BACKEND=/backend/ \
    REACT_APP_ASSETS_BACKEND=/assets/ \
    REACT_APP_IMAGINARY_URL=/imaginary/ \
    REACT_APP_IMAGINARY_INTERNAL_HOST=nginx \
    REACT_APP_LOCALES_BACKEND=/ \
    REACT_APP_CDN_URL=${cdn_url} \
    REACT_APP_CDN_HLS_URL=${cdn_hls_url} \
    REACT_APP_PUBLIC_BASE=${public_base} \
    REACT_APP_FEED=${feed_api_url} \
    REACT_APP_PERSONAL_API_BACKEND=${personal_api_url} \
    REACT_APP_CHRONICLES_BACKEND=${chronicles_url} \
    REACT_APP_FILE_TRIMMER_API=${file_trimmer_api_url} \
    REACT_APP_MDB_REST_API_URL=${mdb_rest_api_url} \
    REACT_APP_ARCHIVE_STT_URL=${archive_stt_url} \
    REACT_KC_API_URL=${kc_api_url}

COPY . .

# node:24's bundled yarn reads yarnPath in .yarnrc.yml and delegates to the
# committed .yarn/releases/yarn-4.16.0.cjs (no network, no corepack download)
RUN yarn install --immutable && \
    yarn build

FROM node:24-slim

ARG cdn_url
ARG cdn_hls_url
ARG public_base
ARG feed_api_url
ARG personal_api_url
ARG chronicles_url
ARG file_trimmer_api_url
ARG mdb_rest_api_url
ARG archive_stt_url
ARG kc_api_url
ARG agentic_search_mode

WORKDIR /app
COPY --from=build /app .

ENV NODE_ENV=production \
    REACT_APP_AGENTIC_SEARCH_MODE=${agentic_search_mode} \
    REACT_APP_BASE_URL=${public_base} \
    REACT_APP_API_BACKEND=http://nginx/backend/ \
    REACT_APP_ASSETS_BACKEND=${public_base}assets/ \
    REACT_APP_IMAGINARY_URL=${public_base}imaginary/ \
    REACT_APP_IMAGINARY_INTERNAL_HOST=nginx \
    REACT_APP_CDN_URL=${cdn_url} \
    REACT_APP_CDN_HLS_URL=${cdn_hls_url} \
    REACT_APP_PUBLIC_BASE=${public_base} \
    REACT_APP_FEED=${feed_api_url} \
    REACT_APP_PERSONAL_API_BACKEND=${personal_api_url} \
    REACT_APP_CHRONICLES_BACKEND=${chronicles_url} \
    REACT_APP_FILE_TRIMMER_API=${file_trimmer_api_url} \
    REACT_APP_MDB_REST_API_URL=${mdb_rest_api_url} \
    REACT_APP_ARCHIVE_STT_URL=${archive_stt_url} \
    REACT_KC_API_URL=${kc_api_url}

EXPOSE 3000
ENTRYPOINT ["/app/misc/docker-entrypoint.sh"]

