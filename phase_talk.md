# Phase Talk & Roadmap — Configurable Booking Engine

## Phase History

- **Phase 1 — Config-Driven Core & UI (Done)**
  - Extracted domain rules into immutable `BookingConfig` and `.properties` presets (`studio.properties`, `tutoring.properties`).
  - Centralized reporting in `ReportService` and added headless `--report <period>` CLI mode.
  - Added cross-platform build scripts (`scripts/build.ps1`, `scripts/build.sh`) and initial JUnit 4 suite.

- **Phase 2 — Web Dashboard, REST API & Persistence (Done)**
  - Integrated Figma React + TypeScript + Vite editorial UI into `web/` with Vercel config (`vercel.json`).
  - Implemented dual-mode `BookingApiClient` (`LocalBookingClient` for Vercel + `HttpBookingClient` for Java REST API).
  - Built zero-dependency JDK `HttpServer` REST API (`BookingApiServer`) and atomic JSON persistence (`JsonCodec`, `StateStore`).
  - Expanded JUnit 4 tests covering JSON codec, persistence round-trips, and live HTTP API endpoints.

## Upcoming Phases

- **Phase 3 — Database Driver & Voice Agent Integration (Next)**
  - Add an optional SQLite persistence backend alongside `StateStore`.
  - Expose `booking-engine` REST endpoints as callable tools for `ai-call-agent` to support phone-based booking, rescheduling, and cancellation.

- **Phase 4 — Authentication & Multi-Tenant Workspaces (Future)**
  - Add staff/member role authentication and shareable booking links per business workspace.

## Open Discussion Topics

- Defining the exact JSON tool schemas between `ai-call-agent` and `/api/v1/sessions` + `/api/v1/reservations`.
- Deciding whether to host a lightweight cloud instance of the Java API (Render/Railway/Fly.io) alongside the Vercel frontend.
