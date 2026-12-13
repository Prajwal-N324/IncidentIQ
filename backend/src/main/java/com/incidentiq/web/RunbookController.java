package com.incidentiq.web;

import com.incidentiq.dto.CreateRunbookRequest;
import com.incidentiq.dto.RunbookChunkResponse;
import com.incidentiq.dto.RunbookResponse;
import com.incidentiq.service.RunbookService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/runbooks")
public class RunbookController {

    private final RunbookService runbookService;

    public RunbookController(RunbookService runbookService) {
        this.runbookService = runbookService;
    }

    @PostMapping
    public ResponseEntity<RunbookResponse> createRunbook(
            @Valid @RequestBody CreateRunbookRequest request,
            @AuthenticationPrincipal UserDetails principal
    ) {
        RunbookResponse created = runbookService.createRunbook(request, principal.getUsername());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<List<RunbookResponse>> listRunbooks() {
        return ResponseEntity.ok(runbookService.listRunbooks());
    }

    @GetMapping("/search")
    public ResponseEntity<List<RunbookChunkResponse>> searchRunbooks(
            @RequestParam @NotBlank(message = "Search query is required") String query,
            @RequestParam(defaultValue = "4") int topK
    ) {
        return ResponseEntity.ok(runbookService.searchRunbooks(query, topK));
    }
}
