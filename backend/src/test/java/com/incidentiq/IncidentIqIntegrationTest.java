package com.incidentiq;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

import java.util.TimeZone;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class IncidentIqIntegrationTest {

    static {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
    }

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer(
            DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres")
    );

    @MockitoBean
    private VectorStore vectorStore;

    @MockitoBean
    private ChatClient.Builder chatClientBuilder;

    private final MockMvc mockMvc;

    @Autowired
    IncidentIqIntegrationTest(MockMvc mockMvc) {
        this.mockMvc = mockMvc;
    }

    @Test
    void fullAuthIncidentRbacAndDashboardFlowAgainstPgvectorContainer() throws Exception {
        assertThat(postgres.isRunning()).isTrue();

        // 0. Public health endpoint -> 200 without auth
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"))
                .andExpect(jsonPath("$.service").value("incidentiq"))
                .andExpect(jsonPath("$.timestamp").isNotEmpty());

        // 1. Register ON_CALL_ENGINEER -> 201 with JWT
        String engineerPayload = """
                {
                  "email": "engineer@incidentiq.dev",
                  "password": "Password123!",
                  "fullName": "Alex Engineer",
                  "role": "ON_CALL_ENGINEER"
                }
                """;

        MvcResult engineerResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(engineerPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("engineer@incidentiq.dev"))
                .andExpect(jsonPath("$.role").value("ON_CALL_ENGINEER"))
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();

        String engineerToken = JsonPath.read(engineerResult.getResponse().getContentAsString(), "$.token");

        // 2. Create Incident with engineer JWT -> 201
        String incidentPayload = """
                {
                  "title": "Payment DB connection pool exhausted",
                  "serviceName": "payment-service",
                  "rawLog": "ERROR HikariPool-1 - Connection is not available, request timed out after 30000ms"
                }
                """;

        mockMvc.perform(post("/api/incidents")
                        .header("Authorization", "Bearer " + engineerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(incidentPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Payment DB connection pool exhausted"))
                .andExpect(jsonPath("$.serviceName").value("payment-service"))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.reportedByEmail").value("engineer@incidentiq.dev"));

        // 3. Register VIEWER -> 201, GET /api/incidents -> 200, POST /api/incidents -> 403 ProblemDetail
        String viewerPayload = """
                {
                  "email": "viewer@incidentiq.dev",
                  "password": "Password123!",
                  "fullName": "Sam Viewer",
                  "role": "VIEWER"
                }
                """;

        MvcResult viewerResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(viewerPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("VIEWER"))
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();

        String viewerToken = JsonPath.read(viewerResult.getResponse().getContentAsString(), "$.token");

        mockMvc.perform(get("/api/incidents")
                        .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].serviceName").value("payment-service"));

        mockMvc.perform(post("/api/incidents")
                        .header("Authorization", "Bearer " + viewerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(incidentPayload))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.title").value("Forbidden"));

        // 4. GET /api/dashboard/summary -> 200 with accurate counts
        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalIncidents").value(1))
                .andExpect(jsonPath("$.openIncidents").value(1))
                .andExpect(jsonPath("$.triagedIncidents").value(0))
                .andExpect(jsonPath("$.resolvedIncidents").value(0))
                .andExpect(jsonPath("$.totalRunbooks").value(0))
                .andExpect(jsonPath("$.averageTriageLatencyMs").value(0.0))
                .andExpect(jsonPath("$.severityBreakdown.P1").value(0))
                .andExpect(jsonPath("$.severityBreakdown.P2").value(0))
                .andExpect(jsonPath("$.severityBreakdown.P3").value(0))
                .andExpect(jsonPath("$.severityBreakdown.P4").value(0));
    }
}
