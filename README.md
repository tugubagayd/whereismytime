# WhereIsMyTime

Personal time management & behavioural analytics: record what you **actually** do, compare it with what you
**planned**, and get insights that are based only on your own data.

| | |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Recharts, React Router · Stitch design system (Inter, Material Symbols, light & dark mode) |
| Backend | Java 21, Spring Boot 3.5, Spring Security (JWT), Spring Data JPA, Flyway, springdoc (Swagger UI) |
| Database | PostgreSQL 17 (H2 in PostgreSQL mode for the automated tests) |

More detail: [`docs/DESIGN.md`](docs/DESIGN.md) (schema & decisions) · [`docs/API.md`](docs/API.md) (REST API) ·
Swagger UI at http://localhost:8080/swagger-ui.html while the backend runs.

## Features

| Page | What it does |
|---|---|
| **Dashboard** | Today's tracked time, focus time, daily-goal progress, most used category, weekly activity chart, category donut, planned-vs-actual bars, 8-week productivity trend, today's planned blocks and insights. |
| **My Activities** | Start/stop timer (one at a time), manual entries, edit/delete, history with search, category and date filters. Overlapping or invalid intervals are rejected. |
| **Daily Planner** | Time-blocked tasks with category and priority; complete, skip, move to another day (postponements are counted), notes, carry-over of unfinished tasks, start a timer for a task. |
| **Plan vs Reality** | Planned vs actual time per category and per task, completion %, missed/skipped and underperformed tasks, overplanned days, plain-language insights. |
| **Behavioral Analytics** | Totals, average per day (empty days count), most time-consuming categories, weekday pattern, most productive days, most postponed tasks; date-range and category filters. |
| **Reports** | Weekly and monthly trends compared by daily average (fair for a period in progress). |
| **Smart Recommendations** | Five rules over the last 28 days (see below); accept or dismiss, undo; plan adherence, peak efficiency zone, friction task. |
| **Focus Mode** | Pomodoro / 45 / 60 / custom sessions, short & long breaks, pause/resume/stop, set progress, daily focus goal, weekly trend, streaks, history, interval settings. |
| **What If Simulator** | Re-allocate your recorded daily averages with sliders; weekly/monthly/12-week redistribution, warnings, saved scenarios, CSV export. A simulation, not a prediction. |
| **Header** | Global search (activities, tasks, categories) and notification bell (finished focus sessions, tasks left open yesterday, new high-priority recommendations). |
| **Settings** | Profile, timezone, daily goal, password, categories (productive / neutral / distracting — always chosen by the user), theme. |

**The five recommendation rules** (each needs a minimum amount of data and shows its evidence):
1. a distracting category regularly exceeds its planned time;
2. productive sessions of 2 h+ that were unplanned or ran past their plan → split them;
3. a productive category whose sessions are clearly longer at one time of day;
4. a task that keeps being postponed;
5. low completion of planned tasks → plan less per day.

## Running locally

Prerequisites: Java 21+, Maven 3.9+, Node.js 20+, Python 3 (demo data only) and PostgreSQL — easiest via Docker.

```bash
cp .env.example .env
```

Start PostgreSQL:

```bash
docker compose up -d
```

Start the backend (port 8080; Flyway creates and updates the schema automatically):

```bash
cd backend && mvn spring-boot:run
```

Start the frontend (port 5173; `/api` is proxied to the backend):

```bash
cd frontend && npm install && npm run dev
```

Open http://localhost:5173 and create an account — or load the demo data below.

### Demo data for presentations

Creates **Deniz Kaya**, a fictional computer-engineering student, with four weeks of lectures, study, a group
project, gym, a part-time job and social media — plus plans, postponed thesis work, two weeks of focus sessions and
two saved scenarios. The data is chosen so that every page has something to show (e.g. social media always runs
over plan, coding sessions are longer in the evening).

```bash
python3 scripts/seed_demo_data.py --reset
```

Log in with `demo@example.com` / `demo12345`. `--reset` deletes **only** the demo account (matched by its e-mail)
and recreates it; no other account is touched. Run it on the day of the presentation so "today" has data.
Focus history is written with `psql` (or `docker exec whereismytime-db psql` when `psql` is not installed).

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/whereismytime` | JDBC URL |
| `DB_USERNAME` / `DB_PASSWORD` | `wimt` / `wimt` | Database credentials |
| `JWT_SECRET` | development key | Base64 key ≥ 256 bit — set your own: `openssl rand -base64 48` |
| `JWT_EXPIRATION_MINUTES` | `1440` | Token lifetime |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Allowed browser origins |
| `SERVER_PORT` | `8080` | Backend port |

## Tests

```bash
cd backend && mvn test
```

```bash
cd frontend && npm test
```

```bash
cd frontend && npm run lint
```

* **Backend — 74 tests:** service unit tests (interval validation, timer, timezone-aware dates, dashboard weeks,
  plan-vs-reality rules, focus timer maths, recommendation rules), repository tests, and REST integration tests
  (authentication & token revocation, data isolation between users, activities, planner, analytics, focus mode,
  recommendations, simulator, notifications, search, API documentation).
* **Frontend — 29 tests:** formatting, login, activity and task forms, focus timer maths, recommendations page,
  simulator page, notification bell, search box, confirmation dialog.

## Project structure

```
backend/   Spring Boot API — controller / service / repository / entity / dto / mapper / security / exception
           src/main/resources/db/migration: Flyway migrations V1–V7
frontend/  React app — api / components / context / hooks / pages / types / utils
docs/      DESIGN.md, API.md
scripts/   seed_demo_data.py (presentation demo account)
docker-compose.yml, .env.example
```
