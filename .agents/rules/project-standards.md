# IncidentIQ Project Standards

All code across the `incidentiq` repository must strictly adhere to the following architectural, implementation, and design standards.

## Backend (`backend/`)

- **Stack & Versions**: Java 21, Maven, Spring Boot 4.2.0, and Spring AI 2.1.0 GA.
- **Spring AI Usage**: Use Spring AI's fluent `ChatClient` API, `@Tool` annotations, `CallAdvisor`, and `VectorStore`. Never use deprecated Spring AI APIs.
- **Dependency Injection**: Always use constructor injection; never use `@Autowired` on fields.
- **DTOs & Persistence Boundaries**: Use Java `record` classes for all request/response DTOs. Never return JPA `@Entity` objects from controllers.
- **Error Handling**: Return RFC-7807 `ProblemDetail` for all API errors via `@RestControllerAdvice`.
- **Secrets & Configuration**: Never hardcode secrets or API keys; always read from environment variables or `.env`.

## Frontend (`frontend/`)

- **Stack & Libraries**: React 19 + TypeScript + Vite + Tailwind CSS + shadcn/ui (Radix UI primitives) + Framer Motion (`motion`) + Lucide React + Recharts.
- **Strict Visual Direction**:
  - Do NOT use generic dark-and-blue developer dashboards.
  - Use a warm, airy, editorial light theme:
    - Background: warm off-white / alabaster (`#FAF9F6`)
    - Elevated surfaces: pure white (`#FFFFFF`) with subtle hairline borders (`#E7E5E4`)
    - Primary text: deep charcoal ink (`#18181B`)
    - Secondary text: muted stone (`#57534E`)
    - Accents: purposeful emerald, amber, and coral accents reserved for severity and live status.
- **UX, Motion & Typography**:
  - Smooth page/tab transitions, staggered list entrances, interactive slide-over detail drawers, skeleton loaders, and toast notifications.
  - Crisp typography using `Plus Jakarta Sans` / `Inter` for UI and `JetBrains Mono` for logs.
