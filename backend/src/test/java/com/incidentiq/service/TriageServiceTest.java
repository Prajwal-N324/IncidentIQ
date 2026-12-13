package com.incidentiq.service;

import com.incidentiq.ai.IncidentContextTools;
import com.incidentiq.ai.PiiRedactionAdvisor;
import com.incidentiq.ai.PiiRedactionService;
import com.incidentiq.domain.Incident;
import com.incidentiq.domain.IncidentStatus;
import com.incidentiq.domain.Role;
import com.incidentiq.domain.Severity;
import com.incidentiq.domain.TriageReport;
import com.incidentiq.domain.User;
import com.incidentiq.dto.AiTriageOutput;
import com.incidentiq.dto.TriageReportResponse;
import com.incidentiq.repository.IncidentRepository;
import com.incidentiq.repository.TriageReportRepository;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.api.Advisor;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TriageServiceTest {

    @Mock
    private IncidentRepository incidentRepository;

    @Mock
    private TriageReportRepository triageReportRepository;

    @Mock
    private IncidentContextTools incidentContextTools;

    @Mock
    private VectorStore vectorStore;

    @Mock
    private ChatClient.Builder chatClientBuilder;

    @Mock
    private ChatClient chatClient;

    @Mock
    private ChatClient.ChatClientRequestSpec requestSpec;

    @Mock
    private ChatClient.CallResponseSpec callResponseSpec;

    private SimpleMeterRegistry meterRegistry;
    private TriageService triageService;

    @BeforeEach
    void setUp() {
        meterRegistry = new SimpleMeterRegistry();
        PiiRedactionService piiRedactionService = new PiiRedactionService();
        PiiRedactionAdvisor piiRedactionAdvisor = new PiiRedactionAdvisor(piiRedactionService);

        when(chatClientBuilder.build()).thenReturn(chatClient);

        triageService = new TriageService(
                incidentRepository,
                triageReportRepository,
                piiRedactionService,
                piiRedactionAdvisor,
                incidentContextTools,
                vectorStore,
                chatClientBuilder,
                meterRegistry
        );
    }

    @Test
    void triageIncidentRedactsLogQueriesVectorStoreInvokesChatClientAndPersistsReport() {
        UUID incidentId = UUID.randomUUID();
        UUID reportId = UUID.randomUUID();
        User reporter = new User("eng@incidentiq.dev", "hash", "OnCall", Role.ON_CALL_ENGINEER);
        Incident incident = new Incident(
                "Payment DB Pool Exhaustion",
                "payment-service",
                "ERROR HikariPool-1 timeout from 10.0.12.5 for user dev@example.com with api_key=sk-secret123456789",
                reporter
        );
        ReflectionTestUtils.setField(incident, "id", incidentId);

        Document runbookDoc = Document.builder()
                .text("Check active HikariCP connections and terminate idle in transaction sessions.")
                .metadata(Map.of(
                        "title", "HikariCP Connection Pool Exhaustion",
                        "serviceName", "payment-service",
                        "category", "Database"
                ))
                .score(0.93)
                .build();

        AiTriageOutput aiOutput = new AiTriageOutput(
                Severity.P1,
                "HikariCP connection pool exhausted due to long-running idle transactions.",
                "payment-service / HikariPool-1",
                List.of("Inspect pg_stat_activity for idle in transaction sessions", "Terminate wedged backend PIDs"),
                List.of("HikariCP Connection Pool Exhaustion"),
                0.94
        );

        when(incidentRepository.findById(incidentId)).thenReturn(Optional.of(incident));
        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenReturn(List.of(runbookDoc));
        when(triageReportRepository.findByIncidentId(incidentId)).thenReturn(Optional.empty());
        when(incidentRepository.save(any(Incident.class))).thenAnswer(inv -> inv.getArgument(0));
        when(triageReportRepository.save(any(TriageReport.class))).thenAnswer(inv -> {
            TriageReport report = inv.getArgument(0);
            ReflectionTestUtils.setField(report, "id", reportId);
            ReflectionTestUtils.setField(report, "createdAt", Instant.now());
            return report;
        });

        when(chatClient.prompt()).thenReturn(requestSpec);
        when(requestSpec.advisors(any(Advisor.class))).thenReturn(requestSpec);
        when(requestSpec.tools(any())).thenReturn(requestSpec);
        when(requestSpec.system(anyString())).thenReturn(requestSpec);
        when(requestSpec.user(anyString())).thenReturn(requestSpec);
        when(requestSpec.call()).thenReturn(callResponseSpec);
        when(callResponseSpec.entity(AiTriageOutput.class)).thenReturn(aiOutput);

        TriageReportResponse response = triageService.triageIncident(incidentId);

        assertThat(incident.getStatus()).isEqualTo(IncidentStatus.TRIAGED);
        assertThat(incident.getRedactedLog())
                .contains("[REDACTED_IP]")
                .contains("[REDACTED_EMAIL]")
                .contains("[REDACTED_SECRET]")
                .doesNotContain("10.0.12.5")
                .doesNotContain("dev@example.com")
                .doesNotContain("sk-secret123456789");

        assertThat(response.id()).isEqualTo(reportId);
        assertThat(response.severity()).isEqualTo(Severity.P1);
        assertThat(response.affectedComponent()).isEqualTo("payment-service / HikariPool-1");
        assertThat(response.remediationSteps()).hasSize(2);
        assertThat(response.referencedRunbooks()).containsExactly("HikariCP Connection Pool Exhaustion");
        assertThat(response.confidenceScore()).isEqualTo(0.94);
        assertThat(response.latencyMs()).isPositive();

        verify(vectorStore).similaritySearch(any(SearchRequest.class));
        verify(incidentRepository).save(incident);
        verify(triageReportRepository).save(any(TriageReport.class));

        assertThat(meterRegistry.get("incidentiq.rag.search.latency").timer().count()).isEqualTo(1L);
        assertThat(meterRegistry.get("incidentiq.triage.latency").timer().count()).isEqualTo(1L);
    }
}
