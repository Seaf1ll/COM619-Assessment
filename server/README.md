# Global Cuisine backend

The API for Global Cuisine: Express, TypeScript, Prisma 7 and PostgreSQL (Neon). Everything here is run from inside the `server/` folder.

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `DATABASE_URL` and `JWT_SECRET` in `.env`. **Never commit this file or paste its contents anywhere.**

```bash
npx prisma generate
npx prisma migrate deploy
npx tsx prisma/seedCategories.ts
npm run dev
```

The API runs on http://localhost:3000. Check it with `GET /api/health`.

## Scripts

| Command           | What it does                                        |
| ----------------- | --------------------------------------------------- |
| `npm run dev`     | Starts the API with auto restart                    |
| `npm run build`   | Generates the Prisma client and compiles to `dist/` |
| `npm start`       | Runs the compiled server (used in production)       |
| `npm test`        | Runs all backend tests (Vitest and supertest)       |
| `npm run db:seed` | Wipes users and adds demo data, **CI only**         |

> **Warning:** never run `npm run db:seed` against the shared Neon database.

## Environment variables

| Name              | Purpose                                                                |
| ----------------- | ---------------------------------------------------------------------- |
| `DATABASE_URL`    | PostgreSQL connection string                                           |
| `JWT_SECRET`      | Secret used to sign login tokens, the server will not start without it |
| `FRONTEND_ORIGIN` | Frontend address(es) allowed by CORS, separated by commas              |
| `PORT`            | Port to listen on, set by the host in production                       |

## Database changes

The schema lives in `prisma/schema.prisma`. To change it:

```bash
npx prisma migrate dev --name describe_the_change
```

This creates a migration file that is committed with the code. Production applies migrations with `npx prisma migrate deploy`.

## Deployment

The API runs on Railway and is deployed from this folder with `railway up`. See the root README for the full picture.
