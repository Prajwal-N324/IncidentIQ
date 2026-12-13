package com.incidentiq.ai;

import com.incidentiq.domain.Incident;
import com.incidentiq.domain.IncidentStatus;
import com.incidentiq.repository.IncidentRepository;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class IncidentContextTools {

    private final IncidentRepository incidentRepository;

    public IncidentContextTools(IncidentRepository incidentRepository) {
        this.incidentRepository = incidentRepository;
    }

    @Tool(description = "Find recent incidents for the same service within the last N hours to detect error spikes")
    public List<String> findRecentSimilarIncidents(String serviceName, int hours) {
        if (serviceName == null || serviceName.isBlank()) {
            return List.of();
        }
        int clampedHours = Math.max(1, Math.min(hours, 168));
        Instant since = Instant.now().minus(clampedHours, ChronoUnit.HOURS);

        List<Incident> recent = incidentRepository
                .findTop10ByServiceNameAndCreatedAtAfterOrderByCreatedAtDesc(serviceName.trim(), since);

        return recent.stream()
                .map(inc -> String.format(
                        "[%s] %s (status=%s, at=%s)",
                        inc.getId(),
                        inc.getTitle(),
                        inc.getStatus(),
                        inc.getCreatedAt()
                ))
                .toList();
    }

    @Tool(description = "Get counts of OPEN, TRIAGED, and RESOLVED incidents for a given service")
    public Map<String, Long> getServiceIncidentStats(String serviceName) {
        String normalizedService = serviceName == null ? "" : serviceName.trim();
        Map<String, Long> stats = new LinkedHashMap<>();
        stats.put("OPEN", incidentRepository.countByServiceNameAndStatus(normalizedService, IncidentStatus.OPEN));
        stats.put("TRIAGED", incidentRepository.countByServiceNameAndStatus(normalizedService, IncidentStatus.TRIAGED));
        stats.put("RESOLVED", incidentRepository.countByServiceNameAndStatus(normalizedService, IncidentStatus.RESOLVED));
        return stats;
    }
}
