# Global Cuisine

**Global Cuisine** is a recipe sharing web application where people can discover dishes from around the world, share their own recipes, and save the ones they love. It was built by a team of four for the **COM619 DevOps** module at Solent University, with a focus on agile teamwork, a Git workflow, continuous integration and delivery, and monitoring.

|                         |                                                                 |
| ----------------------- | --------------------------------------------------------------- |
| **Live app (frontend)** | https://global-cuisine-hub.netlify.app                          |
| **Live API**            | https://global-cuisine-api-production.up.railway.app/api/health |
| **Project board**       | https://github.com/users/Seaf1ll/projects/4                     |
| **Licence**             | Apache License 2.0                                              |

The frontend is hosted on Netlify, the API on Railway and the database on Neon, so one provider having a problem does not take down the whole project.

---

## Team

| Name               | Main responsibility                                                                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kenny Bello        | Figma design, login and profile, Google sign in, categories, photo uploads, recipe editing, popular recipes, card design, tests, pipeline, deployment and monitoring |
| Badreddine Elfakir | Backend and database design, Neon and Prisma setup, register, login and logout with JWT, recipes API, connecting the backend to the frontend, backend tests, CI pipeline, code reviews, security fixes, README docs, Backend deployment|
| Jake Navarro       | Repository owner and early frontend                                                                                                                                  |
| Michael Osaze      | Asked to supply recipe content and photos                                                                                                                            |

---

## Features

### Guests

| Feature                                 | Status |
| --------------------------------------- | ------ |
| Browse recipes with a thumbnail         | Done   |
| Filter by cuisine and browse categories | Done   |
| Create a new account                    | Done   |
| Sign up or sign in with Google          | Done   |

### Signed in users

| Feature                                                                       | Status |
| ----------------------------------------------------------------------------- | ------ |
| Log in and log out                                                            | Done   |
| Upload a profile picture                                                      | Done   |
| Update profile                                                                | Done   |
| Global preferences (dark mode, metric or imperial units)                      | Done   |
| Create recipes (every field is required, ingredient amount and unit optional) | Done   |
| Edit and delete own recipes                                                   | Done   |
| Private or public recipes                                                     | Done   |
| Like and favourite recipes                                                    | Done   |
| Comment on recipes                                                            | Done   |
| Popular recipes on the home page                                              | Done   |

### DevOps

| Practice                                                          | Status                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------ |
| Shared GitHub repository                                          | Done                                                   |
| Apache 2.0 licence                                                | Done                                                   |
| Kanban board and three sprints                                    | Done, see the project board                            |
| Branches and pull requests                                        | Done, work is merged through pull requests             |
| CI pipeline with GitHub Actions                                   | Done, seven jobs (see below)                           |
| Linting and formatting (ESLint and Prettier)                      | Done, checked in CI                                    |
| Unit and integration tests with coverage reports                  | Done                                                   |
| Acceptance tests (Cypress)                                        | Done, run against the live site after every deployment |
| Secret scan and package vulnerability check                       | Done, TruffleHog and npm audit in CI                   |
| Automatic deployment on every push to main                        | Done, Netlify and Railway                              |
| Monitoring (GitHub Action, UptimeRobot, Railway logs and metrics) | Done                                                   |
| Contribution guide (CONTRIBUTING.md)                              | Not started                                            |

---

## Tech stack

| Layer             | Technology                                               |
| ----------------- | -------------------------------------------------------- |
| Frontend          | HTML, CSS, TypeScript                                    |
| Backend           | Node.js, Express, TypeScript                             |
| Database          | PostgreSQL hosted on Neon                                |
| Database toolkit  | Prisma ORM 7                                             |
| Login             | bcrypt password hashing, JSON Web Tokens, Google sign in |
| Tests             | Vitest, supertest and Cypress                            |
| Code quality      | ESLint and Prettier                                      |
| CI and monitoring | GitHub Actions and UptimeRobot                           |
| Hosting           | Railway (API), Netlify (frontend)                        |

---

## Repository structure

```
COM619-Assessment/
├── index.html, recipes.html, ...    frontend pages
├── styles.css                       main stylesheet, imports the files in css/
├── css/                             CSS split by area (recipe cards so far)
├── assets/                          images used by the frontend
├── src/                             frontend TypeScript
├── dist/                            compiled frontend JavaScript
├── tests/                           frontend tests
├── cypress/                         acceptance tests
├── server/                          backend and database (see server/README.md)
├── deploy-site.sh                   collects the public frontend files for Netlify
├── .github/workflows/               CI, deployment and monitoring
├── LICENSE                          Apache License 2.0
└── README.md                        this file
```

The frontend and backend are **separate projects** with their own `package.json`. Install backend packages only inside `server/`.

---

## Getting started

### Requirements

- [Node.js](https://nodejs.org/) 22 or 24 (LTS)
- Git
- A PostgreSQL database. The team uses Neon, so ask Badreddine for access, or use your own local database.

### 1. Clone the repository

```bash
git clone https://github.com/Seaf1ll/COM619-Assessment.git
cd COM619-Assessment
```

### 2. Set up the backend

```bash
cd server
npm install
cp .env.example .env
```

Open `server/.env` and fill in two values. **Never commit this file or paste its contents anywhere.**

- `DATABASE_URL`: your own database connection string.
- `JWT_SECRET`: a long random string. Create one with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

Then:

```bash
npx prisma generate
npx prisma migrate deploy
npx tsx prisma/seedCategories.ts
npm run dev                 # runs on http://localhost:3000
```

Optional sample recipes: `npx tsx prisma/seedRecipes.ts` (needs a free `PIXABAY_API_KEY` in `.env` to download photos).

Google sign in works without extra setup. The Google Client ID is public and is already in the code. To use your own, set `GOOGLE_CLIENT_ID` in `server/.env` and change the ID in `src/google.ts`.

> **Warning:** `npm run db:seed` deletes all users before it adds demo data. It is used by CI on a throwaway database. Never run it against the shared Neon database.

### 3. Run the frontend

Open a second terminal in the top folder of the repo:

```bash
npm install
npm run build               # compiles src/ into dist/ (use "npm run watch" while editing)
```

The pages load their scripts as modules, which browsers block when an HTML file is opened directly from disk. Serve the folder instead, using the **Live Server** extension in VS Code, and open the site at `http://localhost:5500` (Google sign in only allows that address on a laptop), or run:

```bash
npx serve .
```

When the page runs on localhost it talks to the local backend. On any other address it talks to the live API.

### 4. Run the tests and checks

```bash
cd server && npm test       # backend tests (180)
cd .. && npm test           # frontend tests (92)
npm run lint                # ESLint
npm run format:check        # Prettier check (use "npm run format" to fix)
npm run cypress             # acceptance tests against the live site
```

Add `:coverage` to the test commands, for example `npm run test:coverage`, to get a coverage report in the `coverage/` folder.

---

## Pipeline, deployment and monitoring

- **Pipeline:** `.github/workflows/ci.yml` has seven jobs. Five checks run side by side on every push: lint (ESLint and Prettier), secrets (TruffleHog), audit (npm audit), frontend tests and backend tests. The backend tests run against a temporary PostgreSQL database. On `main`, if all checks pass, the **deploy** job publishes the site and the API, and the **acceptance** job runs the Cypress tests against the live site.
- **Backend:** a Railway service built from the `server` folder (build runs `prisma generate` and `tsc`, start runs `npm start`). The pipeline deploys it with the Railway command line tool. Its settings are environment variables: `DATABASE_URL`, `JWT_SECRET`, `PORT` and `FRONTEND_ORIGIN` (the address of the frontend, which the API allows through CORS).
- **Frontend:** a static site on Netlify. `deploy-site.sh` builds the project and copies only the public files into `site-deploy/`, which is then uploaded to Netlify. Nothing from `server/` is ever published.
- **Secrets:** the pipeline reads `DATABASE_URL`, `JWT_SECRET`, `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` and `RAILWAY_TOKEN` from GitHub repository secrets. They are never stored in the code.
- **Hosting history:** the first deployment used Render. Render suspended the account automatically on 15 December, so the backend moved to Railway and the frontend to Netlify. The database on Neon was not affected.
- **Security basics:** passwords are hashed, logins use signed tokens that expire after one hour and can be revoked, every write route checks who owns the data, uploads are limited to 1 MB images, and the API has a rate limit (stricter on login and sign up). With Google sign in, the server checks Google's token and stores only the email and name.
- **Monitoring:**
  - A GitHub Action (`monitor.yml`) checks the API health page, the popular recipes endpoint and the frontend every 10 minutes, and fails if any is down. It prints the status code and response time into the run log.
  - UptimeRobot checks the API health page and the frontend every 5 minutes and records uptime and response times.
  - Railway's own Logs and Metrics tabs show server output and usage.

---

## How we work

- **Sprints:** the work is organised into three sprints, each ending with a working increment of the app.
- **Board:** tasks live on the project board, moving from Backlog to Done.
- **Branches:** work is done on its own branch and merged into `main` through a pull request. Every push to `main` is deployed automatically, so only finished work goes there.
- **Checks:** GitHub Actions lints, tests and scans the project on every push and pull request.
- **Database changes:** the schema is changed through Prisma migrations. See [server/README.md](server/README.md).

---

## Photo credits

Recipe photos come from [Pixabay](https://pixabay.com/) and Wikimedia Commons. They keep their own licences and are credited to their photographers. Photos uploaded by users are stored in the database and belong to the people who uploaded them.

---

## Progress log

### Sprint 1

**Thursday 2 October 2026**

- Created the shared GitHub repository.

**Thursday 9 October 2026**

- All four team members joined the repository and added themselves to the contributors list.
- Added the Apache 2.0 licence.
- Broke the assessment brief down into a full task list for the project board.
- Agreed the tech stack, including TypeScript for both frontend and backend.
- Planned the database design: users, recipes, ingredients, steps, photos, likes, favourites and comments.

**Friday 16 October 2026**

- Built the first three frontend pages: Home, Explore Recipes and Categories.

**Saturday 17 October 2026**

- Created the backend as a separate project in `server/` with Express and TypeScript.
- Added `GET /api/health` and `GET /api/recipes`.

**Thursday 22 October 2026**

- Created the PostgreSQL database on Neon, defined the tables with Prisma and added sample data.
- Connected `GET /api/recipes` to the real database.

### Later work

- **Early December 2026:** login, profiles, categories, creating recipes, likes, favourites and comments, with integration tests for each.
- **9 December 2026:** photo uploads for recipes and profile pictures, editing own recipes, popular recipes, a responsive recipe card grid, and login and API rate limits.
- **10 December 2026:** deployed the backend on Render.
- **11 December 2026:** added the scheduled monitoring check and renamed the licence file so GitHub recognises it.
- **14 December 2026:** made every recipe field required on both the form and the API, with updated tests, and removed the placeholder Google and Facebook buttons that Chrome treated as suspicious.
- **15 December 2026:** Render suspended the account, so the backend moved to Railway and the frontend to Netlify. Added UptimeRobot monitoring and updated the GitHub monitoring workflow.
- **16 and 17 December 2026:** linked the units setting to the add recipe form, added more frontend tests, a secret scan, a package vulnerability check, Cypress acceptance tests, and automatic deployment to Netlify and Railway.
- **18 December 2026:** added Prettier and a formatting check in CI, real Google sign in, a fix for long names in the header, and more frontend tests. Removed test data from the shared database.

---

## Next steps

- Facebook sign in.
- Store Google's account ID instead of matching users by email.
- Branch protection on `main`, so changes need a pull request and passing checks.
- Separate production and test databases.
- Dependabot for automatic package updates.
- A staging site to test changes before release.
- Better styling and accessibility, and unit conversion on recipe pages.
- Recipe search and ratings.
- Write `CONTRIBUTING.md`.

---

## Licence

This project is licensed under the **Apache License 2.0**. See [LICENSE](LICENSE) for details.
