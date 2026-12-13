package com.incidentiq.dto;

import com.incidentiq.domain.Severity;

import java.util.List;

public record AiTriageOutput(
        Severity severity,
        String rootCauseSummary,
        String affectedComponent,
        List<String> remediationSteps,
        List<String> referencedRunbooks,
        double confidenceScore
) {
}
