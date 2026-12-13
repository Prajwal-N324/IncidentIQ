package com.incidentiq.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateIncidentRequest(
        @NotBlank(message = "Title is required")
        @Size(max = 255, message = "Title must be at most 255 characters")
        String title,

        @NotBlank(message = "Service name is required")
        @Size(max = 150, message = "Service name must be at most 150 characters")
        String serviceName,

        @NotBlank(message = "Raw log is required")
        String rawLog
) {
}
