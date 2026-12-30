package com.kovaroasters.cafe.config;

import com.kovaroasters.cafe.service.RefreshTokenService;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.MapSchema;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityScheme;
import java.util.Map;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Configuration
public class OpenApiConfig {

    private static final Map<Integer, String> ERRORS = Map.of(
        400, "Invalid request. Check the fields, option keys and required parameters.",
        401, "Missing, invalid or expired credentials.",
        403, "Access denied. Check account permissions, ownership or the gateway signature.",
        404, "The requested resource was not found.",
        409, "The request conflicts with current data. Refresh availability, stock or status before retrying."
    );

    @Bean
    public OpenAPI kovaOpenApi(AppProperties props) {
        Components components = new Components()
            .addSecuritySchemes("bearerAuth", new SecurityScheme()
                .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")
                .description("Paste only the token from the login response. Swagger UI adds the Bearer prefix."))
            .addSecuritySchemes("refreshCookie", new SecurityScheme()
                .type(SecurityScheme.Type.APIKEY).in(SecurityScheme.In.COOKIE)
                .name(RefreshTokenService.COOKIE_NAME)
                .description("The browser sends the HTTP-only cookie automatically after same-origin login."))
            .addSecuritySchemes("razorpaySignature", new SecurityScheme()
                .type(SecurityScheme.Type.APIKEY).in(SecurityScheme.In.HEADER).name("X-Razorpay-Signature")
                .description("Webhook signature supplied by Razorpay. Do not enter a gateway secret."))
            .addSchemas("ProblemDetail", new ObjectSchema()
                .addProperty("type", new StringSchema().format("uri"))
                .addProperty("title", new StringSchema())
                .addProperty("status", new IntegerSchema())
                .addProperty("detail", new StringSchema())
                .addProperty("instance", new StringSchema())
                .addProperty("errors", new MapSchema().additionalProperties(new StringSchema())
                    .description("Field messages returned for validation failures.")));
        ERRORS.forEach((code, description) -> components.addResponses("Problem" + code, new ApiResponse()
            .description(description)
            .content(new Content().addMediaType("application/problem+json",
                new MediaType().schema(new Schema<>().$ref("#/components/schemas/ProblemDetail"))))));

        return new OpenAPI()
            .info(new Info().title(props.getBrandName() + " API").version("v1").description("""
                Explore the café menu, quote customized drinks, place orders and manage reservations.
                Prices are in INR unless a gateway field specifies paise.

                **Start without signing in** — Open **Menu & pricing**, run `GET /api/v1/menu/sea-salt-mocha`
                and use the returned ID in the quote endpoint.

                **Try a customer request** — Register a demo account or sign in under **Authentication**.
                Copy the response `token` into **Authorize → bearerAuth**, then try `GET /api/v1/auth/me`.
                Staff and administrator operations require the roles shown in their sections.

                **Try it out** sends real requests to this server. Use the demo profile for experiments.
                """))
            .components(components);
    }

    @Bean
    public OperationCustomizer documentResponses() {
        return (operation, handler) -> {
            ApiResponses responses = operation.getResponses();
            if (operation.getRequestBody() != null || operation.getParameters() != null) {
                addProblem(responses, 400);
            }
            if (operation.getSecurity() != null && operation.getSecurity().stream()
                    .anyMatch(rule -> rule.containsKey("bearerAuth") || rule.containsKey("refreshCookie"))) {
                addProblem(responses, 401);
            }
            if (handler.getBeanType().isAnnotationPresent(PreAuthorize.class)) {
                addProblem(responses, 403);
            }
            ApiErrors errors = handler.getMethodAnnotation(ApiErrors.class);
            if (errors != null) {
                for (int code : errors.value()) addProblem(responses, code);
            }
            if (handler.getMethod().getReturnType() == SseEmitter.class) {
                responses.addApiResponse("200", new ApiResponse().description("Live stream of server-sent events")
                    .content(new Content().addMediaType("text/event-stream", new MediaType().schema(new StringSchema()))));
            }
            return operation;
        };
    }

    private static void addProblem(ApiResponses responses, int code) {
        responses.addApiResponse(String.valueOf(code), new ApiResponse().$ref("#/components/responses/Problem" + code));
    }
}
