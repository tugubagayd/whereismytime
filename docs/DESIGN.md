# WhereIsMyTime – Design Document

This document captures the requirements analysis, architecture, database schema, API surface,
implementation plan and the engineering decisions taken where the specification was ambiguous.

---

## 1. Requirements analysis (condensed)

| Area | Core need | Key risk |
|------|-----------|----------|
| Auth | Register / login / JWT / profile / logout | Data isolation between users |
| Activities | Manual entries + start/stop timer, CRUD, history | Invalid intervals, overlapping timers, accurate durations |
| Planning | Daily plan with prioritised tasks, complete / reschedule | Keeping *planned* and *actual* data distinct |
| Plan vs Reality | Compare planned vs recorded time, insights | Treating every deviation as "bad" |
| Analytics | Postponed tasks, top categories, productive days, trends | Consistent week boundaries, empty days, timezones |
| Recommendations | Data-backed suggestions | Unsupported conclusions → every rule needs a minimum sample size |
| Focus mode | Pomodoro / custom focus timer, history, stats | Pause/resume accounting |
| What-if | Re-allocate daily hours, show weekly redistribution | Must be framed as a simulation, not a prediction |
| Dashboard | KPIs + 4 chart types, filters | Duplicate/misleading statistics |

## 2. Folder structure

```
WhereIsMineTime/
├── docker-compose.yml          # PostgreSQL for local development
├── .env.example                # environment configuration example
├── README.md
├── docs/
│   ├── DESIGN.md               # this file
│   └── API.md                  # REST API reference
├── backend/                    # Spring Boot (Maven)
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/whereismytime/
│       │   ├── WhereIsMyTimeApplication.java
│       │   ├── config/         # CORS, clock, JPA auditing, properties
│       │   ├── security/       # JWT service, filter, SecurityConfig, CurrentUser
│       │   ├── controller/     # REST controllers (thin)
│       │   ├── service/        # business logic
│       │   ├── repository/     # Spring Data JPA repositories
│       │   ├── entity/         # JPA entities + enums
│       │   ├── dto/            # request / response records
│       │   ├── mapper/         # entity <-> DTO mappers
│       │   ├── exception/      # domain exceptions + global handler
│       │   └── util/           # time-boundary helpers
│       ├── main/resources/
│       │   ├── application.yml
│       │   └── db/migration/   # Flyway migrations (V1__..., V2__...)
│       └── test/               # unit, repository and integration tests
└── frontend/                   # React + TypeScript + Vite + Tailwind
    ├── package.json
    └── src/
        ├── api/                # typed API client per resource
        ├── components/         # reusable UI (ui/), layout/, charts/
        ├── context/            # AuthContext, ThemeContext
        ├── hooks/
        ├── pages/              # one folder/file per navigation entry
        ├── types/              # shared TS types mirroring DTOs
        └── utils/              # formatting (durations, dates)
```

The backend is organised **by layer** (controller / service / repository / entity / dto / mapper /
security / exception), matching the architecture requested in the specification.

## 3. Database schema

All timestamps that represent a *moment* are stored as `TIMESTAMP WITH TIME ZONE` (UTC) and mapped to
`java.time.Instant`. Calendar concepts (a plan's day, an activity's day) are stored as `DATE`
computed in the **user's timezone**.

```
users ─┬─< categories
       ├─< activities >── categories
       │        └──(optional)── planned_tasks
       ├─< daily_plans ─< planned_tasks >── categories
       ├─< focus_sessions >──(optional)── categories
       └─< notifications
```

### users
| column | type | notes |
|---|---|---|
| id | BIGINT identity PK | |
| email | VARCHAR(255) UNIQUE NOT NULL | stored lower-case |
| password_hash | VARCHAR(100) NOT NULL | BCrypt |
| display_name | VARCHAR(100) NOT NULL | |
| timezone | VARCHAR(64) NOT NULL | IANA id, e.g. `Europe/Istanbul` |
| daily_goal_minutes | INT NOT NULL | target *productive* minutes per day (CHECK 0–1440) |
| token_version | INT NOT NULL | incremented on logout / password change → revokes JWTs |
| created_at, updated_at | TIMESTAMPTZ | |

### categories
| column | type | notes |
|---|---|---|
| id | PK | |
| user_id | FK → users ON DELETE CASCADE | categories are per user |
| name | VARCHAR(50) | UNIQUE (user_id, name) |
| color | VARCHAR(7) | hex |
| productivity | VARCHAR(20) | `PRODUCTIVE`, `NEUTRAL`, `DISTRACTING` – **user-defined** |
| archived | BOOLEAN | archived categories stay referenced by history |

Default categories are created at registration, and the user can re-classify them.

### activities (actual time)
| column | type | notes |
|---|---|---|
| id | PK | |
| user_id | FK → users | |
| category_id | FK → categories | |
| planned_task_id | FK → planned_tasks NULL (Phase 2) | links the actual record to a plan item |
| name | VARCHAR(120) | |
| description | VARCHAR(1000) | |
| start_time | TIMESTAMPTZ NOT NULL | |
| end_time | TIMESTAMPTZ NULL | NULL ⇢ timer is running |
| duration_seconds | BIGINT NULL | computed server-side from start/end |
| activity_date | DATE NOT NULL | local date of `start_time` in user timezone |
| CHECK | `end_time IS NULL OR end_time > start_time` | |
| UNIQUE partial index | `(user_id) WHERE end_time IS NULL` (PostgreSQL) | at most one running timer |

### daily_plans / planned_tasks (planned time, Phase 2)
`daily_plans(id, user_id, plan_date, notes, UNIQUE(user_id, plan_date))`

`planned_tasks(id, daily_plan_id, category_id, title, planned_start TIME, planned_end TIME,
planned_minutes, priority LOW|MEDIUM|HIGH, status PLANNED|COMPLETED|SKIPPED, postponed_count,
completed_at)` – CHECK `planned_end > planned_start`.

### focus_sessions (Phase 3)
`focus_sessions(id, user_id, category_id NULL, session_type FOCUS|SHORT_BREAK|LONG_BREAK,
planned_minutes, started_at, ended_at, paused_at NULL, paused_seconds, actual_seconds,
status RUNNING|PAUSED|COMPLETED|CANCELLED)`

### notifications (Phase 3)
`notifications(id, user_id, type, title, message, is_read, created_at)` – used to surface
recommendations and reminders.

## 4. API overview

Base path `/api`. All endpoints except `/api/auth/register` and `/api/auth/login` require
`Authorization: Bearer <jwt>`. Full reference: [`docs/API.md`](API.md).

| Module | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` |
| Profile | `GET/PUT /users/me`, `PUT /users/me/password` |
| Categories | `GET/POST /categories`, `PUT/DELETE /categories/{id}` |
| Activities | `GET /activities?from&to&categoryId&page&size`, `POST /activities`, `GET/PUT/DELETE /activities/{id}` |
| Timer | `GET /activities/timer`, `POST /activities/timer/start`, `POST /activities/timer/stop` |
| Dashboard | `GET /dashboard?date=` |
| Planner (P2) | `GET /plans/{date}`, `POST /plans/{date}/tasks`, `PUT /plans/{date}/notes`, `PUT/DELETE /tasks/{id}`, `PUT /tasks/{id}/status`, `POST /tasks/{id}/reschedule` |
| Plan vs Reality (P2) | `GET /analysis/plan-vs-actual?from&to` |
| Analytics (P2) | `GET /analytics/summary?from&to&categoryId`, `GET /analytics/trends?granularity=WEEK|MONTH` |
| Recommendations (P3) | `GET /recommendations`, `PUT /recommendations/feedback` |
| Focus (P3) | `GET /focus/current`, `POST /focus/start`, `POST /focus/{id}/pause|resume|stop`, `GET /focus/history`, `GET /focus/stats`, `GET/PUT /focus/settings` |
| What-if (P3) | `GET /simulator/baseline?days=`, `POST /simulator/simulate`, `GET/POST /simulator/scenarios`, `PUT/DELETE /simulator/scenarios/{id}` |
| Notifications (P4) | `GET /notifications`, `PUT /notifications/{id}/read`, `PUT /notifications/read-all` |
| Search (P4) | `GET /search?q=` |
| Docs (P4) | Swagger UI `/swagger-ui.html`, OpenAPI `/v3/api-docs` |

Response conventions:
* Success → the DTO itself (`200`/`201`), `204` for deletes.
* Paginated → `{ content, page, size, totalElements, totalPages }`.
* Errors → `{ timestamp, status, error, message, path, fieldErrors? }` with `400` validation,
  `401` unauthenticated, `404` not found (also for *other users'* resources – we never reveal
  that they exist), `409` conflict (overlap, running timer, duplicate email).

## 5. Implementation plan

| Phase | Scope | Exit criteria |
|---|---|---|
| 1 | Project structure, Postgres + Flyway, auth (JWT, BCrypt, logout via token version), profile, categories, activity CRUD + timer, basic dashboard, light/dark UI shell | `mvn verify` + `npm run build` + tests green |
| 2 | Daily planner, plan-vs-reality, analytics, weekly/monthly reports, date & category filters | same |
| 3 | Behavioural analysis, recommendations, focus mode, what-if simulator | same |
| 4 | UI polish, error handling review, more tests, API docs, sample data, final integration | same + README complete |

## 6. Engineering decisions (ambiguities resolved)

1. **Timezone.** Each user has an IANA timezone (defaults to the browser's on registration).
   Instants are stored in UTC; day/week/month boundaries are computed in the user's timezone.
   When the user changes timezone, the stored calendar date of every activity is re-derived.
2. **Week boundary.** ISO weeks: Monday 00:00 → next Monday 00:00 in the user's timezone.
3. **Activities crossing midnight** are attributed to the day on which they *started*
   (`activity_date`). Manual entries are limited to 24 h.
4. **Overlaps.** A user cannot have two activities whose intervals overlap (manual or timer).
   This prevents double-counted time ("duplicate or misleading statistics"). Touching intervals
   (one ends exactly when the next starts) are allowed.
5. **One running timer.** Enforced in the service layer *and* by a partial unique index in PostgreSQL.
   A running timer's elapsed time is counted live in the dashboard ("now − start").
6. **Future time.** Activities may not end in the future (1-minute tolerance for clock skew).
7. **Productivity** is never inferred: categories carry a user-defined classification
   (`PRODUCTIVE` / `NEUTRAL` / `DISTRACTING`). Insights only call something "productive" based on it.
8. **Daily goal** = minutes of *productive* time per day (user setting). "Goal completion" is
   productive minutes ÷ goal.
9. **Logout.** JWTs are stateless; logout increments `token_version`, which invalidates every
   previously issued token for that user.
10. **Foreign resources return 404**, not 403, so resource ids of other users cannot be probed.
11. **Archived categories** remain visible in history/analytics but cannot be chosen for new entries.
12. **Recommendations** require a minimum sample (e.g. ≥ 3 data points / ≥ 3 distinct days) before a
    rule fires, and each recommendation carries the evidence numbers it was derived from.
13. **Tests** run against H2 in PostgreSQL mode so they need no external services; the
    PostgreSQL-only partial index lives in a vendor-specific migration folder.
14. **Plan vs reality judges only *due* planned time.** Future tasks and the part of today's tasks that has
    not started yet are excluded, so planning an evening task never shows as "under plan" in the morning.
15. **Deviation threshold.** Differences below max(15 min, 10 % of the plan) count as on track.
16. **Tone of an insight** follows the user's category classification: more time than planned is positive for
    productive categories, attention-worthy for distracting ones, neutral otherwise (and the reverse when under).
17. **Overplanned day** = a finished day on which planned time exceeded all tracked time that day.
18. **Postponement** = rescheduling a task to a later day (`postponed_count + 1`); moving it earlier is not.
19. **Planned tasks cannot overlap or cross midnight**, so planned totals are never double-counted.
20. **Trends compare daily averages over elapsed days**, so the week/month in progress is not compared with a
    complete one by totals.
21. **Linking actual to planned** is optional (`activities.planned_task_id`); category-level comparison works
    without links, task-level completion uses them. Starting a timer from the planner creates the link.
22. **Focus timer is server-authoritative.** Focused time = (end − start) − paused time, derived from timestamps, so a
    closed tab cannot corrupt it; a session left running is completed at exactly its planned end. One active
    session per user (service check + PostgreSQL partial unique index).
23. **Focus sessions are not activities.** The activity timer records *what* you did; Focus Mode measures *how long
    you focused*. Keeping them separate avoids counting the same time twice.
24. **Pomodoro sets** are counted per day: after `cycles` completed focus sessions the break is a long break.
25. **Recommendations are five rules on the last 28 days**, computed on every request (always current). Only the
    user's decision (accepted/dismissed) is stored. Each rule has a minimum sample and carries its evidence; nothing
    is generated with records on fewer than 5 days. Long blocks that were planned that long (lectures, a work shift)
    are not flagged. "Expected benefit" is plain arithmetic.
26. **Simulator baseline** = average over the last N complete days (today excluded, empty days count as zero).
    Results are arithmetic redistribution with explicit warnings (sparse data, > 16 h/day, adding more than is
    freed); the UI states that it is a simulation, not a prediction.
27. **Notifications without a scheduler.** They are created when the bell is opened, from data that already exists
    (finished focus sessions, open tasks, recommendations); a per-user `dedupe_key` stores each one only once.
28. **Search** is a simple case-insensitive name match over the user's own activities, tasks and categories.
29. **Demo data** is created through the public API (so it passes normal validation); only back-dated focus sessions
    are inserted with SQL. Resetting deletes exactly one account, selected by the demo e-mail address.
