package com.incidentiq;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.util.TimeZone;

@SpringBootApplication
public class IncidentIqApplication {

    static {
        // Normalize legacy Windows timezone IDs (e.g. Asia/Calcutta) rejected by PostgreSQL 16.
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
    }

    public static void main(String[] args) {
        SpringApplication.run(IncidentIqApplication.class, args);
    }
}
