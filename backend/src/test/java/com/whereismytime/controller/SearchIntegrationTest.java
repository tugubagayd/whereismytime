package com.whereismytime.controller;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SearchIntegrationTest extends IntegrationTestSupport {

    @Test
    void findsOwnActivitiesTasksAndCategories() throws Exception {
        String token = registerUser("UTC");
        String other = registerUser("UTC");
        long study = categoryId(token, "Study");
        Instant start = LocalDate.now(ZoneOffset.UTC).minusDays(1).atTime(9, 0).toInstant(ZoneOffset.UTC);
        mvc.perform(authed(post("/api/activities"), token).content(toJson(Map.of("name", "Algorithms homework", "categoryId", study,
                "startTime", start.toString(), "endTime", start.plusSeconds(3600).toString())))).andExpect(status().isCreated());
        mvc.perform(authed(post("/api/plans/" + LocalDate.now(ZoneOffset.UTC).plusDays(1) + "/tasks"), token).content(toJson(Map.of(
                "title", "Algorithms exam prep", "categoryId", study, "plannedStart", "10:00", "plannedEnd", "11:00", "priority", "HIGH"))))
                .andExpect(status().isCreated());

        mvc.perform(authed(get("/api/search?q=ALGO"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activities[0].name").value("Algorithms homework"))
                .andExpect(jsonPath("$.activities[0].categoryName").value("Study"))
                .andExpect(jsonPath("$.tasks[0].title").value("Algorithms exam prep"))
                .andExpect(jsonPath("$.categories.length()").value(0));
        mvc.perform(authed(get("/api/search?q=stu"), token)).andExpect(jsonPath("$.categories[0].name").value("Study"));
        // Wildcards are literal, other users see nothing, too-short queries are rejected.
        mvc.perform(authed(get("/api/search?q=%25%25"), token)).andExpect(jsonPath("$.activities.length()").value(0));
        mvc.perform(authed(get("/api/search?q=algo"), other))
                .andExpect(jsonPath("$.activities.length()").value(0))
                .andExpect(jsonPath("$.tasks.length()").value(0));
        mvc.perform(authed(get("/api/search?q=a"), token)).andExpect(status().isBadRequest());
    }
}
