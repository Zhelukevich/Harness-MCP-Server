FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json server.ts ./
COPY src/ ./src/
COPY scripts/ ./scripts/
COPY tests/ ./tests/
COPY kit/ ./kit/
RUN npm run build

FROM node:24-alpine AS runtime

WORKDIR /app

COPY --from=build --chown=node:node /app/dist/ ./dist/

USER node
ENTRYPOINT ["node", "dist/server.mjs"]
