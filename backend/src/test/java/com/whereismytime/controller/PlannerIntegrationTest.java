package com.whereismytime.controller;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PlannerIntegrationTest extends IntegrationTestSupport {

    private static final LocalDate TODAY = LocalDate.now(ZoneOffset.UTC);
    private static final LocalDate YESTERDAY = TODAY.minusDays(1);

    private Map<String, Object> task(String title, long categoryId, String start, String end) {
        return Map.of("title", title, "categoryId", categoryId, "plannedStart", start, "plannedEnd", end,
                "priority", "HIGH");
    }

    private long createTask(String token, LocalDate date, Map<String, Object> body) throws Exception {
        var r = mvc.perform(authed(post("/api/plans/" + date + "/tasks"), token).content(toJson(body)))
                .andExpect(status().isCreated()).andReturn();
        return body(r).get("id").asLong();
    }

    @Test
    void planCrudOverlapAndStatus() throws Exception {
        String token = registerUser("UTC");
        long study = categoryId(token, "Study");
        LocalDate day = TODAY.plusDays(2);

        mvc.perform(authed(get("/api/plans/" + day), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tasks", hasSize(0)));

        long id = createTask(token, day, task("Algorithms", study, "09:00", "12:00"));
        mvc.perform(authed(post("/api/plans/" + day + "/tasks"), token)
                        .content(toJson(task("Overlap", study, "11:00", "13:00"))))
                .andExpect(status().isConflict());
        mvc.perform(authed(post("/api/plans/" + day + "/tasks"), token)
                        .content(toJson(task("Backwards", study, "14:00", "13:00"))))
                .andExpect(status().isBadRequest());
        createTask(token, day, task("Touching", study, "12:00", "13:00"));

        mvc.perform(authed(get("/api/plans/" + day), token))
                .andExpect(jsonPath("$.taskCount").value(2))
                .andExpect(jsonPath("$.plannedMinutes").value(240))
                .andExpect(jsonPath("$.tasks[0].title").value("Algorithms"));

        mvc.perform(authed(put("/api/tasks/" + id + "/status"), token).content(toJson(Map.of("status", "COMPLETED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.completedAt").exists());

        mvc.perform(authed(put("/api/plans/" + day + "/notes"), token).content(toJson(Map.of("notes", "Exam week"))))
                .andExpect(jsonPath("$.notes").value("Exam week"))
                .andExpect(jsonPath("$.completedCount").value(1));

        mvc.perform(authed(delete("/api/tasks/" + id), token)).andExpect(status().isNoContent());
        mvc.perform(authed(get("/api/plans/" + day), token)).andExpect(jsonPath("$.taskCount").value(1));
    }

    @Test
    void tasksAreIsolatedPerUser() throws Exception {
        String alice = registerUser("UTC");
        String bob = registerUser("UTC");
        long id = createTask(alice, TODAY.plusDays(1), task("Secret", categoryId(alice, "Work"), "09:00", "10:00"));

        mvc.perform(authed(put("/api/tasks/" + id + "/status"), bob).content(toJson(Map.of("status", "COMPLETED"))))
                .andExpect(status().isNotFound());
        mvc.perform(authed(delete("/api/tasks/" + id), bob)).andExpect(status().isNotFound());
        mvc.perform(authed(get("/api/plans/" + TODAY.plusDays(1)), bob)).andExpect(jsonPath("$.taskCount").value(0));
        // Bob cannot link his activity to Alice's task.
        Instant end = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);
        Map<String, Object> activity = new HashMap<>(Map.of("name", "x", "categoryId", categoryId(bob, "Work"),
                "startTime", end.minus(30, ChronoUnit.MINUTES).toString(), "endTime", end.toString(),
                "plannedTaskId", id));
        mvc.perform(authed(post("/api/activities"), bob).content(toJson(activity))).andExpect(status().isNotFound());
    }

    @Test
    void rescheduleCountsPostponements() throws Exception {
        String token = registerUser("UTC");
        long work = categoryId(token, "Work");
        long id = createTask(token, TODAY, task("Report", work, "09:00", "10:00"));

        mvc.perform(authed(post("/api/tasks/" + id + "/reschedule"), token)
                        .content(toJson(Map.of("date", YESTERDAY.toString()))))
                .andExpect(status().isBadRequest());
        mvc.perform(authed(post("/api/tasks/" + id + "/reschedule"), token)
                        .content(toJson(Map.of("date", TODAY.plusDays(1).toString()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.date").value(TODAY.plusDays(1).toString()))
                .andExpect(jsonPath("$.postponedCount").value(1));
        mvc.perform(authed(post("/api/tasks/" + id + "/reschedule"), token)
                        .content(toJson(Map.of("date", TODAY.plusDays(3).toString(), "plannedStart", "14:00",
                                "plannedEnd", "15:30"))))
                .andExpect(jsonPath("$.postponedCount").value(2))
                .andExpect(jsonPath("$.plannedMinutes").value(90));

        mvc.perform(authed(get("/api/analytics/summary?from=" + TODAY + "&to=" + TODAY.plusDays(5)), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.postponedTasks[0].title").value("Report"))
                .andExpect(jsonPath("$.postponedTasks[0].postponedCount").value(2));
    }

    @Test
    void planVsActualProducesDataBackedInsights() throws Exception {
        String token = registerUser("UTC");
        long study = categoryId(token, "Study");
        long social = categoryId(token, "Social Media");
        // Yesterday: planned 3h study + 1h social media; recorded 1h45m study + 2h30m social media.
        long studyTask = createTask(token, YESTERDAY, task("Study", study, "09:00", "12:00"));
        createTask(token, YESTERDAY, task("Scrolling", social, "20:00", "21:00"));
        Instant base = YESTERDAY.atStartOfDay().toInstant(ZoneOffset.UTC);
        Map<String, Object> a1 = new HashMap<>(Map.of("name", "Study", "categoryId", study,
                "startTime", base.plus(9, ChronoUnit.HOURS).toString(),
                "endTime", base.plus(10 * 60 + 45, ChronoUnit.MINUTES).toString(), "plannedTaskId", studyTask));
        mvc.perform(authed(post("/api/activities"), token).content(toJson(a1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.plannedTaskTitle").value("Study"));
        Map<String, Object> a2 = Map.of("name", "Instagram", "categoryId", social,
                "startTime", base.plus(18, ChronoUnit.HOURS).toString(),
                "endTime", base.plus(20 * 60 + 30, ChronoUnit.MINUTES).toString());
        mvc.perform(authed(post("/api/activities"), token).content(toJson(a2))).andExpect(status().isCreated());

        mvc.perform(authed(get("/api/analysis/plan-vs-actual?from=" + YESTERDAY + "&to=" + YESTERDAY), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.plannedSeconds").value(4 * 3600))
                .andExpect(jsonPath("$.summary.tasksMissed").value(2))
                .andExpect(jsonPath("$.insights[*].message", hasItem(
                        "You planned 3 hours of Study, but your actual Study time was 1 hour and 45 minutes.")))
                .andExpect(jsonPath("$.insights[*].message", hasItem(
                        "Your Social Media time was 90 minutes higher than planned (2 hours and 30 minutes instead of 1 hour).")))
                .andExpect(jsonPath("$.categories[?(@.name=='Study')].status").value("UNDER_PLAN"))
                .andExpect(jsonPath("$.tasks[?(@.task.title=='Study')].linkedCompletionPercent").value(58.3))
                .andExpect(jsonPath("$.days[0].overplanned").value(false));
    }

    @Test
    void analyticsSummaryAndTrendsHandleEmptyDays() throws Exception {
        String token = registerUser("UTC");
        mvc.perform(authed(get("/api/analytics/summary?from=" + TODAY.minusDays(6) + "&to=" + TODAY), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.daily", hasSize(7)))
                .andExpect(jsonPath("$.weekdays", hasSize(7)))
                .andExpect(jsonPath("$.totals.trackedSeconds").value(0))
                .andExpect(jsonPath("$.totals.averageDailySeconds").value(0));
        mvc.perform(authed(get("/api/analytics/summary?from=" + TODAY + "&to=" + TODAY.minusDays(1)), token))
                .andExpect(status().isBadRequest());
        mvc.perform(authed(get("/api/analytics/trends?granularity=MONTH&periods=3"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.periods", hasSize(3)))
                .andExpect(jsonPath("$.periods[2].complete").value(false))
                .andExpect(jsonPath("$.comparison.changePercent").doesNotExist());
        mvc.perform(authed(get("/api/analytics/trends?granularity=DAY"), token)).andExpect(status().isBadRequest());
    }
}
