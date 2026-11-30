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
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(NotificationIntegrationTest.ClockConfig.class)
class NotificationIntegrationTest extends IntegrationTestSupport {

    @TestConfiguration
    static class ClockConfig {
        @Bean
        @Primary
        MutableClock mutableClock() {
            return new MutableClock(noon());
        }
    }

    private static Instant noon() {
        return Instant.now().truncatedTo(ChronoUnit.DAYS).minus(1, ChronoUnit.DAYS).plus(12, ChronoUnit.HOURS);
    }

    @Autowired
    private MutableClock clock;

    @BeforeEach
    void resetClock() {
        clock.set(noon());
    }

    @Test
    void completedFocusAndOpenTasksCreateNotificationsOnce() throws Exception {
        String token = registerUser("UTC");
        long work = categoryId(token, "Work");
        String yesterday = clock.instant().atZone(ZoneOffset.UTC).toLocalDate().minusDays(1).toString();
        mvc.perform(authed(post("/api/plans/" + yesterday + "/tasks"), token).content(toJson(Map.of("title", "Report",
                        "categoryId", work, "plannedStart", "09:00", "plannedEnd", "10:00", "priority", "HIGH"))))
                .andExpect(status().isCreated());

        var started = mvc.perform(authed(post("/api/focus/start"), token).content(toJson(Map.of("type", "FOCUS", "minutes", 25, "title", "Essay"))))
                .andExpect(status().isCreated()).andReturn();
        long sessionId = body(started).get("id").asLong();
        clock.advance(Duration.ofMinutes(30)); // completes automatically

        mvc.perform(authed(get("/api/notifications"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(2))
                .andExpect(jsonPath("$.items[*].type", hasItem("FOCUS_COMPLETED")))
                .andExpect(jsonPath("$.items[*].type", hasItem("OPEN_TASKS")))
                .andExpect(jsonPath("$.items[?(@.type=='FOCUS_COMPLETED')].message").value("\"Essay\": 25 minutes of focus. Time for a break."))
                .andExpect(jsonPath("$.items[?(@.type=='OPEN_TASKS')].title").value("1 task left open yesterday"));
        // Opening the bell again does not duplicate anything.
        mvc.perform(authed(get("/api/notifications"), token)).andExpect(jsonPath("$.items.length()").value(2));
        org.assertj.core.api.Assertions.assertThat(sessionId).isPositive();
    }

    @Test
    void markReadAndIsolation() throws Exception {
        String alice = registerUser("UTC");
        String bob = registerUser("UTC");
        mvc.perform(authed(post("/api/focus/start"), alice).content(toJson(Map.of("type", "FOCUS", "minutes", 5)))).andExpect(status().isCreated());
        clock.advance(Duration.ofMinutes(6));
        var list = mvc.perform(authed(get("/api/notifications"), alice)).andExpect(jsonPath("$.unreadCount").value(1)).andReturn();
        long id = body(list).get("items").get(0).get("id").asLong();

        mvc.perform(authed(put("/api/notifications/" + id + "/read"), bob)).andExpect(status().isNotFound());
        mvc.perform(authed(get("/api/notifications"), bob)).andExpect(jsonPath("$.items.length()").value(0));

        mvc.perform(authed(put("/api/notifications/" + id + "/read"), alice)).andExpect(status().isNoContent());
        mvc.perform(authed(get("/api/notifications"), alice))
                .andExpect(jsonPath("$.unreadCount").value(0))
                .andExpect(jsonPath("$.items[0].read").value(true));
        mvc.perform(authed(put("/api/notifications/read-all"), alice)).andExpect(status().isNoContent());
    }
}
