package com.incidentiq.dto;

import java.util.Map;

public record RunbookChunkResponse(
        String content,
        Double score,
        Map<String, Object> metadata
) {
}
