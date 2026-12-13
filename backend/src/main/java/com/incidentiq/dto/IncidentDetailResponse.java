package com.incidentiq.dto;

import com.incidentiq.domain.IncidentStatus;

import java.time.Instant;
import java.util.UUID;

public record IncidentDetailResponse(
        UUID id,
        String title,
        String serviceName,
        String rawLog,
        String redactedLog,
        IncidentStatus status,
        String reportedByEmail,
        Instant createdAt,
        TriageReportResponse triageReport
) {
}
