# Architecture — Configurable Booking Engine

The booking engine pairs a zero-dependency Java 17 backend (REST API, JSON persistence, headless CLI, optional Swing UI) with a React + TypeScript + Vite web frontend deployable directly to Vercel.

```mermaid
flowchart LR
    Web["React + TS + Vite UI (web/)"] --> Adapter["BookingApiClient (web/src/api/client.ts)"]
    Adapter -->|"Vercel / No API URL"| Local["LocalBookingClient (localStorage)"]
    Adapter -->|"VITE_API_BASE_URL set"| Http["HttpBookingClient (/api/v1/*)"]
    Http --> Server["BookingApiServer (JDK HttpServer)"]
    Server --> Manager["BookingManager"]
    Server --> Reports["ReportService"]
    Server --> Store["StateStore + JsonCodec (data/state.json)"]
    Main["bookingengine.Main"] -->|"--serve (default)"| Server
    Main -->|"--report N"| Reports
    Main -->|"--swing"| Swing["BookingApp (Swing)"]
```

## Backend Packages (`src/bookingengine/`)

- **`bookingengine.config` (`BookingConfig`)**: Immutable configuration object with Builder API and UTF-8 `.properties` loader.
- **`bookingengine.model` (`Member`, `Offering`, `Session`, `Reservation`, `ReservationStatus`, `Feedback`)**: Domain entities and enums.
- **`bookingengine.core` (`BookingManager`, `BookingException`, `ReportService`, `SessionReportRow`)**: Facade for booking operations, conflict checking, live config updates, and centralized reporting.
- **`bookingengine.persistence` (`JsonCodec`, `StateStore`)**: Zero-dependency JSON serializer/parser and atomic state snapshot persistence (`data/state.json`).
- **`bookingengine.api` (`BookingApiServer`)**: Built-in `com.sun.net.httpserver.HttpServer` exposing `/api/v1/*` endpoints with CORS and static asset serving for `web/dist`.
- **`bookingengine.ui` (`BookingApp`)**: Optional Java Swing `CardLayout` desktop UI (`--swing`).
- **`bookingengine.Main`**: CLI dispatcher supporting `--serve`, `--report`, `--swing`, `--config`, `--port`, `--data`, and `--static`.

## REST API Contract (`/api/v1`)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Server health check |
| `GET` | `/api/v1/state` | Full bootstrap snapshot (`config`, `members`, `sessions`, `reservations`) |
| `GET` / `PUT` | `/api/v1/config` | Read or apply live business configuration |
| `POST` | `/api/v1/presets/{name}` | Switch preset (`studio` or `tutoring`) with seeded demo data |
| `POST` | `/api/v1/reset` | Reset demo data for active preset |
| `GET` / `POST` | `/api/v1/members` | List or create members |
| `PUT` | `/api/v1/members/{id}` | Update member details |
| `GET` | `/api/v1/sessions` | Query sessions (`week`, `day`, `offering`, `availableOnly`) |
| `GET` / `POST` | `/api/v1/reservations` | Query reservations (`status`, `memberId`) or book a session |
| `PATCH` | `/api/v1/reservations/{id}/change` | Swap session while preserving Reservation ID |
| `POST` | `/api/v1/reservations/{id}/cancel` | Cancel reservation and release seat |
| `POST` | `/api/v1/reservations/{id}/attend` | Mark `COMPLETED` and record 1–5 rating + review |
| `GET` | `/api/v1/reports?period=N` | Period attendance, offering revenue, and top offering |
