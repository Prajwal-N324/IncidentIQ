package com.incidentiq.dto;

import com.incidentiq.domain.IncidentStatus;

import java.time.Instant;
import java.util.UUID;

public record IncidentResponse(
        UUID id,
        String title,
        String serviceName,
        IncidentStatus status,
        String reportedByEmail,
        Instant createdAt
) {
}
