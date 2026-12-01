# One multi-stage file builds all three images: `--target bff`, `mock-vendor` or `web`.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contract/package.json packages/contract/
COPY apps/bff/package.json apps/bff/
COPY apps/mock-vendor/package.json apps/mock-vendor/
COPY apps/web/package.json apps/web/
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM deps AS build
COPY tsconfig.base.json ./
COPY contracts contracts
COPY packages packages
COPY apps apps
RUN npm run build -w @cq/mock-vendor -w @cq/bff -w @cq/web

# Production dependencies only, run as the non-root `node` user.
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY packages/contract/package.json packages/contract/
COPY apps/bff/package.json apps/bff/
COPY apps/mock-vendor/package.json apps/mock-vendor/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
USER node

FROM runtime AS bff
COPY --from=build /app/apps/bff/dist apps/bff/dist
EXPOSE 4000
CMD ["node", "apps/bff/dist/server.js"]

FROM runtime AS mock-vendor
COPY contracts contracts
COPY --from=build /app/apps/mock-vendor/dist apps/mock-vendor/dist
EXPOSE 4010
CMD ["node", "apps/mock-vendor/dist/server.js"]

FROM nginx:1.27-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
