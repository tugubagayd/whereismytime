package com.whereismytime.controller;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ActivityControllerIntegrationTest extends IntegrationTestSupport {

    private Map<String, Object> activity(long categoryId, Instant start, Instant end) {
        Map<String, Object> m = new HashMap<>();
        m.put("name", "Deep work");
        m.put("categoryId", categoryId);
        m.put("startTime", start.toString());
        m.put("endTime", end == null ? null : end.toString());
        return m;
    }

    @Test
    void crudLifecycle() throws Exception {
        String token = registerUser("UTC");
        long work = categoryId(token, "Work");
        Instant end = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);
        Instant start = end.minus(90, ChronoUnit.MINUTES);

        var created = mvc.perform(authed(post("/api/activities"), token).content(toJson(activity(work, start, end))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.durationSeconds").value(5400))
                .andExpect(jsonPath("$.category.name").value("Work"))
                .andReturn();
        long id = body(created).get("id").asLong();

        mvc.perform(authed(get("/api/activities"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(id));

        mvc.perform(authed(put("/api/activities/" + id), token)
                        .content(toJson(activity(work, start, start.plus(30, ChronoUnit.MINUTES)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.durationSeconds").value(1800));

        mvc.perform(authed(delete("/api/activities/" + id), token)).andExpect(status().isNoContent());
        mvc.perform(authed(get("/api/activities/" + id), token)).andExpect(status().isNotFound());
    }

    @Test
    void overlappingAndInvalidIntervalsAreRejected() throws Exception {
        String token = registerUser("UTC");
        long work = categoryId(token, "Work");
        Instant base = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(5, ChronoUnit.HOURS);

        mvc.perform(authed(post("/api/activities"), token)
                        .content(toJson(activity(work, base, base.plus(1, ChronoUnit.HOURS)))))
                .andExpect(status().isCreated());
        mvc.perform(authed(post("/api/activities"), token)
                        .content(toJson(activity(work, base.plus(30, ChronoUnit.MINUTES), base.plus(2, ChronoUnit.HOURS)))))
                .andExpect(status().isConflict());
        mvc.perform(authed(post("/api/activities"), token)
                        .content(toJson(activity(work, base.plus(3, ChronoUnit.HOURS), base.plus(2, ChronoUnit.HOURS)))))
                .andExpect(status().isBadRequest());
        // Touching the previous record is fine.
        mvc.perform(authed(post("/api/activities"), token)
                        .content(toJson(activity(work, base.plus(1, ChronoUnit.HOURS), base.plus(2, ChronoUnit.HOURS)))))
                .andExpect(status().isCreated());
    }

    @Test
    void usersCannotSeeOrModifyEachOthersActivities() throws Exception {
        String alice = registerUser("UTC");
        String bob = registerUser("UTC");
        long aliceWork = categoryId(alice, "Work");
        Instant end = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);

        var created = mvc.perform(authed(post("/api/activities"), alice)
                        .content(toJson(activity(aliceWork, end.minus(1, ChronoUnit.HOURS), end))))
                .andExpect(status().isCreated()).andReturn();
        long id = body(created).get("id").asLong();

        mvc.perform(authed(get("/api/activities/" + id), bob)).andExpect(status().isNotFound());
        mvc.perform(authed(delete("/api/activities/" + id), bob)).andExpect(status().isNotFound());
        mvc.perform(authed(get("/api/activities"), bob)).andExpect(jsonPath("$.totalElements").value(0));
        // Bob cannot use Alice's category either.
        mvc.perform(authed(post("/api/activities"), bob)
                        .content(toJson(activity(aliceWork, end.minus(1, ChronoUnit.HOURS), end))))
                .andExpect(status().isNotFound());
        mvc.perform(authed(get("/api/activities/" + id), alice)).andExpect(status().isOk());
    }

    @Test
    void timerLifecycleAndDashboard() throws Exception {
        String token = registerUser("UTC");
        long coding = categoryId(token, "Coding");

        mvc.perform(authed(get("/api/activities/timer"), token)).andExpect(status().isNoContent());

        mvc.perform(authed(post("/api/activities/timer/start"), token)
                        .content(toJson(Map.of("name", "Feature X", "categoryId", coding))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.running").value(true));

        mvc.perform(authed(post("/api/activities/timer/start"), token)
                        .content(toJson(Map.of("name", "Second", "categoryId", coding))))
                .andExpect(status().isConflict());

        mvc.perform(authed(get("/api/activities/timer"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Feature X"));

        mvc.perform(authed(post("/api/activities/timer/stop"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.running").value(false))
                .andExpect(jsonPath("$.durationSeconds", greaterThanOrEqualTo(1)));

        mvc.perform(authed(post("/api/activities/timer/stop"), token)).andExpect(status().isConflict());

        // Restarting immediately (even within the same second) must work: stop/start/stop/start.
        for (int i = 0; i < 2; i++) {
            mvc.perform(authed(post("/api/activities/timer/start"), token)
                            .content(toJson(Map.of("name", "Quick " + i, "categoryId", coding))))
                    .andExpect(status().isCreated());
            mvc.perform(authed(post("/api/activities/timer/stop"), token)).andExpect(status().isOk());
        }

        mvc.perform(authed(get("/api/dashboard"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTrackedSeconds", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.topCategory.name").value("Coding"))
                .andExpect(jsonPath("$.last7Days.length()").value(7))
                .andExpect(jsonPath("$.week.daysElapsed", greaterThanOrEqualTo(1)));
    }

    @Test
    void categoryInUseCannotBeDeletedButCanBeArchived() throws Exception {
        String token = registerUser("UTC");
        long work = categoryId(token, "Work");
        Instant end = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);
        mvc.perform(authed(post("/api/activities"), token)
                        .content(toJson(activity(work, end.minus(1, ChronoUnit.HOURS), end))))
                .andExpect(status().isCreated());

        mvc.perform(authed(delete("/api/categories/" + work), token)).andExpect(status().isConflict());
        mvc.perform(authed(put("/api/categories/" + work), token)
                        .content(toJson(Map.of("name", "Work", "color", "#2563eb",
                                "productivity", "PRODUCTIVE", "archived", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.archived").value(true));
        // Archived categories cannot be used for new records.
        mvc.perform(authed(post("/api/activities"), token)
                        .content(toJson(activity(work, end.minus(3, ChronoUnit.HOURS), end.minus(2, ChronoUnit.HOURS)))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void changingTimezoneRecomputesActivityDates() throws Exception {
        String token = registerUser("UTC");
        long work = categoryId(token, "Work");
        // 23:00-23:30 UTC on 2026-03-10 is already 2026-03-11 in Istanbul (UTC+3).
        var created = mvc.perform(authed(post("/api/activities"), token).content(toJson(activity(work,
                        Instant.parse("2026-03-10T23:00:00Z"), Instant.parse("2026-03-10T23:30:00Z")))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.activityDate").value("2026-03-10"))
                .andReturn();
        long id = body(created).get("id").asLong();

        mvc.perform(authed(put("/api/users/me"), token).content(toJson(Map.of(
                        "displayName", "Tester", "timezone", "Europe/Istanbul", "dailyGoalMinutes", 240))))
                .andExpect(status().isOk());

        mvc.perform(authed(get("/api/activities/" + id), token))
                .andExpect(jsonPath("$.activityDate").value("2026-03-11"));
        mvc.perform(authed(get("/api/dashboard?date=2026-03-11"), token))
                .andExpect(jsonPath("$.totalTrackedSeconds").value(1800));
    }

    @Test
    void searchTreatsWildcardsLiterally() throws Exception {
        String token = registerUser("UTC");
        long work = categoryId(token, "Work");
        Instant end = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);
        mvc.perform(authed(post("/api/activities"), token)
                        .content(toJson(activity(work, end.minus(1, ChronoUnit.HOURS), end))))
                .andExpect(status().isCreated());

        mvc.perform(authed(get("/api/activities?q=%25"), token)).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(authed(get("/api/activities?q=_"), token)).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(authed(get("/api/activities?q=DEEP"), token)).andExpect(jsonPath("$.totalElements").value(1));
    }
}
