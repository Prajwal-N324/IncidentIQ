package com.incidentiq.dto;

import com.incidentiq.domain.Severity;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record TriageReportResponse(
        UUID id,
        Severity severity,
        String rootCauseSummary,
        String affectedComponent,
        List<String> remediationSteps,
        List<String> referencedRunbooks,
        double confidenceScore,
        Long latencyMs,
        Instant createdAt
) {
}
