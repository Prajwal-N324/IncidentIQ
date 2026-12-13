package com.incidentiq.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateRunbookRequest(
        @NotBlank(message = "Title is required")
        @Size(max = 255, message = "Title must be at most 255 characters")
        String title,

        @NotBlank(message = "Service name is required")
        @Size(max = 150, message = "Service name must be at most 150 characters")
        String serviceName,

        @NotBlank(message = "Category is required")
        @Size(max = 100, message = "Category must be at most 100 characters")
        String category,

        @NotBlank(message = "Content is required")
        @Size(min = 20, message = "Content must be at least 20 characters")
        String content
) {
}
