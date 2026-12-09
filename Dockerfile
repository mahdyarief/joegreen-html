# Static mock app (no build step): serve the site files with nginx.
# Image contains only what the browser loads — see .dockerignore.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

WORKDIR /usr/share/nginx/html
COPY index.html ./
COPY assets ./assets
COPY css ./css
COPY js ./js
COPY mobile ./mobile

# COPY preserves host modes; some checkout files are 0600 and would 403 under nginx.
RUN find . -type d -exec chmod a+rx {} + && find . -type f -exec chmod a+r {} +

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
