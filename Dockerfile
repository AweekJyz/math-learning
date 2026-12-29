FROM node:24-bookworm-slim AS build
WORKDIR /srv/learning
COPY build.mjs ./
COPY src/ ./src/
RUN node build.mjs --server

FROM node:24-bookworm-slim
WORKDIR /srv/learning
COPY --from=build /srv/learning/dist/public/learning.html ./dist/public/learning.html
COPY server/ ./server/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 LEARNING_DATA=/data
USER node
EXPOSE 8080
CMD ["node","server/main.mjs"]
