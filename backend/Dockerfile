FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5001

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node src ./src

EXPOSE 5001

USER node

CMD ["node", "src/server.js"]
