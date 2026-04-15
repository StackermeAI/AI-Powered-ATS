FROM node:20-alpine AS base

WORKDIR /app

COPY package.json turbo.json ./
COPY apps/web ./apps/web
COPY packages ./packages

RUN npm install

EXPOSE 3000

CMD ["npm", "run", "dev", "--", "--filter=web"]
