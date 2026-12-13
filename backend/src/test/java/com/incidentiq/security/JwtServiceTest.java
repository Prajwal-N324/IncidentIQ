package com.incidentiq.security;

import com.incidentiq.domain.Role;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private static final String TEST_SECRET =
            "dGhpcy1pcy1hLXZlcnktc2VjdXJlLTI1Ni1iaXQtc2VjcmV0LWtleS1mb3ItaW5jaWRlbnRpcQ==";

    private final JwtService jwtService = new JwtService(TEST_SECRET, 3_600_000L);

    @Test
    void generatesAndValidatesTokenForExpectedUser() {
        String token = jwtService.generateToken("sre@incidentiq.dev", Role.ON_CALL_ENGINEER);

        assertThat(token).isNotBlank();
        assertThat(jwtService.extractEmail(token)).isEqualTo("sre@incidentiq.dev");
        assertThat(jwtService.isTokenValid(token, "sre@incidentiq.dev")).isTrue();
        assertThat(jwtService.isTokenValid(token, "other@incidentiq.dev")).isFalse();
    }

    @Test
    void rejectsTamperedOrExpiredTokens() {
        String token = jwtService.generateToken("sre@incidentiq.dev", Role.ADMIN);
        String tampered = token.substring(0, token.length() - 4) + "xxxx";

        assertThat(jwtService.isTokenValid(tampered, "sre@incidentiq.dev")).isFalse();

        JwtService expiredJwtService = new JwtService(TEST_SECRET, -1_000L);
        String expiredToken = expiredJwtService.generateToken("sre@incidentiq.dev", Role.VIEWER);
        assertThat(jwtService.isTokenValid(expiredToken, "sre@incidentiq.dev")).isFalse();
    }
}
