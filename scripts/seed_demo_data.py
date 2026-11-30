#!/usr/bin/env python3
"""
Demo data for presentations: four weeks in the life of "Deniz Kaya", a fictional 3rd-year computer
engineering student. Everything except focus-session history is created through the public REST API, so it
passes the same validation as real input.

The data contains clear, explainable patterns:
  * Group-project coding sessions run longer in the evening than in the morning  -> "peak time" recommendation
  * Social media regularly exceeds its planned 30 minutes                          -> "reduce social media" recommendation
  * Long, unplanned weekend library sessions (2.5 h)                              -> "split long sessions" recommendation
  * "Thesis literature review" keeps being postponed                               -> "postponed task" recommendation
  * Lectures and the part-time job are followed as planned                         -> realistic plan adherence

Usage:
  python3 scripts/seed_demo_data.py            # create the demo account (skips if it already exists)
  python3 scripts/seed_demo_data.py --reset    # delete ONLY the demo account, then create it again

Options:
  --api URL     REST API base URL (default http://localhost:8080/api)
  --psql CMD    command used for the focus-history SQL (default: `psql` if installed, otherwise
                `docker exec -i whereismytime-db psql -U wimt -d whereismytime`)

Demo login: demo@example.com / demo12345
"""
import argparse
import datetime as dt
import json
import random
import shlex
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from zoneinfo import ZoneInfo

DEMO_EMAIL = "demo@example.com"  # the reset only ever touches this account
DEMO_PASSWORD = "demo12345"
DEMO_NAME = "Deniz Kaya"
TZ = ZoneInfo("Europe/Istanbul")
DAYS = 28
random.seed(7)  # same data on every run

API = "http://localhost:8080/api"


# --------------------------------------------------------------------------------------------- helpers

def call(method, path, body=None, token=None, ok=(200, 201, 204)):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            raw = resp.read()
            return resp.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        detail = e.read().decode()[:200]
        if e.code not in ok:
            return e.code, detail
        return e.code, None


WARNINGS = []


def warn(message):
    WARNINGS.append(message)


def iso(local_dt):
    return local_dt.astimezone(dt.timezone.utc).isoformat().replace("+00:00", "Z")


def at(day, hhmm, plus_minutes=0):
    h, m = map(int, hhmm.split(":"))
    return dt.datetime.combine(day, dt.time(h, m), TZ) + dt.timedelta(minutes=plus_minutes)


def psql_command(arg):
    if arg:
        return shlex.split(arg)
    if shutil.which("psql"):
        return ["psql", "-h", "localhost", "-U", "wimt", "-d", "whereismytime"]
    return ["docker", "exec", "-i", "whereismytime-db", "psql", "-U", "wimt", "-d", "whereismytime"]


def run_sql(cmd, sql):
    result = subprocess.run(cmd + ["-v", "ON_ERROR_STOP=1", "-q"], input=sql, text=True, capture_output=True,
                            env={**__import__("os").environ, "PGPASSWORD": "wimt"})
    if result.returncode != 0:
        sys.exit("SQL failed: " + result.stderr.strip())


def sql_text(s):
    return "'" + s.replace("'", "''") + "'"


# --------------------------------------------------------------------------------------------- scenario

# Weekly timetable: (weekday set, title, category, plan start, plan minutes, actual (start offset, minutes range), priority)
# weekday: 0 = Monday
WEEKLY = [
    ({0, 1, 2, 3}, "Lectures", "Lectures", "09:00", 180, (0, (175, 180)), "HIGH"),
    ({0, 1, 2, 3}, "Study: Algorithms & Databases", "Study", "14:00", 120, (10, (70, 110)), "HIGH"),
    ({1, 3, 5}, "Gym", "Exercise", "17:30", 60, (5, (55, 65)), "MEDIUM"),
    ({0, 1, 2, 3}, "Group project (backend)", "Coding", "19:00", 120, (5, (130, 155)), "MEDIUM"),
    ({0, 1, 2, 3, 4, 5, 6}, "Social media", "Social Media", "21:50", 30, (0, (60, 95)), "LOW"),
    ({4}, "Part-time job (library)", "Work", "13:00", 240, (0, (240, 240)), "HIGH"),
    ({5, 6}, "Group project (frontend)", "Coding", "14:30", 60, (0, (45, 60)), "MEDIUM"),
]

# Unplanned but real: evening series at weekends, chores on Sunday.
UNPLANNED = [
    ({5, 6}, "Library study session", "Study", "10:00", (140, 160)),
    ({4, 5}, "Series night", "Entertainment", "20:00", (80, 105)),
    ({6}, "Laundry & groceries", "Chores", "17:00", (60, 90)),
]


def create_account():
    status, auth = call("POST", "/auth/register", {"email": DEMO_EMAIL, "password": DEMO_PASSWORD,
                                                   "displayName": DEMO_NAME, "timezone": "Europe/Istanbul"})
    if status == 409:
        return None
    if status != 201:
        sys.exit(f"Registration failed: {status} {auth}")
    token = auth["token"]
    call("PUT", "/users/me", {"displayName": DEMO_NAME, "timezone": "Europe/Istanbul", "dailyGoalMinutes": 300}, token)
    call("PUT", "/focus/settings", {"focusMinutes": 25, "shortBreakMinutes": 5, "longBreakMinutes": 15,
                                    "cycles": 4, "dailyFocusGoalMinutes": 120}, token)
    # One extra category for lectures (the defaults cover the rest).
    call("POST", "/categories", {"name": "Lectures", "color": "#6250d6", "productivity": "PRODUCTIVE"}, token)
    return token


def seed(token):
    _, cats = call("GET", "/categories", token=token)
    cid = {c["name"]: c["id"] for c in cats}
    now = dt.datetime.now(TZ)
    today = now.date()
    counts = {"tasks": 0, "activities": 0}

    for offset in range(DAYS, -1, -1):
        day = today - dt.timedelta(days=offset)
        wd = day.weekday()
        for days, title, cat, start, minutes, (late, (lo, hi)), prio in WEEKLY:
            if wd not in days:
                continue
            end_min = int(start[:2]) * 60 + int(start[3:]) + minutes
            s, task = call("POST", f"/plans/{day}/tasks", {
                "title": title, "categoryId": cid[cat], "plannedStart": start,
                "plannedEnd": f"{end_min // 60:02d}:{end_min % 60:02d}", "priority": prio}, token)
            if s != 201:
                warn(f"{day} task '{title}': {task}")
                continue
            counts["tasks"] += 1
            # Most blocks happen; study is skipped on some weekdays, gym on some days.
            skip = (cat == "Study" and wd < 5 and random.random() < 0.2) or (cat == "Exercise" and random.random() < 0.25)
            begin = at(day, start, late)
            finish = begin + dt.timedelta(minutes=random.randint(lo, hi))
            if finish > now:
                continue  # blocks that have not happened yet stay open in the plan
            if skip:
                call("PUT", f"/tasks/{task['id']}/status", {"status": "SKIPPED" if random.random() < 0.5 else "PLANNED"}, token)
                continue
            s, res = call("POST", "/activities", {"name": title, "categoryId": cid[cat], "plannedTaskId": task["id"],
                                                  "startTime": iso(begin), "endTime": iso(finish)}, token)
            if s != 201:
                warn(f"{day} activity '{title}': {res}")
            else:
                counts["activities"] += 1
                if day < today:
                    call("PUT", f"/tasks/{task['id']}/status", {"status": "COMPLETED"}, token)

        for days, title, cat, start, (lo, hi) in UNPLANNED:
            if wd in days and day < today:
                begin = at(day, start)
                end = begin + dt.timedelta(minutes=random.randint(lo, hi))
                if end > now:
                    continue
                s, res = call("POST", "/activities", {"name": title, "categoryId": cid[cat], "startTime": iso(begin),
                                                      "endTime": iso(end)}, token)
                if s != 201:
                    warn(f"{day} activity '{title}': {res}")
                counts["activities"] += s == 201

    # A task that keeps being postponed (and one that was postponed once). The slots are free on every day.
    for title, times, start, end in (("Thesis literature review", 3, "12:15", "13:00"),
                                     ("Prepare database presentation", 1, "21:00", "21:45")):
        s, task = call("POST", f"/plans/{today}/tasks", {"title": title, "categoryId": cid["Study"], "plannedStart": start,
                                                         "plannedEnd": end, "priority": "MEDIUM"}, token)
        if s != 201:
            warn(f"could not create '{title}': {task}")
            continue
        counts["tasks"] += 1
        for i in range(1, times + 1):
            s, res = call("POST", f"/tasks/{task['id']}/reschedule", {"date": str(today + dt.timedelta(days=i * 2))}, token)
            if s != 200:
                warn(f"could not postpone '{title}': {res}")

    # Two saved what-if scenarios.
    call("POST", "/simulator/scenarios", {"name": "Less scrolling, more study", "baselineDays": 28, "allocations": [
        {"categoryId": cid["Social Media"], "proposedMinutesPerDay": 30}, {"categoryId": cid["Study"], "proposedMinutesPerDay": 150}]}, token)
    call("POST", "/simulator/scenarios", {"name": "Exam week", "baselineDays": 14, "allocations": [
        {"categoryId": cid["Study"], "proposedMinutesPerDay": 240}, {"categoryId": cid["Coding"], "proposedMinutesPerDay": 60},
        {"categoryId": cid["Entertainment"], "proposedMinutesPerDay": 15}]}, token)
    return cid, counts


def focus_history_sql(cid):
    """Two weeks of Pomodoro history (cannot be back-dated through the API)."""
    today = dt.datetime.now(TZ).date()
    rows = []
    for offset in range(14, 0, -1):
        day = today - dt.timedelta(days=offset)
        if day.weekday() == 6 and random.random() < 0.6:
            continue  # some Sundays off
        slots = [("14:05", "Algorithms practice", "Study"), ("14:40", "Database exercises", "Study"),
                 ("19:10", "API endpoints", "Coding"), ("19:45", "Bug fixing", "Coding")]
        for start, title, cat in slots[: random.randint(2, 4)]:
            begin = at(day, start)
            interrupted = random.random() < 0.15
            focused = random.randint(9, 20) * 60 if interrupted else 25 * 60
            end = begin + dt.timedelta(seconds=focused)
            rows.append("((SELECT id FROM demo), {cat}, 'FOCUS', {title}, 1500, {b}, {e}, 0, {f}, {st}, {d}, now(), now())".format(
                cat=cid[cat], title=sql_text(title), b=sql_text(begin.isoformat()), e=sql_text(end.isoformat()),
                f=focused, st=sql_text("INTERRUPTED" if interrupted else "COMPLETED"), d=sql_text(str(day))))
    return ("WITH demo AS (SELECT id FROM users WHERE email = " + sql_text(DEMO_EMAIL) + ")\n"
            "INSERT INTO focus_sessions (user_id, category_id, session_type, title, planned_seconds, started_at, ended_at,"
            " paused_seconds, focused_seconds, status, session_date, created_at, updated_at) VALUES\n" + ",\n".join(rows) + ";\n")


def main():
    global API
    parser = argparse.ArgumentParser(description="Create the presentation demo account.")
    parser.add_argument("--reset", action="store_true", help="delete only the demo account and create it again")
    parser.add_argument("--api", default=API)
    parser.add_argument("--psql", help="psql command, e.g. \"psql -h localhost -U wimt -d whereismytime\"")
    args = parser.parse_args()
    API = args.api.rstrip("/")
    psql = psql_command(args.psql)

    if args.reset:
        # Deletes exactly one account and its own data, in dependency order, in one transaction.
        # Every statement is restricted to the demo e-mail address; other users are never touched.
        demo = "(SELECT id FROM users WHERE email = " + sql_text(DEMO_EMAIL) + ")"
        run_sql(psql, "BEGIN;\n"
                      f"DELETE FROM focus_sessions WHERE user_id IN {demo};\n"
                      f"DELETE FROM activities WHERE user_id IN {demo};\n"
                      f"DELETE FROM daily_plans WHERE user_id IN {demo};\n"  # cascades to its planned tasks
                      f"DELETE FROM users WHERE id IN {demo};\n"  # cascades to categories, scenarios, notifications
                      "COMMIT;\n")
        print(f"Demo account {DEMO_EMAIL} removed.")

    token = create_account()
    if token is None:
        print(f"Demo account {DEMO_EMAIL} already exists. Use --reset to recreate it.")
        return
    cid, counts = seed(token)
    run_sql(psql, focus_history_sql(cid))
    for w in WARNINGS:
        print("warning:", w)
    print(f"Demo data created for {DEMO_NAME}: {counts['tasks']} planned tasks, {counts['activities']} activities, "
          f"focus history for 2 weeks, 2 scenarios.\nLogin: {DEMO_EMAIL} / {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
