package com.incidentiq.repository;

import com.incidentiq.domain.Runbook;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface RunbookRepository extends JpaRepository<Runbook, UUID> {
}
