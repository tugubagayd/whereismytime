package com.whereismytime.controller;

import com.whereismytime.MutableClock;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(FocusIntegrationTest.ClockConfig.class)
class FocusIntegrationTest extends IntegrationTestSupport {

    @TestConfiguration
    static class ClockConfig {
        @Bean
        @Primary
        MutableClock mutableClock() {
            // Midday UTC so that the whole test stays on one calendar day.
            return new MutableClock(Instant.now().truncatedTo(ChronoUnit.DAYS).minus(1, ChronoUnit.DAYS).plus(12, ChronoUnit.HOURS));
        }
    }

    @Autowired
    private MutableClock clock;

    @BeforeEach
    void resetClock() {
        clock.set(Instant.now().truncatedTo(ChronoUnit.DAYS).minus(1, ChronoUnit.DAYS).plus(12, ChronoUnit.HOURS));
    }

    private long start(String token, Map<String, Object> body) throws Exception {
        var r = mvc.perform(authed(post("/api/focus/start"), token).content(toJson(body)))
                .andExpect(status().isCreated()).andReturn();
        return body(r).get("id").asLong();
    }

    @Test
    void pauseResumeAndAutomaticCompletion() throws Exception {
        String token = registerUser("UTC");
        long study = categoryId(token, "Study");
        mvc.perform(authed(get("/api/focus/current"), token)).andExpect(status().isNoContent());

        long id = start(token, Map.of("type", "FOCUS", "minutes", 25, "title", "Algorithms", "categoryId", study));
        mvc.perform(authed(post("/api/focus/start"), token).content(toJson(Map.of("type", "FOCUS"))))
                .andExpect(status().isConflict());

        clock.advance(Duration.ofMinutes(5));
        mvc.perform(authed(post("/api/focus/" + id + "/pause"), token))
                .andExpect(jsonPath("$.status").value("PAUSED"))
                .andExpect(jsonPath("$.focusedSeconds").value(300));
        clock.advance(Duration.ofMinutes(10));
        mvc.perform(authed(post("/api/focus/" + id + "/resume"), token))
                .andExpect(jsonPath("$.status").value("RUNNING"))
                .andExpect(jsonPath("$.pausedSeconds").value(600))
                .andExpect(jsonPath("$.remainingSeconds").value(1200));

        // Nobody presses stop: after the planned focus time the session completes by itself.
        clock.advance(Duration.ofMinutes(30));
        mvc.perform(authed(get("/api/focus/current"), token)).andExpect(status().isNoContent());
        mvc.perform(authed(get("/api/focus/history"), token))
                .andExpect(jsonPath("$.content[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.content[0].focusedSeconds").value(1500))
                .andExpect(jsonPath("$.content[0].title").value("Algorithms"));

        mvc.perform(authed(get("/api/focus/stats"), token))
                .andExpect(jsonPath("$.todayFocusSeconds").value(1500))
                .andExpect(jsonPath("$.completedToday").value(1))
                .andExpect(jsonPath("$.cycle.completedInSet").value(1))
                .andExpect(jsonPath("$.cycle.breakDue").value("SHORT_BREAK"))
                .andExpect(jsonPath("$.week.length()").value(7))
                .andExpect(jsonPath("$.currentStreakDays").value(1));

        mvc.perform(authed(get("/api/dashboard"), token)).andExpect(jsonPath("$.focusSeconds").value(1500));
    }

    @Test
    void stoppingEarlyIsInterrupted() throws Exception {
        String token = registerUser("UTC");
        long coding = categoryId(token, "Coding");
        long id = start(token, Map.of("type", "FOCUS", "minutes", 50, "title", "API work", "categoryId", coding));
        clock.advance(Duration.ofMinutes(20));
        mvc.perform(authed(post("/api/focus/" + id + "/stop"), token))
                .andExpect(jsonPath("$.status").value("INTERRUPTED"))
                .andExpect(jsonPath("$.focusedSeconds").value(1200));
        mvc.perform(authed(post("/api/focus/" + id + "/stop"), token)).andExpect(status().isConflict());
        mvc.perform(authed(get("/api/focus/history"), token))
                .andExpect(jsonPath("$.content[0].category.name").value("Coding"))
                .andExpect(jsonPath("$.content[0].status").value("INTERRUPTED"));
        mvc.perform(authed(get("/api/focus/stats"), token))
                .andExpect(jsonPath("$.interruptedToday").value(1))
                .andExpect(jsonPath("$.completedToday").value(0));
    }

    @Test
    void breaksUseIntervalSettingsAndSessionsAreIsolated() throws Exception {
        String alice = registerUser("UTC");
        String bob = registerUser("UTC");
        mvc.perform(authed(put("/api/focus/settings"), alice).content(toJson(Map.of("focusMinutes", 50,
                        "shortBreakMinutes", 10, "longBreakMinutes", 30, "cycles", 3, "dailyFocusGoalMinutes", 240))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cycles").value(3));
        mvc.perform(authed(put("/api/focus/settings"), alice).content(toJson(Map.of("focusMinutes", 1,
                        "shortBreakMinutes", 10, "longBreakMinutes", 30, "cycles", 3, "dailyFocusGoalMinutes", 240))))
                .andExpect(status().isBadRequest());

        long id = start(alice, Map.of("type", "SHORT_BREAK"));
        mvc.perform(authed(get("/api/focus/current"), alice))
                .andExpect(jsonPath("$.plannedSeconds").value(600))
                .andExpect(jsonPath("$.title").value("Short break"));

        mvc.perform(authed(post("/api/focus/" + id + "/pause"), bob)).andExpect(status().isNotFound());
        mvc.perform(authed(get("/api/focus/current"), bob)).andExpect(status().isNoContent());
        mvc.perform(authed(get("/api/focus/history"), bob)).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(authed(post("/api/focus/" + id + "/stop"), alice)).andExpect(status().isOk());
    }

    @Test
    void changingTimezoneMovesFocusSessionsToTheirLocalDay() throws Exception {
        // 22:30 UTC is already the next day in Istanbul (UTC+3). Set the clock before signing in (token lifetime).
        clock.set(Instant.now().truncatedTo(ChronoUnit.DAYS).minus(1, ChronoUnit.DAYS).plus(22, ChronoUnit.HOURS).plus(30, ChronoUnit.MINUTES));
        String token = registerUser("UTC");
        long id = start(token, Map.of("type", "FOCUS", "minutes", 25));
        clock.advance(Duration.ofMinutes(10));
        mvc.perform(authed(post("/api/focus/" + id + "/stop"), token)).andExpect(status().isOk());
        String utcDay = clock.instant().atZone(java.time.ZoneOffset.UTC).toLocalDate().toString();
        mvc.perform(authed(get("/api/focus/history"), token)).andExpect(jsonPath("$.content[0].sessionDate").value(utcDay));

        mvc.perform(authed(put("/api/users/me"), token).content(toJson(Map.of(
                        "displayName", "Tester", "timezone", "Europe/Istanbul", "dailyGoalMinutes", 240))))
                .andExpect(status().isOk());
        String istanbulDay = java.time.LocalDate.parse(utcDay).plusDays(1).toString();
        mvc.perform(authed(get("/api/focus/history"), token)).andExpect(jsonPath("$.content[0].sessionDate").value(istanbulDay));
    }
}
