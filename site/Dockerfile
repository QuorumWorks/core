FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json api/package.json
COPY site/package.json site/package.json
RUN npm ci
COPY scripts scripts
COPY docs docs
COPY site site
ARG SERVER_GIT_SHA
ARG FRONTEND_GIT_SHA
ARG GITHUB_SHA
ENV GITHUB_SHA=${GITHUB_SHA} SERVER_GIT_SHA=${SERVER_GIT_SHA} FRONTEND_GIT_SHA=${FRONTEND_GIT_SHA}
RUN npm run build --workspace @quorumworks/site

FROM nginx:1.27-alpine
COPY --from=build /app/site/dist /usr/share/nginx/html
COPY site/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
