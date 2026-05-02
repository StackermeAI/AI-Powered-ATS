# AI-Powered ATS MVP

An MVP SaaS for small recruiting teams: publish a job, collect applications, parse and score resumes with AI, review candidates, move applications through the pipeline, and manage billing.

## MVP Scope

This build is intentionally focused on the paid recruiting loop:

- Recruiter authentication and protected workspace
- Organization/team settings
- Job creation, editing, publishing, and public job pages
- Public candidate application with resume upload
- Candidate and application review
- AI resume parsing, matching, scoring, and summaries
- Application stage movement from applied to hired/rejected
- Notes, recruiter rating, and activity history
- Billing plan, usage, Stripe checkout, and billing portal

Dashboard navigation is limited to the core MVP areas: Overview, Jobs, Candidates, Applications, Billing, and Settings. Deeper reporting and interview coordination routes can still exist in the codebase, but they are not part of the primary MVP surface.

## Monorepo

```text
apps/web      Next.js recruiter and public application UI
apps/api      NestJS API
packages/db   Prisma schema, migrations, seed
packages/ai   OpenAI clients, prompts, parsing, scoring
packages/queue BullMQ workers for resumes, scoring, embeddings, email
infra          Docker, nginx, deploy helpers
```

## Local MVP Setup

1. Install dependencies:

```bash
npm install
```

2. Configure `.env` from the sanitized example:

```bash
cp .env.example .env
```

Required for a useful local run:

```env
DATABASE_URL=postgresql://postgres:1234@localhost:5432/ats_db
REDIS_URL=redis://localhost:6480
JWT_SECRET=replace-with-a-32-character-development-secret
WEB_ORIGIN=http://localhost:3000
APP_BASE_URL=http://localhost:3000
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=password123
FILE_STORAGE_PROVIDER=local
UPLOAD_STORAGE_DIR=storage/uploads
```

Add `OPENAI_API_KEY` when testing AI parsing/scoring. Add Stripe and SMTP values when testing billing and email.

3. Start Postgres and Redis:

```bash
docker compose -f infra/docker/docker-compose.yml up db redis
```

4. Prepare the database:

```bash
npm run generate -w @ai-powered-ats/db
npm run migrate:deploy -w @ai-powered-ats/db
npm run db:seed -w @ai-powered-ats/db
```

The seed creates a trial organization, admin user, published demo job, candidate, application, AI-style score data, and demo resume record.

5. Start the app:

```bash
npm run dev
```

6. In another terminal, start workers when testing async AI/upload flows:

```bash
npm run worker -w @ai-powered-ats/queue
```

Open `http://localhost:3000` and sign in with the seed admin credentials.

## MVP Smoke Test

Before demoing or deploying, verify this path:

1. Log in as the seed admin.
2. Confirm the overview dashboard loads.
3. Create or edit a job and set it to published.
4. Open the public job page.
5. Submit a candidate application with a PDF or DOCX resume.
6. Confirm the candidate and application appear in the recruiter dashboard.
7. Confirm resume parsing and scoring complete after the worker runs.
8. Open the application detail page and review AI score, summary, strengths, gaps, and matched skills.
9. Add recruiter rating/notes.
10. Move the application through screening, interview, offer, hired, or rejected.
11. Visit Billing and verify plan/usage display.

## Production MVP Checklist

Required services:

- Managed Postgres
- Managed Redis
- S3-compatible storage
- SMTP provider
- Stripe account with checkout prices and webhook
- OpenAI API key
- HTTPS web/API origins

Required production environment:

```env
NODE_ENV=production
DATABASE_URL=
REDIS_URL=
JWT_SECRET=
WEB_ORIGIN=
APP_BASE_URL=
NEXT_PUBLIC_API_BASE_URL=
OPENAI_API_KEY=
FILE_STORAGE_PROVIDER=s3
S3_REGION=
S3_BUCKET_NAME=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
EMAIL_FROM_ADDRESS=
EMAIL_SMTP_HOST=
EMAIL_SMTP_PORT=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRO_PRICE_ID=
STRIPE_TEAM_PRICE_ID=
```

Deploy web, API, and worker as separate processes. Run Prisma migrations before promoting a release:

```bash
npm run migrate:deploy -w @ai-powered-ats/db
npm run build
```

## MVP Definition Of Done

The MVP is ready for first users when a recruiter can sign up or be seeded, publish a job, share a public apply link, receive a real resume, get a useful AI screening result, update the application stage, and subscribe without manual database changes.
