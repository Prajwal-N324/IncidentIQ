# IncidentIQ — AI-Powered Production Incident Triage & Runbook Engine

On-call engineers face intense alert fatigue when sifting through noisy stack traces during outages, while pasting raw production logs into generic LLMs risks leaking customer emails, internal IPs, Bearer JWTs, and API secrets. **IncidentIQ** solves both problems by intercepting every outgoing prompt with a deterministic Spring AI `CallAdvisor` PII redaction guardrail, retrieving grounded team runbooks from PostgreSQL `pgvector`, and invoking live database `@Tool` context to produce structured `P1`–`P4` remediation plans inside a calm editorial web workbench.

---

## Live Deployment

- **Frontend (Vercel):** https://incident-iq-dun.vercel.app
- **Backend Health Check (Render):** https://incidentiq-backend-wr50.onrender.com/api/health
- **Backend API Base URL (Render):** https://incidentiq-backend-wr50.onrender.com

---

## Architecture

```text
+------------------------+
|  React 19 Editorial UI |  (Overview Analytics · Triage Console · RAG Explorer)
+-----------+------------+
            | HTTP + Bearer JWT
            v
+-----------+------------+
|   Spring Boot 4.2.0    |  (Stateless JWT · Role-Based Access Control · RFC-7807)
+-----------+------------+
            |
            v
+-----------+------------+
|  PiiRedactionAdvisor   |  (Spring AI CallAdvisor · Masks Email/IPv4/JWT/Secrets)
+-----------+------------+
            | Sanitized Prompt
            v
+-----------+------------+
| Spring AI 2.1 ChatClient| (pgvector Top-4 RAG + @Tool DB Context + Java record Output)
+-----------+------------+
            | JDBC / HNSW Cosine Search / Micrometer Telemetry
            v
+-----------+------------+
|     PostgreSQL 16      |  (pgvector HNSW 768-dim · Flyway V1__init.sql · JSONB Reports)
+------------------------+
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot `4.2.0`, Spring AI `2.1.0`, Spring Security + JJWT `0.13.0`, Spring Data JPA, Flyway, Micrometer / Actuator |
| **Database & Vector Store** | PostgreSQL 16 + `pgvector` (`HNSW` index, `COSINE_DISTANCE`, `768` dimensions) |
| **Testing & Coverage** | JUnit 5, Mockito, Testcontainers (`pgvector/pgvector:pg16`), JaCoCo `0.8.14` |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Recharts, Lucide React, Sonner |

---

## Verified Engineering Metrics

- **Test Suite**: `8/8` automated unit and Testcontainers (`pgvector/pgvector:pg16`) integration tests passing (`PiiRedactionServiceTest`, `JwtServiceTest`, `RunbookServiceTest`, `TriageServiceTest`, `IncidentIqIntegrationTest`).
- **Code Coverage (JaCoCo `0.8.14`)**: `68.35%` instruction coverage (`1872/2739`), `67.69%` line coverage (`442/653`), and `87.80%` class coverage (`36/41`).
- **PII & Secret Guardrail**: `100%` PII redaction unit-test pass rate masking emails (`[REDACTED_EMAIL]`), IPv4 addresses (`[REDACTED_IP]`), Bearer/JWT tokens (`[REDACTED_TOKEN]`), and API keys/passwords (`[REDACTED_SECRET]`).
- **API & Output Contracts**: Strict RFC-7807 `ProblemDetail` error handling via `@RestControllerAdvice` and `100%` typed Java `record` DTOs & structured AI outputs (`AiTriageOutput`).

---

## REST API Reference

| Method | Endpoint | Description | Required Roles |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a user and return JWT | Public (`permitAll`) |
| `POST` | `/api/auth/login` | Authenticate credentials and return JWT | Public (`permitAll`) |
| `POST` | `/api/incidents` | Report a new production incident (`OPEN`) | `ADMIN`, `ON_CALL_ENGINEER` |
| `GET` | `/api/incidents` | Paginated incidents (`serviceName`, `status` filters) | `ADMIN`, `ON_CALL_ENGINEER`, `VIEWER` |
| `GET` | `/api/incidents/{id}` | Incident detail, sanitized log & triage report | `ADMIN`, `ON_CALL_ENGINEER`, `VIEWER` |
| `POST` | `/api/incidents/{id}/triage` | Redact PII, run pgvector RAG + tools, persist report | `ADMIN`, `ON_CALL_ENGINEER` |
| `PATCH` | `/api/incidents/{id}/resolve` | Mark an incident as `RESOLVED` | `ADMIN`, `ON_CALL_ENGINEER` |
| `POST` | `/api/runbooks` | Persist runbook & index token chunks into `pgvector` | `ADMIN`, `ON_CALL_ENGINEER` |
| `GET` | `/api/runbooks` | List all runbooks ordered by newest | `ADMIN`, `ON_CALL_ENGINEER` |
| `GET` | `/api/runbooks/search` | Cosine-similarity chunk search (`query`, `topK`) | `ADMIN`, `ON_CALL_ENGINEER` |
| `GET` | `/api/dashboard/summary` | Live counts, severity breakdown & avg latency | `ADMIN`, `ON_CALL_ENGINEER`, `VIEWER` |
| `GET` | `/actuator/health` | Application & database liveness/readiness | Public (`permitAll`) |

---

## Quick Start (Local Setup)

### 1. Start PostgreSQL + `pgvector`
```powershell
docker compose up -d
```

### 2. Run the Spring Boot Backend (`backend/`)
Set your Gemini OpenAI-compatible API key (`AI_API_KEY`) and enable initial runbook seeding (`SEED_RUNBOOKS=true`):
```powershell
cd backend
$env:AI_API_KEY = "your-gemini-api-key"
$env:SEED_RUNBOOKS = "true"
.\mvnw.cmd spring-boot:run
```
> If `JAVA_HOME` is not set in your Windows shell, derive it first:  
> `$env:JAVA_HOME = Split-Path (Split-Path (Get-Command java).Source -Parent) -Parent`

### 3. Run the React Editorial Frontend (`frontend/`)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`, register as an `ON_CALL_ENGINEER`, submit one of the built-in sample stack traces containing dummy PII, and trigger **Run AI Triage**.
