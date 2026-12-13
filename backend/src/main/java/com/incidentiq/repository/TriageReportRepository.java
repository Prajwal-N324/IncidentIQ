package com.incidentiq.repository;

import com.incidentiq.domain.Severity;
import com.incidentiq.domain.TriageReport;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface TriageReportRepository extends JpaRepository<TriageReport, UUID> {

    Optional<TriageReport> findByIncidentId(UUID incidentId);

    long countBySeverity(Severity severity);

    @Query("SELECT COALESCE(AVG(t.latencyMs), 0.0) FROM TriageReport t")
    Double findAverageLatencyMs();
}
