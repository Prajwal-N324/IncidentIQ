package com.incidentiq.ai;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PiiRedactionServiceTest {

    private final PiiRedactionService piiRedactionService = new PiiRedactionService();

    @Test
    void redactsEmailsIpv4AddressesTokensAndSecretsWithoutLeaks() {
        String rawLog = """
                2026-12-13T10:15:00Z ERROR auth-filter: Request from client 192.168.42.17 failed for user alice.smith@acme-corp.io
                Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhbGljZSJ9.signature123
                Fallback JWT: eyJhbGciOiJSUzI1NiJ9.eyJyb2xlIjoiQURNSU4ifQ.anotherSig456
                Config dump: api_key=sk-proj-abc1234567890xyz password=SuperSecretPassword! secret="top-secret-value"
                Google key: AIzaSyDummyGoogleApiKey1234567890abcd
                Upstream node 10.24.8.99 timed out on version 4.2.0.
                """;

        String redacted = piiRedactionService.redact(rawLog);

        assertThat(redacted)
                .doesNotContain("alice.smith@acme-corp.io")
                .doesNotContain("192.168.42.17")
                .doesNotContain("10.24.8.99")
                .doesNotContain("eyJhbGciOiJIUzI1NiJ9")
                .doesNotContain("eyJhbGciOiJSUzI1NiJ9")
                .doesNotContain("sk-proj-abc1234567890xyz")
                .doesNotContain("SuperSecretPassword!")
                .doesNotContain("top-secret-value")
                .doesNotContain("AIzaSyDummyGoogleApiKey1234567890abcd")
                .contains("[REDACTED_EMAIL]")
                .contains("[REDACTED_IP]")
                .contains("[REDACTED_TOKEN]")
                .contains("[REDACTED_SECRET]")
                .contains("4.2.0");
    }

    @Test
    void handlesNullAndEmptyInputsSafely() {
        assertThat(piiRedactionService.redact(null)).isNull();
        assertThat(piiRedactionService.redact("")).isEmpty();
    }
}
