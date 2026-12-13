package com.incidentiq.dto;

import java.util.Map;

public record DashboardSummaryResponse(
        long totalIncidents,
        long openIncidents,
        long triagedIncidents,
        long resolvedIncidents,
        long totalRunbooks,
        double averageTriageLatencyMs,
        Map<String, Long> severityBreakdown
) {
}
