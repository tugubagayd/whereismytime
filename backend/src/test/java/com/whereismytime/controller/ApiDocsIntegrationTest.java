package com.whereismytime.controller;

import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ApiDocsIntegrationTest extends IntegrationTestSupport {

    @Test
    void openApiDocumentListsTheEndpointsWithBearerAuth() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("WhereIsMyTime API"))
                .andExpect(jsonPath("$.paths['/api/activities']").exists())
                .andExpect(jsonPath("$.paths['/api/focus/start']").exists())
                .andExpect(jsonPath("$.paths['/api/notifications']").exists())
                .andExpect(jsonPath("$.components.securitySchemes.bearerAuth.scheme").value("bearer"));
        // Documentation is public, the API itself is not.
        mvc.perform(get("/api/activities")).andExpect(status().isUnauthorized());
    }
}
