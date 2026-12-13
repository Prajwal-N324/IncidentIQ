package com.incidentiq.service;

import com.incidentiq.domain.Incident;
import com.incidentiq.domain.IncidentStatus;
import com.incidentiq.domain.TriageReport;
import com.incidentiq.domain.User;
import com.incidentiq.dto.CreateIncidentRequest;
import com.incidentiq.dto.IncidentDetailResponse;
import com.incidentiq.dto.IncidentResponse;
import com.incidentiq.dto.PagedResponse;
import com.incidentiq.dto.TriageReportResponse;
import com.incidentiq.repository.IncidentRepository;
import com.incidentiq.repository.TriageReportRepository;
import com.incidentiq.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class IncidentService {

    private final IncidentRepository incidentRepository;
    private final TriageReportRepository triageReportRepository;
    private final UserRepository userRepository;

    public IncidentService(
            IncidentRepository incidentRepository,
            TriageReportRepository triageReportRepository,
            UserRepository userRepository
    ) {
        this.incidentRepository = incidentRepository;
        this.triageReportRepository = triageReportRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public IncidentResponse createIncident(CreateIncidentRequest request, String reporterEmail) {
        User reporter = userRepository.findByEmail(reporterEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found: " + reporterEmail));

        Incident incident = new Incident(
                request.title().trim(),
                request.serviceName().trim(),
                request.rawLog(),
                reporter
        );

        Incident saved = incidentRepository.save(incident);
        return toIncidentResponse(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<IncidentResponse> listIncidents(
            int page,
            int size,
            String serviceName,
            IncidentStatus status
    ) {
        if (page < 0) {
            throw new IllegalArgumentException("Page index must be >= 0");
        }
        if (size < 1 || size > 100) {
            throw new IllegalArgumentException("Page size must be between 1 and 100");
        }

        Specification<Incident> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (serviceName != null && !serviceName.isBlank()) {
                predicates.add(cb.equal(root.get("serviceName"), serviceName.trim()));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<IncidentResponse> result = incidentRepository.findAll(spec, pageable)
                .map(this::toIncidentResponse);

        return new PagedResponse<>(
                result.getContent(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.isLast()
        );
    }

    @Transactional(readOnly = true)
    public IncidentDetailResponse getIncidentDetail(UUID id) {
        Incident incident = incidentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found: " + id));

        TriageReportResponse report = triageReportRepository.findByIncidentId(id)
                .map(this::toTriageReportResponse)
                .orElse(null);

        String reportedByEmail = incident.getReportedBy() != null
                ? incident.getReportedBy().getEmail()
                : null;

        return new IncidentDetailResponse(
                incident.getId(),
                incident.getTitle(),
                incident.getServiceName(),
                incident.getRawLog(),
                incident.getRedactedLog(),
                incident.getStatus(),
                reportedByEmail,
                incident.getCreatedAt(),
                report
        );
    }

    @Transactional
    public IncidentResponse resolveIncident(UUID id) {
        Incident incident = incidentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found: " + id));
        incident.setStatus(IncidentStatus.RESOLVED);
        Incident saved = incidentRepository.save(incident);
        return toIncidentResponse(saved);
    }

    private IncidentResponse toIncidentResponse(Incident incident) {
        String reportedByEmail = incident.getReportedBy() != null
                ? incident.getReportedBy().getEmail()
                : null;

        return new IncidentResponse(
                incident.getId(),
                incident.getTitle(),
                incident.getServiceName(),
                incident.getStatus(),
                reportedByEmail,
                incident.getCreatedAt()
        );
    }

    private TriageReportResponse toTriageReportResponse(TriageReport report) {
        return new TriageReportResponse(
                report.getId(),
                report.getSeverity(),
                report.getRootCauseSummary(),
                report.getAffectedComponent(),
                report.getRemediationSteps(),
                report.getReferencedRunbooks(),
                report.getConfidenceScore(),
                report.getLatencyMs(),
                report.getCreatedAt()
        );
    }
}
