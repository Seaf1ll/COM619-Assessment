# COM619-Assessment
Repository for group work.
Contributors:
Michael
badreddine
kenny

You should create a ".env" file if you do not have one inside the server. the ".env" file should have this: 

DATABASE_URL="postgresql://neondb_owner:npg_i8EekJbdO1hp@ep-icy-mountain-zajm7588.c-2.eu-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

JWT_SECRET=" run this command in ur terminal: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))" / then copy and past what you get" 

and create a gitignore for it if you do not have it. 
after that you install the prisma 

npm install
npx prisma generate

# Global Cuisine

**Global Cuisine** is a recipe-sharing web application where people can discover dishes from around the world, share their own recipes, and save the ones they love. It is being built by a team of four for the **COM619 DevOps** module at Solent University, with a focus on agile teamwork, Git workflow, continuous integration and delivery, and monitoring.

| | |
| --- | --- |
| **Live app** |  |
| **Project board** |  |
| **Licence** | Apache License 2.0 |

---

## Team

| Name | Main responsibility |
| --- | --- |
| Badreddine (Badr) | Backend and database |
| Jake | Frontend |
| Michael |  |
| Kenny |  |

---

## Features

Based on the assessment scenario. Status is updated at the end of each sprint.

### Guests
| Feature | Status |
| --- | --- |
| Browse recipes with a thumbnail | In progress: pages built, backend endpoint done, connection pending |
| Create a new account | Not started |

### Signed-in users
| Feature | Status |
| --- | --- |
| Log in and log out | Not started |
| Upload a profile picture | Not started |
| Update profile | Not started |
| Global preferences (dark mode, units) | Not started (database ready) |
| Create recipes with steps, ingredients and photos | Not started (database ready) |
| Edit and delete own recipes | Not started |
| Private or public recipes | Not started (database ready) |
| Like and favourite recipes | Not started (database ready) |
| Comment on recipes (create, edit, delete own) | Not started (database ready) |

### DevOps
| Practice | Status |
| --- | --- |
| Shared GitHub repository | Done |
| Apache 2.0 licence | Done |
| Kanban board and sprint plan | In progress |
| Contribution guide (CONTRIBUTING.md) | Not started |
| Branch protection and pull request reviews | Not started |
| CI pipeline with GitHub Actions (lint, type-check, test, build) | Not started |
| Automated tests (unit, integration, acceptance) | Not started |
| Automatic deployment | Not started |
| Logging, metrics and monitoring | Not started |

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, TypeScript |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL hosted on Neon |
| Database toolkit | Prisma ORM 7 |
| Version control | Git and GitHub |

---

## Repository structure

```
COM619-Assessment/
├── index.html, recipes.html,       frontend pages
│   categories.html
├── styles.css                       frontend styles
├── assets/                          images used by the frontend
├── src/                             frontend TypeScript
│   ├── main.ts                      builds the page content
│   └── recipes.ts                   Recipe type and data loading
├── dist/                            compiled frontend JavaScript
├── package.json, tsconfig.json      frontend settings
├── server/                          backend and database (see server/README.md)
├── LICENSE                          Apache License 2.0
└── README.md                        this file
```

The frontend and backend are **separate projects** with their own `package.json`. Install backend packages only inside `server/`.

---

## Getting started

### Requirements
- [Node.js](https://nodejs.org/) 22 or 24 (LTS)
- Git
- Access to the team's Neon database (for the backend; ask Badr)

### 1. Clone the repository
```bash
git clone https://github.com/Seaf1ll/COM619-Assessment.git
cd COM619-Assessment
```

### 2. Run the backend
The full guide, including database setup, is in **[server/README.md](server/README.md)**. In short:
```bash
cd server
npm install
cp .env.example .env        # then paste your Neon connection string into .env
npx prisma migrate dev
npx prisma generate
npm run db:seed
npm run dev                 # runs on http://localhost:3000
```

### 3. Run the frontend
Open a second terminal in the top folder of the repo:
```bash
npm install
npm run build               # compiles src/ into dist/ (use "npm run watch" while editing)
```
The pages load their scripts as modules, which browsers block when an HTML file is opened directly from disk. Serve the folder instead, using either the **Live Server** extension in VS Code or:
```bash
npx serve .
```

---

## How we work

- **Sprints:** the work is organised into three sprints, each ending with a working increment of the app.
- **Scrum:** a short weekly stand-up in class to report progress, problems and blockers.
- **Board:** every task is a GitHub issue on the project board, moving from Backlog to Done.
- **Branches:** nobody commits directly to `main`. Each piece of work is done on its own branch and merged through a pull request.
- **Reviews:** every pull request is reviewed by at least one teammate before it is merged.
- **Database changes:** only Badr edits the database schema. Request changes through a GitHub issue. See [server/README.md](server/README.md#9-day-to-day-workflows).

The full contribution process will be documented in `CONTRIBUTING.md`.

---

## Progress log

### Sprint 1

**Thursday 2 October 2026**
- Created the shared GitHub repository.

**Thursday 9 October 2026**
- All four team members joined the repository and added themselves to the contributors list.
- Added the Apache 2.0 licence.
- Broke the assessment brief and scenario down into a full task list for the project board.
- Agreed the tech stack, including TypeScript for both frontend and backend.
- Planned the database design: users, recipes, ingredients, steps, photos, likes, favourites and comments.

**Friday 16 October 2026**
- Built the first three frontend pages: Home, Explore Recipes and Categories.
- Added the frontend TypeScript that renders recipe and cuisine cards, using placeholder data until the backend is ready.

**Saturday 17 October 2026**
- Created the backend as a separate project in `server/` using Express and TypeScript.
- Added `GET /api/health` and `GET /api/recipes` (with filtering by cuisine), returning data in the same shape the frontend expects.
- Enabled CORS so the frontend can call the backend.

**Thursday 22 October 2026**
- Created the PostgreSQL database on Neon.
- Defined all 8 tables with Prisma and created them through the first database migration.
- Added sample data: a demo user and 11 recipes with thumbnails.
- Connected `GET /api/recipes` to the real database, including like counts.
- Kept secrets out of Git and documented the backend and database setup in `server/README.md`.

---

## Next steps

- Connect the frontend's `getRecipes()` to `GET /api/recipes`.
- Build the login system (register, login, logout).
- Add the remaining recipe, like, favourite and comment endpoints.
- Write `CONTRIBUTING.md` and turn on branch protection.
- Set up the GitHub Actions CI pipeline and the first deployment.

---

## Licence

This project is licensed under the **Apache License 2.0**. See [LICENSE](LICENSE) for details.
