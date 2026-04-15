FROM node:20-alpine AS base

WORKDIR /app

COPY package.json turbo.json ./
COPY packages ./packages

RUN npm install

CMD ["npm", "run", "worker:scoring", "--workspace", "@ai-powered-ats/queue"]
