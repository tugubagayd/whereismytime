package com.whereismytime.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.context.annotation.Configuration;

/**
 * Swagger UI at /swagger-ui.html. Log in through POST /api/auth/login, then paste the token into
 * "Authorize" to call the protected endpoints.
 */
@Configuration
@OpenAPIDefinition(
        info = @Info(title = "WhereIsMyTime API", version = "1.0",
                description = "Time tracking, planning, plan-vs-reality analysis, focus mode, recommendations and simulator."),
        security = @SecurityRequirement(name = "bearerAuth"))
@SecurityScheme(name = "bearerAuth", type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
public class OpenApiConfig {
}
