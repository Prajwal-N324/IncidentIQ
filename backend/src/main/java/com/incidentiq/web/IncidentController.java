package com.incidentiq.web;

import com.incidentiq.domain.IncidentStatus;
import com.incidentiq.dto.CreateIncidentRequest;
import com.incidentiq.dto.IncidentDetailResponse;
import com.incidentiq.dto.IncidentResponse;
import com.incidentiq.dto.PagedResponse;
import com.incidentiq.dto.TriageReportResponse;
import com.incidentiq.service.IncidentService;
import com.incidentiq.service.TriageService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/incidents")
public class IncidentController {

    private final IncidentService incidentService;
    private final TriageService triageService;

    public IncidentController(IncidentService incidentService, TriageService triageService) {
        this.incidentService = incidentService;
        this.triageService = triageService;
    }

    @PostMapping
    public ResponseEntity<IncidentResponse> createIncident(
            @Valid @RequestBody CreateIncidentRequest request,
            @AuthenticationPrincipal UserDetails principal
    ) {
        IncidentResponse created = incidentService.createIncident(request, principal.getUsername());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<PagedResponse<IncidentResponse>> listIncidents(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String serviceName,
            @RequestParam(required = false) IncidentStatus status
    ) {
        return ResponseEntity.ok(incidentService.listIncidents(page, size, serviceName, status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<IncidentDetailResponse> getIncidentDetail(@PathVariable UUID id) {
        return ResponseEntity.ok(incidentService.getIncidentDetail(id));
    }

    @PostMapping("/{id}/triage")
    public ResponseEntity<TriageReportResponse> triageIncident(@PathVariable UUID id) {
        return ResponseEntity.ok(triageService.triageIncident(id));
    }

    @PatchMapping("/{id}/resolve")
    public ResponseEntity<IncidentResponse> resolveIncident(@PathVariable UUID id) {
        return ResponseEntity.ok(incidentService.resolveIncident(id));
    }
}
