FROM node:20-alpine AS base

WORKDIR /app

COPY package.json turbo.json ./
COPY packages ./packages

RUN npm install
RUN npm run generate --workspace @ai-powered-ats/db
RUN npm run build

WORKDIR /app/packages/queue

CMD ["node", "--import", "tsx", "src/bootstrap/worker.bootstrap.ts"]
