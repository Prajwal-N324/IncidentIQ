package com.incidentiq.service;

import com.incidentiq.ai.IncidentContextTools;
import com.incidentiq.ai.PiiRedactionAdvisor;
import com.incidentiq.ai.PiiRedactionService;
import com.incidentiq.domain.Incident;
import com.incidentiq.domain.IncidentStatus;
import com.incidentiq.domain.Severity;
import com.incidentiq.domain.TriageReport;
import com.incidentiq.dto.AiTriageOutput;
import com.incidentiq.dto.TriageReportResponse;
import com.incidentiq.repository.IncidentRepository;
import com.incidentiq.repository.TriageReportRepository;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
public class TriageService {

    private static final String SYSTEM_PROMPT = """
            You are IncidentIQ, a principal Site Reliability Engineering (SRE) triage assistant.
            Analyze the sanitized production incident log strictly grounded in the retrieved runbook context
            and live service incident tools (`findRecentSimilarIncidents` and `getServiceIncidentStats`).

            Rules:
            1. Classify severity strictly as P1 (critical outage/data loss), P2 (major degradation),
               P3 (localized/non-critical issue), or P4 (minor/informational).
            2. Ground your root cause summary and remediation steps in the provided runbook excerpts whenever applicable,
               and list exact runbook titles you relied on in `referencedRunbooks`.
            3. Call the available service incident tools to check recent similar incidents or active incident volume
               for the affected service before finalizing severity and impact.
            4. Never invent logs, stack traces, or runbook titles that were not provided.
            5. Return a confidenceScore between 0.0 and 1.0 reflecting how strongly the evidence supports your diagnosis.
            6. Output ONLY raw valid JSON matching the requested schema without markdown code fences.
            """;

    private final IncidentRepository incidentRepository;
    private final TriageReportRepository triageReportRepository;
    private final PiiRedactionService piiRedactionService;
    private final PiiRedactionAdvisor piiRedactionAdvisor;
    private final IncidentContextTools incidentContextTools;
    private final VectorStore vectorStore;
    private final ChatClient chatClient;
    private final Timer ragSearchTimer;
    private final Timer triageLatencyTimer;

    public TriageService(
            IncidentRepository incidentRepository,
            TriageReportRepository triageReportRepository,
            PiiRedactionService piiRedactionService,
            PiiRedactionAdvisor piiRedactionAdvisor,
            IncidentContextTools incidentContextTools,
            VectorStore vectorStore,
            ChatClient.Builder chatClientBuilder,
            MeterRegistry meterRegistry
    ) {
        this.incidentRepository = incidentRepository;
        this.triageReportRepository = triageReportRepository;
        this.piiRedactionService = piiRedactionService;
        this.piiRedactionAdvisor = piiRedactionAdvisor;
        this.incidentContextTools = incidentContextTools;
        this.vectorStore = vectorStore;
        this.chatClient = chatClientBuilder.build();
        this.ragSearchTimer = Timer.builder("incidentiq.rag.search.latency")
                .description("Latency of pgvector runbook similarity search during triage")
                .register(meterRegistry);
        this.triageLatencyTimer = Timer.builder("incidentiq.triage.latency")
                .description("Total latency of end-to-end AI incident triage")
                .register(meterRegistry);
    }

    @Transactional
    public TriageReportResponse triageIncident(UUID incidentId) {
        long startNanos = System.nanoTime();

        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found: " + incidentId));

        String redactedLog = piiRedactionService.redact(incident.getRawLog());
        incident.setRedactedLog(redactedLog);

        String ragQuery = buildRagQuery(incident, redactedLog);
        List<Document> runbookDocs = ragSearchTimer.record(() ->
                vectorStore.similaritySearch(SearchRequest.builder()
                        .query(ragQuery)
                        .topK(4)
                        .build())
        );

        String groundedRunbookContext = formatRunbookContext(runbookDocs);
        String userPrompt = """
                Incident ID: %s
                Title: %s
                Service Name: %s

                Sanitized Log:
                %s

                Retrieved Runbook Excerpts (Top 4):
                %s
                """.formatted(
                incident.getId(),
                incident.getTitle(),
                incident.getServiceName(),
                redactedLog,
                groundedRunbookContext
        );

        AiTriageOutput output = chatClient.prompt()
                .advisors(piiRedactionAdvisor)
                .tools(incidentContextTools)
                .system(SYSTEM_PROMPT)
                .user(userPrompt)
                .call()
                .entity(AiTriageOutput.class);

        if (output == null) {
            throw new IllegalStateException("AI triage returned an empty response for incident: " + incidentId);
        }

        long latencyMs = Math.max(1L, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startNanos));
        triageLatencyTimer.record(latencyMs, TimeUnit.MILLISECONDS);

        Severity severity = output.severity() != null ? output.severity() : Severity.P2;
        String rootCause = (output.rootCauseSummary() != null && !output.rootCauseSummary().isBlank())
                ? output.rootCauseSummary()
                : "Root cause analysis unavailable.";
        String component = (output.affectedComponent() != null && !output.affectedComponent().isBlank())
                ? output.affectedComponent()
                : incident.getServiceName();
        List<String> remediationSteps = output.remediationSteps() != null ? output.remediationSteps() : List.of();
        List<String> referencedRunbooks = output.referencedRunbooks() != null ? output.referencedRunbooks() : List.of();
        double confidenceScore = Math.max(0.0, Math.min(1.0, output.confidenceScore()));

        TriageReport report = triageReportRepository.findByIncidentId(incidentId)
                .map(existing -> {
                    existing.setSeverity(severity);
                    existing.setRootCauseSummary(rootCause);
                    existing.setAffectedComponent(component);
                    existing.setRemediationSteps(remediationSteps);
                    existing.setReferencedRunbooks(referencedRunbooks);
                    existing.setConfidenceScore(confidenceScore);
                    existing.setLatencyMs(latencyMs);
                    return existing;
                })
                .orElseGet(() -> new TriageReport(
                        incident,
                        severity,
                        rootCause,
                        component,
                        remediationSteps,
                        referencedRunbooks,
                        confidenceScore,
                        latencyMs
                ));

        incident.setStatus(IncidentStatus.TRIAGED);
        incidentRepository.save(incident);
        TriageReport savedReport = triageReportRepository.save(report);

        return new TriageReportResponse(
                savedReport.getId(),
                savedReport.getSeverity(),
                savedReport.getRootCauseSummary(),
                savedReport.getAffectedComponent(),
                savedReport.getRemediationSteps(),
                savedReport.getReferencedRunbooks(),
                savedReport.getConfidenceScore(),
                savedReport.getLatencyMs(),
                savedReport.getCreatedAt()
        );
    }

    private String buildRagQuery(Incident incident, String redactedLog) {
        String combined = incident.getServiceName() + " " + incident.getTitle() + "\n" + redactedLog;
        return combined.length() > 1500 ? combined.substring(0, 1500) : combined;
    }

    private String formatRunbookContext(List<Document> documents) {
        if (documents == null || documents.isEmpty()) {
            return "No matching runbooks found in the knowledge base.";
        }
        return documents.stream()
                .map(doc -> {
                    Map<String, Object> meta = doc.getMetadata();
                    Object title = meta.getOrDefault("title", "Untitled Runbook");
                    Object service = meta.getOrDefault("serviceName", "unknown-service");
                    Object category = meta.getOrDefault("category", "general");
                    return """
                            --- Runbook: %s (service=%s, category=%s) ---
                            %s
                            """.formatted(title, service, category, doc.getText());
                })
                .collect(Collectors.joining("\n"));
    }
}
