package com.lifeos.backend.common.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import java.util.Set;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;

@Configuration
public class OpenApiConfig {
    private static final Set<String> PUBLIC_API_PATHS = Set.of(
            "/api/auth/register", "/api/auth/login", "/api/auth/csrf");

    @Bean
    OpenAPI lifeOsOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("LifeOS API")
                        .version("1.0.0")
                        .description("LifeOS personal management API. Mutating requests require the X-XSRF-TOKEN header returned by GET /api/auth/csrf. Authenticated endpoints use the LIFEOS_SESSION cookie."))
                .components(new Components().addSecuritySchemes("sessionCookie", new SecurityScheme()
                        .type(SecurityScheme.Type.APIKEY)
                        .in(SecurityScheme.In.COOKIE)
                        .name("LIFEOS_SESSION")));
    }

    @Bean
    OpenApiCustomizer lifeOsSecurityDocumentation() {
        return openApi -> openApi.getPaths().forEach((path, pathItem) -> pathItem.readOperationsMap().forEach((method, operation) -> {
            if (path.startsWith("/api/") && !PUBLIC_API_PATHS.contains(path)) {
                operation.addSecurityItem(new SecurityRequirement().addList("sessionCookie"));
            }
            if (Set.of(HttpMethod.POST, HttpMethod.PUT, HttpMethod.PATCH, HttpMethod.DELETE)
                    .contains(HttpMethod.valueOf(method.name()))) {
                operation.addParametersItem(new Parameter()
                        .in("header")
                        .name("X-XSRF-TOKEN")
                        .description("CSRF token from GET /api/auth/csrf")
                        .required(true)
                        .schema(new io.swagger.v3.oas.models.media.StringSchema()));
            }
        }));
    }
}
