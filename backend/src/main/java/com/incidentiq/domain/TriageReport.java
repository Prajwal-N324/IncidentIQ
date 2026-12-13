package com.incidentiq.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "triage_reports")
public class TriageReport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "incident_id", nullable = false, unique = true)
    private Incident incident;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Severity severity;

    @Column(name = "root_cause_summary", nullable = false, columnDefinition = "TEXT")
    private String rootCauseSummary;

    @Column(name = "affected_component", nullable = false, length = 150)
    private String affectedComponent;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "remediation_steps", nullable = false, columnDefinition = "jsonb")
    private List<String> remediationSteps;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "referenced_runbooks", nullable = false, columnDefinition = "jsonb")
    private List<String> referencedRunbooks;

    @Column(name = "confidence_score", nullable = false)
    private double confidenceScore;

    @Column(name = "latency_ms")
    private Long latencyMs;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected TriageReport() {
    }

    public TriageReport(
            Incident incident,
            Severity severity,
            String rootCauseSummary,
            String affectedComponent,
            List<String> remediationSteps,
            List<String> referencedRunbooks,
            double confidenceScore,
            Long latencyMs
    ) {
        this.incident = incident;
        this.severity = severity;
        this.rootCauseSummary = rootCauseSummary;
        this.affectedComponent = affectedComponent;
        this.remediationSteps = remediationSteps;
        this.referencedRunbooks = referencedRunbooks;
        this.confidenceScore = confidenceScore;
        this.latencyMs = latencyMs;
    }

    @PrePersist
    void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public UUID getId() {
        return id;
    }

    public Incident getIncident() {
        return incident;
    }

    public void setIncident(Incident incident) {
        this.incident = incident;
    }

    public Severity getSeverity() {
        return severity;
    }

    public void setSeverity(Severity severity) {
        this.severity = severity;
    }

    public String getRootCauseSummary() {
        return rootCauseSummary;
    }

    public void setRootCauseSummary(String rootCauseSummary) {
        this.rootCauseSummary = rootCauseSummary;
    }

    public String getAffectedComponent() {
        return affectedComponent;
    }

    public void setAffectedComponent(String affectedComponent) {
        this.affectedComponent = affectedComponent;
    }

    public List<String> getRemediationSteps() {
        return remediationSteps;
    }

    public void setRemediationSteps(List<String> remediationSteps) {
        this.remediationSteps = remediationSteps;
    }

    public List<String> getReferencedRunbooks() {
        return referencedRunbooks;
    }

    public void setReferencedRunbooks(List<String> referencedRunbooks) {
        this.referencedRunbooks = referencedRunbooks;
    }

    public double getConfidenceScore() {
        return confidenceScore;
    }

    public void setConfidenceScore(double confidenceScore) {
        this.confidenceScore = confidenceScore;
    }

    public Long getLatencyMs() {
        return latencyMs;
    }

    public void setLatencyMs(Long latencyMs) {
        this.latencyMs = latencyMs;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
