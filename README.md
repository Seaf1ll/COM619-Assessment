# Global Cuisine

**Global Cuisine** is a recipe sharing web application where people can discover dishes from around the world, share their own recipes, and save the ones they love. It was built by a team of four for the **COM619 DevOps** module at Solent University, with a focus on agile teamwork, a Git workflow, continuous integration and delivery, and monitoring.

|                         |                                                                 |
| ----------------------- | --------------------------------------------------------------- |
| **Live app (frontend)** | https://global-cuisine-hub.netlify.app                          |
| **Live API**            | https://global-cuisine-api-production.up.railway.app/api/health |
| **Project board**       | Add link here                                                   |
| **Licence**             | Apache License 2.0                                              |

The frontend is hosted on Netlify, the API on Railway and the database on Neon, so one provider having a problem does not take down the whole project.

---

## Team

| Name              | Main responsibility                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| Badreddine (Badr) | Backend, database and CI, connecting the backend to the frontend                                                      |
| Jake              | Early frontend                                                                                                        |
| Michael           | Add here                                                                                                              |
| Kenny (Bello)     | Login and profile, categories, photo uploads, recipe editing, popular recipes, card design, deployment and monitoring |

---

## Features

### Guests

| Feature                                 | Status |
| --------------------------------------- | ------ |
| Browse recipes with a thumbnail         | Done   |
| Filter by cuisine and browse categories | Done   |
| Create a new account                    | Done   |

### Signed in users

| Feature                                                                       | Status |
| ----------------------------------------------------------------------------- | ------ |
| Log in and log out                                                            | Done   |
| Upload a profile picture                                                      | Done   |
| Update profile                                                                | Done   |
| Global preferences (dark mode, units)                                         | Done   |
| Create recipes (every field is required, ingredient amount and unit optional) | Done   |
| Edit and delete own recipes                                                   | Done   |
| Private or public recipes                                                     | Done   |
| Like and favourite recipes                                                    | Done   |
| Comment on recipes                                                            | Done   |
| Popular recipes on the home page                                              | Done   |

### DevOps

| Practice                                                          | Status                                                                 |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Shared GitHub repository                                          | Done                                                                   |
| Apache 2.0 licence                                                | Done                                                                   |
| Kanban board and three sprints                                    | Done, see the project board                                            |
| Branches and pull requests                                        | Done, work is merged through pull requests                             |
| CI pipeline with GitHub Actions (build and tests)                 | Done                                                                   |
| Linting and coverage report in CI                                 | In progress                                                            |
| Unit and integration tests                                        | Done                                                                   |
| Acceptance tests                                                  | In progress                                                            |
| Backend deployment (Railway)                                      | Done                                                                   |
| Frontend deployment (Netlify)                                     | Done                                                                   |
| Automatic deployment on every push                                | In progress, deploys are manual for now, GitHub Pages workflow planned |
| Monitoring (GitHub Action, UptimeRobot, Railway logs and metrics) | Done                                                                   |
| Contribution guide (CONTRIBUTING.md)                              | Not started                                                            |

---

## Tech stack

| Layer             | Technology                                  |
| ----------------- | ------------------------------------------- |
| Frontend          | HTML, CSS, TypeScript                       |
| Backend           | Node.js, Express, TypeScript                |
| Database          | PostgreSQL hosted on Neon                   |
| Database toolkit  | Prisma ORM 7                                |
| Login             | bcrypt password hashing and JSON Web Tokens |
| Tests             | Vitest and supertest                        |
| CI and monitoring | GitHub Actions and UptimeRobot              |
| Hosting           | Railway (API), Netlify (frontend)           |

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
├── server/                          backend and database (see server/README.md)
├── deploy-site.sh                   collects the public frontend files for Netlify
├── .github/workflows/               CI and monitoring
├── LICENSE                          Apache License 2.0
└── README.md                        this file
```

The frontend and backend are **separate projects** with their own `package.json`. Install backend packages only inside `server/`.

---

## Getting started

### Requirements

- [Node.js](https://nodejs.org/) 22 or 24 (LTS)
- Git
- A PostgreSQL database. The team uses Neon, so ask Badr for access, or use your own local database.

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

> **Warning:** `npm run db:seed` deletes all users before it adds demo data. It is used by CI on a throwaway database. Never run it against the shared Neon database.

### 3. Run the frontend

Open a second terminal in the top folder of the repo:

```bash
npm install
npm run build               # compiles src/ into dist/ (use "npm run watch" while editing)
```

The pages load their scripts as modules, which browsers block when an HTML file is opened directly from disk. Serve the folder instead, using the **Live Server** extension in VS Code or:

```bash
npx serve .
```

When the page runs on localhost it talks to the local backend. On any other address it talks to the live API.

### 4. Run the tests

```bash
cd server && npm test       # backend tests
cd .. && npm test           # frontend tests
```

---

## Deployment and monitoring

- **Backend:** a Railway service built from the `server` folder (build runs `prisma generate` and `tsc`, start runs `npm start`). It is deployed with the Railway command line tool (`railway up` from inside `server/`). Its settings are environment variables: `DATABASE_URL`, `JWT_SECRET`, `PORT` and `FRONTEND_ORIGIN` (the address of the frontend, which the API allows through CORS).
- **Frontend:** a static site on Netlify. Run `sh deploy-site.sh` in the repo root. It builds the project and copies only the public files into `site-deploy/`, which is then uploaded to Netlify. Nothing from `server/` is ever published.
- **Hosting history:** the first deployment used Render. Render suspended the account automatically on 15 December, so the backend moved to Railway and the frontend to Netlify. The database on Neon was not affected.
- **Security basics:** passwords are hashed, logins use signed tokens, every write route checks who owns the data, uploads are limited to 1 MB images, and the API has a rate limit (stricter on login and sign up).
- **Monitoring:**
  - A GitHub Action (`monitor.yml`) checks the API health page, the popular recipes endpoint and the frontend every 10 minutes, and fails if any is down. It prints the status code and response time into the run log.
  - UptimeRobot checks the API health page and the frontend every 5 minutes and records uptime and response times.
  - Railway's own Logs and Metrics tabs show server output and usage.

---

## How we work

- **Sprints:** the work is organised into three sprints, each ending with a working increment of the app.
- **Board:** tasks live on the project board, moving from Backlog to Done.
- **Branches:** work is done on its own branch and merged into `main` through a pull request.
- **Checks:** GitHub Actions builds the project and runs the tests on every push and pull request.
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

---

## Next steps

- Add linting and a coverage report to the CI pipeline.
- Add acceptance tests for the main user flows.
- Automatic frontend deployment with a GitHub Pages workflow.
- Write `CONTRIBUTING.md`.
- Split the repository into `client/` and `server/` folders.

---

## Licence

This project is licensed under the **Apache License 2.0**. See [LICENSE](LICENSE) for details.
