package com.incidentiq.dto;

import com.incidentiq.domain.Role;

public record AuthResponse(
        String token,
        String email,
        String fullName,
        Role role
) {
}
