FROM node:20-alpine AS base

WORKDIR /app

COPY package.json package-lock.json turbo.json ./
COPY apps/api ./apps/api
COPY packages ./packages

RUN npm config set fetch-retries 5
RUN npm config set fetch-retry-factor 2
RUN npm config set fetch-retry-mintimeout 20000
RUN npm config set fetch-retry-maxtimeout 120000

RUN npm ci

RUN npm exec turbo run build --filter=@ai-powered-ats/api...

EXPOSE 3001

CMD ["npm", "run", "start", "-w", "@ai-powered-ats/api"]
