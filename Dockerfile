FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node service/ service/
COPY --chown=node:node web/cards.json web/cards.json
RUN mkdir /data && chown node:node /data
ENV NODE_ENV=production PORT=8080 BIND=0.0.0.0 DB_FILE=/data/progress.sqlite
USER node
EXPOSE 8080
CMD ["node","service/main.cjs"]
