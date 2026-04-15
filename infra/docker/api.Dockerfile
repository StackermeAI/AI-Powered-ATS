FROM node:20-alpine AS base

WORKDIR /app

COPY package.json turbo.json ./
COPY apps/api ./apps/api
COPY packages ./packages

RUN npm install

EXPOSE 3001

CMD ["npm", "run", "dev", "--", "--filter=api"]
