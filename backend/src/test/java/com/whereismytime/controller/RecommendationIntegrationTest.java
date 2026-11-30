package com.whereismytime.controller;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Map;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RecommendationIntegrationTest extends IntegrationTestSupport {

    /** Six days with a 2.5-hour study block each → "split long sessions" recommendation. */
    private String userWithLongStudySessions() throws Exception {
        String token = registerUser("UTC");
        long study = categoryId(token, "Study");
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        for (int d = 1; d <= 6; d++) {
            Instant start = today.minusDays(d).atTime(9, 0).toInstant(ZoneOffset.UTC);
            mvc.perform(authed(post("/api/activities"), token).content(toJson(Map.of("name", "Study", "categoryId", study,
                            "startTime", start.toString(), "endTime", start.plusSeconds(150 * 60).toString()))))
                    .andExpect(status().isCreated());
        }
        return token;
    }

    @Test
    void newUserGetsNoRecommendationsButAnExplanation() throws Exception {
        String token = registerUser("UTC");
        mvc.perform(authed(get("/api/recommendations"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enoughData").value(false))
                .andExpect(jsonPath("$.recommendations.length()").value(0))
                .andExpect(jsonPath("$.summary.planAdherencePercent").doesNotExist());
    }

    @Test
    void recommendationsComeFromDataAndDecisionsAreStored() throws Exception {
        String token = userWithLongStudySessions();
        String key = "LONG_SESSIONS:" + categoryId(token, "Study");

        mvc.perform(authed(get("/api/recommendations"), token))
                .andExpect(jsonPath("$.enoughData").value(true))
                .andExpect(jsonPath("$.activityCount").value(6))
                .andExpect(jsonPath("$.recommendations[*].recommendation.key", hasItem(key)))
                .andExpect(jsonPath("$.insights.topCategory.name").value("Study"))
                .andExpect(jsonPath("$.insights.peakZone.label").value("morning"));

        mvc.perform(authed(put("/api/recommendations/feedback"), token).content(toJson(Map.of("key", key, "status", "ACCEPTED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendations[?(@.recommendation.key=='" + key + "')].status").value("ACCEPTED"))
                .andExpect(jsonPath("$.summary.accepted").value(1));

        // Restore brings it back as new.
        mvc.perform(authed(put("/api/recommendations/feedback"), token).content(toJson(Map.of("key", key, "status", "NEW"))))
                .andExpect(jsonPath("$.recommendations[?(@.recommendation.key=='" + key + "')].status").value("NEW"))
                .andExpect(jsonPath("$.history.length()").value(0));

        mvc.perform(authed(put("/api/recommendations/feedback"), token).content(toJson(Map.of("key", key, "status", "DISMISSED"))))
                .andExpect(jsonPath("$.recommendations[?(@.recommendation.key=='" + key + "')]").isEmpty())
                .andExpect(jsonPath("$.summary.dismissed").value(1));
    }

    @Test
    void unknownOrForeignKeysAreRejected() throws Exception {
        String alice = userWithLongStudySessions();
        String bob = registerUser("UTC");
        String key = "LONG_SESSIONS:" + categoryId(alice, "Study");
        mvc.perform(authed(put("/api/recommendations/feedback"), bob).content(toJson(Map.of("key", key, "status", "ACCEPTED"))))
                .andExpect(status().isNotFound());
        mvc.perform(authed(put("/api/recommendations/feedback"), alice).content(toJson(Map.of("key", "MADE_UP", "status", "ACCEPTED"))))
                .andExpect(status().isNotFound());
        mvc.perform(authed(put("/api/recommendations/feedback"), alice).content(toJson(Map.of("key", key, "status", "COMPLETED"))))
                .andExpect(status().isBadRequest());
    }
}
