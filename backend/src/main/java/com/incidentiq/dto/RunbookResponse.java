package com.incidentiq.dto;

import java.time.Instant;
import java.util.UUID;

public record RunbookResponse(
        UUID id,
        String title,
        String serviceName,
        String category,
        String content,
        String uploadedByEmail,
        Instant createdAt
) {
}
