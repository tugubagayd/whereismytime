# WhereIsMyTime – REST API Reference

Base URL: `http://localhost:8080/api` (the Vite dev server proxies `/api` to it).
Interactive documentation: **Swagger UI** at `http://localhost:8080/swagger-ui.html` (OpenAPI JSON at `/v3/api-docs`).
Log in with `POST /api/auth/login`, then paste the token into "Authorize".

* All bodies are JSON. Instants are ISO-8601 UTC (`2026-03-10T09:00:00Z`), dates are `YYYY-MM-DD`.
* Every endpoint except **register** and **login** needs `Authorization: Bearer <token>`.
* Resources belonging to another user answer **404**, exactly like resources that do not exist.

### Error format

```json
{
  "timestamp": "2026-03-10T09:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/api/activities",
  "fieldErrors": { "name": "must not be blank" }
}
```

| Status | Meaning |
|---|---|
| 400 | Validation error, invalid interval, unknown timezone, archived category |
| 401 | Missing / invalid / expired / revoked token, wrong credentials |
| 404 | Resource not found (or owned by someone else) |
| 409 | Duplicate email or category name, overlapping activity, timer already running / not running, category in use |

---

## Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/register` | `{ email, password (8–100), displayName, timezone? }` | `201` `AuthResponse` |
| POST | `/auth/login` | `{ email, password }` | `200` `AuthResponse` |
| POST | `/auth/logout` | – | `204` – revokes **all** tokens of the user |

`AuthResponse`: `{ token, expiresAt, user: UserResponse }`

## Profile

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/users/me` | – | `UserResponse` |
| PUT | `/users/me` | `{ displayName, timezone, dailyGoalMinutes (0–1440) }` | `UserResponse` |
| PUT | `/users/me/password` | `{ currentPassword, newPassword }` | `AuthResponse` (old tokens revoked) |

`UserResponse`: `{ id, email, displayName, timezone, dailyGoalMinutes, createdAt }`

## Categories

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/categories` | – | `CategoryResponse[]` (active first, then by name) |
| POST | `/categories` | `{ name, color "#rrggbb", productivity, archived? }` | `201` `CategoryResponse` |
| PUT | `/categories/{id}` | same as POST | `CategoryResponse` |
| DELETE | `/categories/{id}` | – | `204`; `409` if activities use it (archive instead) |

`productivity` ∈ `PRODUCTIVE`, `NEUTRAL`, `DISTRACTING` (user-defined).

## Activities (actual time)

| Method | Path | Notes |
|---|---|---|
| GET | `/activities?from&to&categoryId&q&page=0&size=20` | Paginated, newest first. `from`/`to` filter on the activity's local date. `size` ≤ 100 |
| GET | `/activities/{id}` | |
| POST | `/activities` | `{ name, categoryId, description?, startTime, endTime, plannedTaskId? }` → `201` |
| PUT | `/activities/{id}` | Same body. For the running timer `endTime` must be `null` |
| DELETE | `/activities/{id}` | `204` |
| GET | `/activities/timer` | Running timer, or `204` when none |
| POST | `/activities/timer/start` | `{ name, categoryId, description?, plannedTaskId? }` → `201`; `409` if one is running |
| POST | `/activities/timer/stop` | Stops the running timer; `409` if none |

Validation rules: `endTime > startTime`; at most 24 h for manual entries; must not end in the future
(1-minute tolerance); must not overlap another activity of the same user (touching is allowed);
category must be owned by the user and not archived.

`ActivityResponse`:
```json
{ "id": 1, "name": "Deep work", "description": null,
  "category": { "id": 3, "name": "Work", "color": "#2a78d6", "productivity": "PRODUCTIVE", "archived": false },
  "startTime": "2026-03-10T09:00:00Z", "endTime": "2026-03-10T10:30:00Z",
  "durationSeconds": 5400, "activityDate": "2026-03-10", "running": false }
```

## Dashboard

`GET /dashboard?date=YYYY-MM-DD` (defaults to today in the user's timezone)

```json
{
  "date": "2026-03-12", "timezone": "Europe/Istanbul",
  "totalTrackedSeconds": 3600, "productiveSeconds": 1800,
  "dailyGoalMinutes": 120, "goalCompletionPercent": 25.0, "activityCount": 2,
  "topCategory": { "categoryId": 1, "name": "Study", "color": "#eb6834", "productivity": "PRODUCTIVE", "seconds": 1800, "percent": 50.0 },
  "categoryBreakdown": [ ... ],
  "last7Days": [ { "date": "2026-03-06", "seconds": 0, "productiveSeconds": 0 }, ... ],
  "week": { "weekStart": "2026-03-09", "weekEnd": "2026-03-15", "totalSeconds": 7200,
            "previousWeekTotalSeconds": 16200, "previousWeekToDateSeconds": 7200,
            "dailyAverageSeconds": 1800, "activeDays": 2, "daysElapsed": 4 },
  "runningTimer": null,
  "plan": { "plannedSeconds": 24300, "dueSeconds": 21600, "tasksTotal": 4, "tasksCompleted": 2, "categories": [ CategoryComparison, ... ] }
}
```

* A running timer is included live (now − start) and never double-counted.
* `last7Days` always contains 7 entries; days without records are `0`.
* `dailyAverageSeconds` divides by **elapsed calendar days**, not by active days.
* `previousWeekToDateSeconds` covers the same elapsed days of the previous week for a fair comparison.

---

## Daily planner (Phase 2)

| Method | Path | Notes |
|---|---|---|
| GET | `/plans/{date}` | `{ date, notes, tasks: TaskResponse[], plannedMinutes, taskCount, completedCount }`. Days without a plan return an empty plan |
| PUT | `/plans/{date}/notes` | `{ notes }` (≤ 2000 chars) |
| POST | `/plans/{date}/tasks` | `{ title, categoryId, description?, plannedStart "HH:mm", plannedEnd "HH:mm", priority LOW\|MEDIUM\|HIGH }` → `201` |
| PUT | `/tasks/{id}` | same body |
| DELETE | `/tasks/{id}` | `204` |
| PUT | `/tasks/{id}/status` | `{ status: PLANNED\|COMPLETED\|SKIPPED }` – complete, skip or re-open |
| POST | `/tasks/{id}/reschedule` | `{ date, plannedStart?, plannedEnd? }` – moving to a **later** day increments `postponedCount` |

Rules: `plannedEnd > plannedStart` (tasks cannot cross midnight), whole minutes only, no overlapping tasks on
the same day (`409`), completed tasks cannot be rescheduled, tasks cannot be moved into the past.

`TaskResponse`: `{ id, date, title, description, category, plannedStart, plannedEnd, plannedMinutes, priority,
status, postponedCount, completedAt, linkedActualSeconds }` – `linkedActualSeconds` is the tracked time of
activities linked via `plannedTaskId`.

## Plan vs reality

`GET /analysis/plan-vs-actual?from&to` (defaults to today; at most 92 days)

| Field | Meaning |
|---|---|
| `summary.plannedSeconds` | all planned time in the range |
| `summary.dueSeconds` | planned time that should already have happened (future tasks and the not-yet-reached part of today's tasks are excluded) |
| `summary.actualSeconds` | all tracked time (planned or not) |
| `summary.planCoverPercent` | Σ min(due, actual) per category ÷ due |
| `summary.taskCompletionPercent` | completed ÷ (completed + missed + skipped); pending tasks are not judged |
| `categories[]` | `{ plannedSeconds, dueSeconds, actualSeconds, differenceSeconds, completionPercent, status }`, status ∈ `ON_TRACK, OVER_PLAN, UNDER_PLAN, NOT_STARTED, UNPLANNED, UPCOMING` |
| `days[]` | per day: planned, actual, tasks, `overplanned` (finished day with planned > tracked) |
| `tasks[]` | `{ task, outcome: COMPLETED\|PENDING\|MISSED\|SKIPPED, linkedCompletionPercent }` |
| `insights[]` | `{ type, tone: POSITIVE\|NEUTRAL\|ATTENTION, message, categoryId?, plannedSeconds?, actualSeconds? }` |

Example insights: *"You planned 3 hours of Study, but your actual Study time was 1 hour and 45 minutes."*,
*"Your Social Media time was 90 minutes higher than planned (2 hours and 30 minutes instead of 1 hour)."*

## Analytics

`GET /analytics/summary?from&to&categoryId` (defaults to the last 30 days; at most 366 days)
→ `{ totals, categories (most time-consuming), daily[] (every day, zeros included), weekdays[] (average per weekday),
productiveDays { dailyGoalMinutes, evaluatedDays, goalMetDays, top[] }, postponedTasks[] }`

`GET /analytics/trends?granularity=WEEK|MONTH&periods=2..24&categoryId`
→ `{ periods[] { start, end, trackedSeconds, productiveSeconds, plannedSeconds, plannedElapsedSeconds, tasksPlanned,
tasksCompleted, daysElapsed, averageDailySeconds, complete }, comparison { currentAverageDailySeconds,
previousAverageDailySeconds, changePercent, ... } }` – periods end with the current week/month; comparisons use
daily averages over elapsed days.

---

## Focus mode (Phase 3)

| Method | Path | Notes |
|---|---|---|
| GET | `/focus/current` | Running or paused session, `204` when none. A session past its planned end is completed automatically at that end |
| POST | `/focus/start` | `{ type: FOCUS\|SHORT_BREAK\|LONG_BREAK, minutes? (1–240, default from settings), title?, categoryId?, plannedTaskId? }` → `201`; `409` if one is active |
| POST | `/focus/{id}/pause` · `/resume` · `/stop` | Stop ends now: `COMPLETED` if the planned time was reached (5 s tolerance), otherwise `INTERRUPTED` |
| GET | `/focus/history?page&size` | Newest first |
| GET | `/focus/stats` | Today/yesterday focus, completed/interrupted today, 30-day average session, ISO week per day, weekly target (daily goal × 7), current & best streak, Pomodoro cycle position incl. `breakDue` (the break to take now: long after a completed set) |
| GET/PUT | `/focus/settings` | `{ focusMinutes 5–180, shortBreakMinutes 1–60, longBreakMinutes 1–90, cycles 1–12, dailyFocusGoalMinutes 0–1440 }` |

`FocusSessionResponse`: `{ id, type, title, category, plannedTaskId, plannedTaskTitle, plannedSeconds, startedAt, endedAt,
pausedAt, pausedSeconds, focusedSeconds, remainingSeconds, status, sessionDate }` — focused/remaining are live.
Focus sessions are separate from activities: they measure focus, the activity timer measures what you did.

The dashboard response also contains `focusSeconds` (focus time of the selected day).

## Smart recommendations

| Method | Path | Notes |
|---|---|---|
| GET | `/recommendations` | Recommendations generated from the last 28 days, summary, insights (top category, peak zone, friction task) and decision history |
| PUT | `/recommendations/feedback` | `{ key, status: ACCEPTED\|DISMISSED\|NEW }` – accept, dismiss, or `NEW` to undo; unknown keys → `404`. Returns the updated overview |

Each recommendation: `{ key, type, priority, tag, title, description, suggestion, expectedBenefit, benefitSecondsPerWeek,
evidence: [{label, value}], action: {label, path} }`. Nothing is generated with records on fewer than 5 days
(`enoughData: false`). Five rules: distracting time over plan, long sessions (unplanned or longer than planned),
time-of-day peak, postponed tasks, low plan completion.

## What-if simulator

| Method | Path | Notes |
|---|---|---|
| GET | `/simulator/baseline?days=28` | Average seconds per day per category over the last `days` (7–90) **complete** days; empty days count as zero |
| POST | `/simulator/simulate` | `{ baselineDays, allocations: [{ categoryId, proposedMinutesPerDay }] }` → rows (current, proposed, daily/weekly/30-day/12-week delta), totals (productive/distracting/neutral, freed, added), warnings, advice. Unlisted categories keep their average; > 24 h/day → `400` |
| GET/POST | `/simulator/scenarios` | Saved scenarios `{ name, baselineDays, allocations }`; duplicate name → `409` |
| PUT/DELETE | `/simulator/scenarios/{id}` | Other users' scenarios → `404` |

## Notifications

| Method | Path | Notes |
|---|---|---|
| GET | `/notifications` | `{ unreadCount, items: [{ id, type, title, message, link, read, createdAt }] }` — latest 20. New notifications are generated on this call from three sources: completed focus sessions (today/yesterday), planned tasks left open yesterday, new high-priority recommendations. Each source item is stored once. |
| PUT | `/notifications/{id}/read` | `204`; other users' ids → `404` |
| PUT | `/notifications/read-all` | `204` |

## Search

`GET /search?q=` (2–100 characters, case-insensitive) → `{ query, activities[], tasks[], categories[] }`, up to five of
each, newest first. Only the caller's own data is searched; `%` and `_` are matched literally.
