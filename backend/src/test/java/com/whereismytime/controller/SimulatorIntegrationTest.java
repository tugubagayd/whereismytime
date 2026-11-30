package com.whereismytime.controller;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SimulatorIntegrationTest extends IntegrationTestSupport {

    private void record(String token, long category, int daysAgo, int hour, int minutes) throws Exception {
        Instant start = LocalDate.now(ZoneOffset.UTC).minusDays(daysAgo).atTime(hour, 0).toInstant(ZoneOffset.UTC);
        mvc.perform(authed(post("/api/activities"), token).content(toJson(Map.of("name", "x", "categoryId", category,
                        "startTime", start.toString(), "endTime", start.plusSeconds(minutes * 60L).toString()))))
                .andExpect(status().isCreated());
    }

    @Test
    void baselineUsesCompleteDaysIncludingEmptyOnes() throws Exception {
        String token = registerUser("UTC");
        long study = categoryId(token, "Study");
        long social = categoryId(token, "Social Media");
        // 7 days: study 1h on each, social 2h on each → averages 1h and 2h per day.
        for (int d = 1; d <= 7; d++) {
            record(token, study, d, 9, 60);
            record(token, social, d, 20, 120);
        }
        mvc.perform(authed(get("/api/simulator/baseline?days=7"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeDays").value(7))
                .andExpect(jsonPath("$.totalDailySeconds").value(3 * 3600))
                .andExpect(jsonPath("$.categories[0].name").value("Social Media"))
                .andExpect(jsonPath("$.categories[0].averageDailySeconds").value(7200));
        // Over 14 days the same records count half as much per day (empty days are zero).
        mvc.perform(authed(get("/api/simulator/baseline?days=14"), token))
                .andExpect(jsonPath("$.categories[0].averageDailySeconds").value(3600));

        // Swap: social 2h → 1h, study 1h → 2h.
        mvc.perform(authed(post("/api/simulator/simulate"), token).content(toJson(Map.of("baselineDays", 7, "allocations",
                        List.of(Map.of("categoryId", social, "proposedMinutesPerDay", 60), Map.of("categoryId", study, "proposedMinutesPerDay", 120))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rows[?(@.name=='Study')].deltaWeeklySeconds").value(7 * 3600))
                .andExpect(jsonPath("$.rows[?(@.name=='Social Media')].delta12WeekSeconds").value(-84 * 3600))
                .andExpect(jsonPath("$.totals.productiveWeeklyChange").value(7 * 3600))
                .andExpect(jsonPath("$.totals.distractingWeeklyChange").value(-7 * 3600))
                .andExpect(jsonPath("$.totals.freedWeeklySeconds").value(7 * 3600))
                .andExpect(jsonPath("$.totals.proposedDailySeconds").value(3 * 3600))
                .andExpect(jsonPath("$.warnings.length()").value(0))
                .andExpect(jsonPath("$.advice[0]").value("Moving 1 hour a day from Social Media to Study redistributes 7 hours per week (84 hours over 12 weeks)."));
    }

    @Test
    void invalidSimulationsAreRejected() throws Exception {
        String token = registerUser("UTC");
        String other = registerUser("UTC");
        long study = categoryId(token, "Study");
        long coding = categoryId(token, "Coding");
        mvc.perform(authed(post("/api/simulator/simulate"), token).content(toJson(Map.of("baselineDays", 7, "allocations",
                        List.of(Map.of("categoryId", study, "proposedMinutesPerDay", 900), Map.of("categoryId", coding, "proposedMinutesPerDay", 600))))))
                .andExpect(status().isBadRequest());
        mvc.perform(authed(post("/api/simulator/simulate"), token).content(toJson(Map.of("baselineDays", 3, "allocations", List.of()))))
                .andExpect(status().isBadRequest());
        mvc.perform(authed(post("/api/simulator/simulate"), other).content(toJson(Map.of("baselineDays", 7, "allocations",
                        List.of(Map.of("categoryId", study, "proposedMinutesPerDay", 60))))))
                .andExpect(status().isNotFound());
        // Sparse data and long days produce warnings, not silent results.
        mvc.perform(authed(post("/api/simulator/simulate"), token).content(toJson(Map.of("baselineDays", 7, "allocations",
                        List.of(Map.of("categoryId", study, "proposedMinutesPerDay", 1020))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.warnings.length()").value(3));
    }

    @Test
    void scenariosAreStoredPerUser() throws Exception {
        String token = registerUser("UTC");
        String other = registerUser("UTC");
        long study = categoryId(token, "Study");
        var created = mvc.perform(authed(post("/api/simulator/scenarios"), token).content(toJson(Map.of("name", "Exam prep",
                        "baselineDays", 28, "allocations", List.of(Map.of("categoryId", study, "proposedMinutesPerDay", 180))))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.allocations[0].proposedMinutesPerDay").value(180))
                .andReturn();
        long id = body(created).get("id").asLong();

        mvc.perform(authed(post("/api/simulator/scenarios"), token).content(toJson(Map.of("name", "exam PREP",
                        "baselineDays", 28, "allocations", List.of()))))
                .andExpect(status().isConflict());
        mvc.perform(authed(put("/api/simulator/scenarios/" + id), token).content(toJson(Map.of("name", "Exam prep v2",
                        "baselineDays", 14, "allocations", List.of(Map.of("categoryId", study, "proposedMinutesPerDay", 240))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Exam prep v2"))
                .andExpect(jsonPath("$.allocations.length()").value(1))
                .andExpect(jsonPath("$.allocations[0].proposedMinutesPerDay").value(240));

        mvc.perform(authed(get("/api/simulator/scenarios"), other)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(authed(delete("/api/simulator/scenarios/" + id), other)).andExpect(status().isNotFound());
        mvc.perform(authed(get("/api/simulator/scenarios"), token)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(authed(delete("/api/simulator/scenarios/" + id), token)).andExpect(status().isNoContent());
        mvc.perform(authed(get("/api/simulator/scenarios"), token)).andExpect(jsonPath("$.length()").value(0));
    }
}
