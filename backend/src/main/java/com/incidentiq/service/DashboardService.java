package com.incidentiq.service;

import com.incidentiq.domain.IncidentStatus;
import com.incidentiq.domain.Severity;
import com.incidentiq.dto.DashboardSummaryResponse;
import com.incidentiq.repository.IncidentRepository;
import com.incidentiq.repository.RunbookRepository;
import com.incidentiq.repository.TriageReportRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class DashboardService {

    private final IncidentRepository incidentRepository;
    private final TriageReportRepository triageReportRepository;
    private final RunbookRepository runbookRepository;

    public DashboardService(
            IncidentRepository incidentRepository,
            TriageReportRepository triageReportRepository,
            RunbookRepository runbookRepository
    ) {
        this.incidentRepository = incidentRepository;
        this.triageReportRepository = triageReportRepository;
        this.runbookRepository = runbookRepository;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary() {
        long totalIncidents = incidentRepository.count();
        long openIncidents = incidentRepository.countByStatus(IncidentStatus.OPEN);
        long triagedIncidents = incidentRepository.countByStatus(IncidentStatus.TRIAGED);
        long resolvedIncidents = incidentRepository.countByStatus(IncidentStatus.RESOLVED);
        long totalRunbooks = runbookRepository.count();

        Double averageLatency = triageReportRepository.findAverageLatencyMs();
        double averageTriageLatencyMs = averageLatency != null ? averageLatency : 0.0;

        Map<String, Long> severityBreakdown = new LinkedHashMap<>();
        for (Severity severity : Severity.values()) {
            severityBreakdown.put(severity.name(), triageReportRepository.countBySeverity(severity));
        }

        return new DashboardSummaryResponse(
                totalIncidents,
                openIncidents,
                triagedIncidents,
                resolvedIncidents,
                totalRunbooks,
                averageTriageLatencyMs,
                severityBreakdown
        );
    }
}
