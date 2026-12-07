# Configurable Booking Engine

A config-driven Java 17 booking and scheduling engine paired with a modern React + TypeScript + Vite web dashboard, zero-dependency REST API, JSON state persistence, Swing desktop mode, and headless CLI reporting.

## Key Features

- **Dual-Mode Frontend (`web/`):** Built with React 19, TypeScript, Tailwind CSS v4, and Vite. Runs offline/on **Vercel** with a `localStorage` booking engine (`Demo mode · Local`), or connects to the Java 17 REST API (`API mode · Java`) by setting `VITE_API_BASE_URL`.
- **Config-Driven Domain:** Business name, currency symbol, capacity, schedule weeks, period length, days, slots, and offerings can be customized live in the **Settings** UI or loaded from `.properties` files ([studio.properties](config/studio.properties), [tutoring.properties](config/tutoring.properties)).
- **Booking & Conflict Engine:** Enforces session capacity limits, prevents duplicate active bookings, and blocks `(week, day, slot)` time conflicts.
- **In-Place Reservation Updates & Feedback:** Swap sessions while preserving Reservation IDs, cancel to release spots, or mark attendance with 1–5 star ratings and reviews.
- **Centralized Reporting:** Computes per-period attendance, average ratings, offering revenue breakdown, and top revenue offering strictly from `COMPLETED` reservations, with CSV export in the web UI and headless `--report` CLI output.

## Architecture & Docs

- [architecture.md](architecture.md) — Java + React dual-mode architecture, package breakdown, and REST API endpoints
- [design.md](design.md) — Domain invariants, JSON persistence, and dual-mode adapter design
- [rule.md](rule.md) — Engineering, de-identification, and verification rules
- [phase_talk.md](phase_talk.md) — Phase history and roadmap
- [memory.md](memory.md) — Verified baseline and quick commands

## Local Development

### 1. Build & Run Java Backend (`--serve` default)

Requires JDK 17+ (`javac --release 17`).

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build.ps1
java -jar dist\booking-engine.jar --serve --port 8080
```

Other CLI modes:
- **Headless reports:** `java -jar dist\booking-engine.jar --config config\tutoring.properties --report 1`
- **Desktop Swing UI:** `java -jar dist\booking-engine.jar --swing --config config\studio.properties`

### 2. Run Web UI (`web/`)

Requires Node.js 20+.

```bash
cd web
npm install
npm run dev
```

To connect the Vite dev server to the Java REST API, copy `web/.env.example` to `web/.env` and set `VITE_API_BASE_URL=http://localhost:8080`. Leaving it blank runs the standalone browser engine persisted in `localStorage`.

## Deploy to Vercel

The repository includes [vercel.json](vercel.json), configured for zero-setup static deployment:
- **Install command:** `cd web && npm install`
- **Build command:** `cd web && npm run build`
- **Output directory:** `web/dist`

Import this repository into Vercel and deploy directly — no environment variables or external database required.

## Roadmap

- Swap JSON snapshot storage (`StateStore`) for an optional SQLite repository driver.
- Connect the `/api/v1/*` endpoints as callable tools for `ai-call-agent` to support phone-based booking and rescheduling.
