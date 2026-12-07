# Design — Configurable Booking Engine

## Dual-Mode Frontend Adapter (`web/src/api/`)

- The React UI communicates exclusively through the `BookingApiClient` interface (`web/src/api/localEngine.ts` / `client.ts`).
- **Vercel / Standalone Mode (`LocalBookingClient`):** Mirrors Java `BookingManager` and `ReportService` business rules in TypeScript and persists state in `localStorage` (`booking_engine_state_v1`). Visitors on Vercel get an interactive demo with zero server setup.
- **Connected API Mode (`HttpBookingClient`):** Enabled automatically when `VITE_API_BASE_URL` is configured, forwarding all mutations and report queries to `BookingApiServer`.

## Business Invariants

- **O(1) Lookups:** Members, sessions, and reservations are indexed in `LinkedHashMap` collections keyed by uppercase IDs.
- **Capacity & Conflict Checks:** Rejects booking or swapping into a full session (`409 Conflict` in REST API), rejects duplicate active bookings of the same session ID, and blocks `(week, day, slot)` overlaps across active reservations.
- **In-Place Swap (`change`):** Preserves Reservation ID (`R-1000`+), frees the old session's seat, reserves the new session's seat, and excludes the modified reservation from conflict checks.
- **Live Reconfiguration (`applyConfig`):** Metadata, capacity, and offering price changes update active sessions in place; schedule grid dimension changes (`totalWeeks`, `days`, `slots`, or removed offerings) cleanly regenerate sessions.

## Zero-Dependency JSON Persistence & Reporting

- `JsonCodec` parses and serializes JSON natively in pure Java (`--release 17`) with no third-party JARs.
- `StateStore` writes snapshots atomically via a `.tmp` sibling file before moving to `data/state.json`.
- `ReportService` (Java) and `computePeriodReport` (TypeScript) calculate attendance and offering revenue strictly from `COMPLETED` reservations.
