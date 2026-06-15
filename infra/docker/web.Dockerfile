FROM node:20-alpine AS base

WORKDIR /app

COPY package.json package-lock.json turbo.json ./
COPY apps/web ./apps/web
COPY packages ./packages

RUN npm config set fetch-retries 5
RUN npm config set fetch-retry-factor 2
RUN npm config set fetch-retry-mintimeout 20000
RUN npm config set fetch-retry-maxtimeout 120000

RUN npm ci

EXPOSE 3003

CMD ["npm", "run", "dev", "--", "--filter=web"]
