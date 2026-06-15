FROM node:20-alpine AS base

WORKDIR /app

COPY package.json turbo.json ./
COPY apps/api ./apps/api
COPY packages ./packages

RUN npm install
RUN npm run generate --workspace @ai-powered-ats/db
RUN npm run build

EXPOSE 3001

WORKDIR /app

CMD ["sh", "-c", "npm run migrate:deploy --workspace @ai-powered-ats/db && npm run dev --workspace @ai-powered-ats/api"]
