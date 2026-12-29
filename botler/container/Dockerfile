FROM node:22-alpine

WORKDIR /app

COPY botler/container/server.mjs /app/server.mjs
COPY fluxer_app/dist /app/dist

ENV PORT=8080
ENV DIST_DIR=/app/dist
ENV MEDIA_VIA_PROXY=1

EXPOSE 8080

CMD ["node", "/app/server.mjs"]
