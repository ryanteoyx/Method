FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node package.json server.mjs agent.mjs preview.mjs video.mjs recording-proof.mjs queue-import.mjs LICENSE ./
COPY --chown=node:node public ./public
COPY --chown=node:node data ./data
USER node
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
CMD ["node","server.mjs"]
