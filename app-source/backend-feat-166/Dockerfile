FROM node:22-alpine AS build

WORKDIR /tmp

COPY package.json ./package.json

# Yarn install with proposional/safe lock
# COPY yarn.stable.lock ./yarn.lock
COPY yarn.lock ./yarn.lock
RUN yarn install --frozen-lockfile

COPY . .

# Generate swagger/open-api json first
ARG ENV_TARGET
COPY env/${ENV_TARGET}.env .env
RUN yarn api:docs:gen && yarn build

FROM node:22-alpine

# Set Timezone to UTC
RUN apk add --no-cache tzdata
ENV TZ=UTC

WORKDIR /app

# Define ENV_TARGET when building docker image (development, staging, production)
ARG ENV_TARGET

# Build Metadata for HealthRouter
ARG BUILD_TIME
ARG GIT_COMMIT
ARG GIT_BRANCH

# Persist as ENV
ENV BUILD_TIME=$BUILD_TIME
ENV GIT_COMMIT=$GIT_COMMIT
ENV GIT_BRANCH=$GIT_BRANCH

COPY --from=build /tmp/config ./config
COPY --from=build /tmp/consoles ./consoles
COPY --from=build /tmp/dist ./dist
COPY --from=build /tmp/locales ./locales
COPY --from=build /tmp/migrations ./migrations
COPY --from=build /tmp/node_modules ./node_modules
COPY --from=build /tmp/public ./public
COPY --from=build /tmp/tmp ./tmp
COPY --from=build /tmp/views ./views
COPY --from=build /tmp/seeders ./seeders

COPY --from=build /tmp/env/${ENV_TARGET}.env .env
COPY --from=build /tmp/package.json package.json

EXPOSE 3000

# start:docker is created to include yarn migrate before running
CMD ["yarn", "start:docker"]
