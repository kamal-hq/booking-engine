# Project Memory — Configurable Booking Engine

## Current State

- **Standalone Repository:** Initialized on branch `main` (ready for initial commit once verification completes).
- **Verified Baseline (Backend):**
  - `powershell -ExecutionPolicy Bypass -File scripts\build.ps1` → `OK (23 tests)` (`BookingConfigTest`, `BookingManagerTest`, `ReportServiceTest`, `JsonCodecTest`, `StateStoreTest`, `BookingApiServerTest`), packaged `dist/booking-engine.jar`.
  - Zero-dependency REST API (`BookingApiServer`) and atomic JSON persistence (`StateStore`, `JsonCodec`).
- **Frontend (`web/`):**
  - React 19 + TypeScript + Vite editorial UI migrated from Figma export into `booking-engine/web/`, wired to dual-mode `BookingApiClient` (`LocalBookingClient` for Vercel + `HttpBookingClient` for Java REST API) and configured with `vercel.json`.

## Key Decisions Recorded

- Added `LocalBookingClient` (`localStorage`) alongside `HttpBookingClient` so the Vercel deployment works immediately as an interactive demo while keeping the Java 17 REST API as the primary backend.
- Kept Java Swing (`--swing`) and headless CLI reporting (`--report <period>`) alongside the new default `--serve` REST + static server mode.
- Used `--release 17` with JDK 25 installed locally.

## Quick Commands

```powershell
# Build & test Java backend
powershell -ExecutionPolicy Bypass -File scripts\build.ps1

# Run Java REST API + static UI server
java -jar dist\booking-engine.jar --serve --port 8080

# Headless CLI reports
java -jar dist\booking-engine.jar --config config\tutoring.properties --report 1
java -jar dist\booking-engine.jar --config config\studio.properties --report 2

# Web dev server
cd web
npm run dev
```
