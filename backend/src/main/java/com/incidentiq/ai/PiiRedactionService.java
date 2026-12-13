package com.incidentiq.ai;

import org.springframework.stereotype.Service;

import java.util.regex.Pattern;

@Service
public class PiiRedactionService {

    private static final Pattern BEARER_TOKEN_PATTERN = Pattern.compile(
            "(?i)\\bBearer\\s+[A-Za-z0-9\\-._~+/]+=*"
    );

    private static final Pattern JWT_PATTERN = Pattern.compile(
            "\\beyJ[A-Za-z0-9_-]{5,}\\.[A-Za-z0-9_-]{5,}\\.[A-Za-z0-9_-]{5,}\\b"
    );

    private static final Pattern PREFIXED_KEY_PATTERN = Pattern.compile(
            "\\b(?:sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,})\\b"
    );

    private static final Pattern SECRET_KV_PATTERN = Pattern.compile(
            "(?i)\\b(api[-_]?key|password|passwd|pwd|secret|client[-_]?secret|access[-_]?token|auth[-_]?token|private[-_]?key)\\s*([:=])\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s,;]+)"
    );

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b"
    );

    private static final Pattern IPV4_PATTERN = Pattern.compile(
            "\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b"
    );

    public String redact(String input) {
        if (input == null || input.isEmpty()) {
            return input;
        }

        String sanitized = BEARER_TOKEN_PATTERN.matcher(input).replaceAll("[REDACTED_TOKEN]");
        sanitized = JWT_PATTERN.matcher(sanitized).replaceAll("[REDACTED_TOKEN]");
        sanitized = PREFIXED_KEY_PATTERN.matcher(sanitized).replaceAll("[REDACTED_SECRET]");
        sanitized = SECRET_KV_PATTERN.matcher(sanitized).replaceAll("$1$2[REDACTED_SECRET]");
        sanitized = EMAIL_PATTERN.matcher(sanitized).replaceAll("[REDACTED_EMAIL]");
        sanitized = IPV4_PATTERN.matcher(sanitized).replaceAll("[REDACTED_IP]");
        return sanitized;
    }
}
