package com.whereismytime.controller;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthControllerIntegrationTest extends IntegrationTestSupport {

    @Test
    void registerLoginAndFetchProfile() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("email", "Ada@Example.com", "password", "password123",
                                "displayName", "Ada", "timezone", "Europe/Istanbul"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("ada@example.com"))
                .andExpect(jsonPath("$.user.timezone").value("Europe/Istanbul"));

        var login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("email", "ADA@example.com", "password", "password123"))))
                .andExpect(status().isOk())
                .andReturn();
        String token = body(login).get("token").asText();

        mvc.perform(authed(get("/api/users/me"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Ada"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // Default categories are created on registration.
        mvc.perform(authed(get("/api/categories"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(8)));
    }

    @Test
    void duplicateEmailIsConflict() throws Exception {
        var payload = toJson(Map.of("email", "dup@example.com", "password", "password123", "displayName", "D"));
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isConflict());
    }

    @Test
    void invalidRegistrationReturnsFieldErrors() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("email", "not-an-email", "password", "short", "displayName", ""))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists())
                .andExpect(jsonPath("$.fieldErrors.displayName").exists());
    }

    @Test
    void unknownTimezoneIsRejected() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("email", "tz@example.com", "password", "password123",
                                "displayName", "T", "timezone", "Mars/Olympus"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void wrongPasswordIsUnauthorized() throws Exception {
        registerUser("UTC");
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("email", "nobody@example.com", "password", "password123"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));
    }

    @Test
    void protectedEndpointsRequireValidToken() throws Exception {
        mvc.perform(get("/api/activities")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/activities").header("Authorization", "Bearer garbage"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logoutRevokesToken() throws Exception {
        String token = registerUser("UTC");
        mvc.perform(authed(post("/api/auth/logout"), token)).andExpect(status().isNoContent());
        mvc.perform(authed(get("/api/users/me"), token)).andExpect(status().isUnauthorized());
    }

    @Test
    void updateProfileAndChangePassword() throws Exception {
        String token = registerUser("UTC");
        mvc.perform(authed(put("/api/users/me"), token)
                        .content(toJson(Map.of("displayName", "New", "timezone", "America/New_York",
                                "dailyGoalMinutes", 300))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dailyGoalMinutes").value(300))
                .andExpect(jsonPath("$.timezone").value("America/New_York"));

        mvc.perform(authed(put("/api/users/me/password"), token)
                        .content(toJson(Map.of("currentPassword", "wrong-pass", "newPassword", "newpassword1"))))
                .andExpect(status().isBadRequest());

        var changed = mvc.perform(authed(put("/api/users/me/password"), token)
                        .content(toJson(Map.of("currentPassword", "password123", "newPassword", "newpassword1"))))
                .andExpect(status().isOk())
                .andReturn();
        // Old token is revoked, new one works.
        mvc.perform(authed(get("/api/users/me"), token)).andExpect(status().isUnauthorized());
        mvc.perform(authed(get("/api/users/me"), body(changed).get("token").asText())).andExpect(status().isOk());
    }
}
