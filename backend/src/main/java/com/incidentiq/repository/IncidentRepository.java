package com.incidentiq.repository;

import com.incidentiq.domain.Incident;
import com.incidentiq.domain.IncidentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface IncidentRepository extends JpaRepository<Incident, UUID>, JpaSpecificationExecutor<Incident> {

    List<Incident> findTop10ByServiceNameAndCreatedAtAfterOrderByCreatedAtDesc(String serviceName, Instant since);

    long countByStatus(IncidentStatus status);

    long countByServiceNameAndStatus(String serviceName, IncidentStatus status);
}
