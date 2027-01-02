# The whole application in one image: the API, the built web app and the database commands.
#
# Build it from the root of the repository, because the packages depend on each other:
#   docker build --file apps/api/Dockerfile .

# Pinned by digest, so that the same commit always uses the same base.
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base
WORKDIR /app
RUN npm install --global pnpm@12.31.0
# The manifests come first: while they do not change, the installs below come from the cache.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY db/package.json db/
COPY packages/agent/package.json packages/agent/
COPY packages/contracts/package.json packages/contracts/
COPY packages/evals/package.json packages/evals/
COPY packages/metrics/package.json packages/metrics/

# Builds the page. Nothing else here goes to the final image.
FROM base AS web
RUN pnpm install --frozen-lockfile --filter @finance-copilot/web...
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/web apps/web
RUN pnpm --filter @finance-copilot/web build

FROM base
# Only what runs in production, without the tools for tests and builds.
RUN pnpm install --frozen-lockfile --prod --filter @finance-copilot/api...
COPY db db
COPY packages packages
COPY apps/api apps/api
COPY --from=web /app/apps/web/dist apps/web/dist

# The image comes with this user, which cannot change the files above.
USER node
ENV NODE_ENV=production HOST=0.0.0.0 WEB_DIRECTORY=/app/apps/web/dist
EXPOSE 4131
# Node.js runs the TypeScript files directly. Starting it without pnpm in between lets it
# receive the signal to stop.
CMD ["node", "apps/api/src/server.ts"]
