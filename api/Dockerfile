FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json api/package.json
COPY site/package.json site/package.json
RUN npm ci
COPY scripts scripts
COPY api api
COPY migrations migrations
ARG SERVER_GIT_SHA
ARG FRONTEND_GIT_SHA
ARG GITHUB_SHA
ENV GITHUB_SHA=${GITHUB_SHA} SERVER_GIT_SHA=${SERVER_GIT_SHA} FRONTEND_GIT_SHA=${FRONTEND_GIT_SHA}
RUN node scripts/build-info.mjs --write-api --strict
RUN npm run build --workspace @quorumworks/api

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json api/package.json
COPY site/package.json site/package.json
RUN npm ci --omit=dev
COPY --from=build /app/api/dist api/dist
COPY migrations migrations
RUN mkdir -p /app/data
EXPOSE 8788
CMD ["sh", "-c", "npm run db:migrate --workspace @quorumworks/api && npm run start --workspace @quorumworks/api"]
