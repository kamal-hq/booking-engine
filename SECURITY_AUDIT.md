# Security & Compliance Audit — `booking-engine`

**Audit Date:** 2026-12-14  
**Branch:** `security-compliance-audit`  
**Owner Context Check:** No authentication, no Supabase or external SQL database; client state lives in browser `localStorage` (static Vercel mode) or optional local `data/state.json` via the Java 17 HTTP API.

---

## 1. Executive Summary
**Overall Risk Rating:** **LOW**

`booking-engine` is a scheduling and capacity-management web app with a zero-dependency Java 17 REST server (`com.sun.net.httpserver.HttpServer`) and a React + TypeScript Vite frontend (`web/`). It contains no user authentication, no external database, no payment integration, and zero hardcoded secrets in the working tree or git history.

**Top 5 Priorities:**
1. **Deploy with `web/vercel.json`:** Fixed the Vercel `cd web && npm install` Root Directory mismatch so deployments build cleanly whether Vercel Root Directory is `web` or `.`.
2. **Apply Security Headers:** Added `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and strict `Content-Security-Policy` in `web/vercel.json`, `vercel.json`, and `BookingApiServer.java`.
3. **Restrict CORS & Add Auth if Self-Hosting Java API Publicly:** Set `BOOKING_CORS_ORIGIN` and place a reverse proxy with authentication in front of port `8080` before exposing `booking-engine.jar` on the public internet.
4. **Update `[CONTACT_EMAIL]` Placeholder:** Replace `[CONTACT_EMAIL]` in `web/src/components/LegalModal.tsx` with your preferred contact email before sharing publicly.
5. **Merge & Deploy on Vercel:** Merge `security-compliance-audit` -> `main` and redeploy.

---

## 2. Feature Map & Phase Execution

| Feature | Present | Evidence | Phase Status |
| :--- | :---: | :--- | :--- |
| Framework & Hosting | Yes | Java 17 (`src/bookingengine/`), React + Vite (`web/`), Vercel (`web/vercel.json`, `vercel.json`) | **Phase 0/1 Ran** |
| User Login / Auth / OAuth | No | Zero login/session/JWT/OAuth flows | **Phase 2 Skipped** (auth not present) |
| Database (Supabase / SQL) | No | Browser `localStorage` (`web/src/api/localEngine.ts`) + local JSON file (`StateStore.java`) | **Phase 3 Skipped** (database not present) |
| File Storage / Uploads | No | No multipart/file-upload endpoints | **Phase 4 Partially Skipped** |
| Server-Side HTTP API | Yes | `src/bookingengine/api/BookingApiServer.java` | **Phase 4 Ran** |
| External Scraping / 3rd-Party APIs | Fonts only | Google Fonts CSS (`web/src/index.css:1`) | **Phase 4 Ran** |
| Payments / Analytics | No | No payment processors or tracking SDKs | **Skipped** |
| Legal / Compliance UI | Yes | `web/src/components/LegalModal.tsx`, `web/src/App.tsx` | **Phase 5 Ran** |

**Personal Data Map:** Demo/user-entered member names, emails, phone numbers, custom business configs, and reservations are stored exclusively on the user's device (`localStorage` keys `booking_engine_state_v1`, `booking_engine_custom_businesses_v1`, `booking_engine_workspaces_v1`) or locally in `data/state.json` when running the standalone Java server. No external backend receives this data.

---

## 3. Findings Table

| ID | Severity | Location | Issue | Status | How to Verify |
| :--- | :--- | :--- | :--- | :--- | :--- |
| BE-01 | High (Build) | `vercel.json`, `web/vercel.json` | Root `vercel.json` ran `cd web` while Vercel Root Directory was already `web`, failing every build. | **Fixed** | Added `web/vercel.json` with `npm install` / `npm run build` / `dist`; run `cd web && npm run build`. |
| BE-02 | Medium | `src/bookingengine/api/BookingApiServer.java:272-279` | `loadPreset(name)` resolved `Path.of("config", key + ".properties")` without validating preset characters or normalized directory prefix. | **Fixed** | Enforced `^[a-z0-9_-]+$` regex and `.startsWith(CONFIG_DIR)`. Re-run `.\scripts\build.ps1`. |
| BE-03 | Medium | `src/bookingengine/api/BookingApiServer.java:468-474` | `readJsonObject` called `in.readAllBytes()` with no size ceiling, risking memory exhaustion on oversized bodies. | **Fixed** | Capped body reads at `1 MiB` (`MAX_BODY_BYTES = 1_048_576`). |
| BE-04 | Low | `src/bookingengine/api/BookingApiServer.java:86-88` | Unexpected 500 catch block exposed `e.getMessage()` directly to callers. | **Fixed** | Now returns generic `"Internal server error"`. |
| BE-05 | Medium | `web/vercel.json`, `BookingApiServer.java:502` | Missing HTTP security headers (`CSP`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `HSTS`). | **Fixed** | Inspect headers in `web/vercel.json` and live response headers on Vercel. |
| BE-06 | Low | `BookingApiServer.java:509` | Default `Access-Control-Allow-Origin: *` on local Java API if exposed beyond localhost. | **Configurable / Documented** | Added optional `BOOKING_CORS_ORIGIN` env var check while keeping `*` default for local mode. |
| BE-07 | Low | `web/src/components/LegalModal.tsx` | Missing Privacy Policy, Terms of Service, and clear-data UI. | **Fixed** | Open `Privacy · Terms` in sidebar footer; test **Clear All Local Data**. |

**Dependency Audit (`npm audit`):** `0` vulnerabilities across production and dev dependencies (`booking-engine/web`).  
**Secrets Scan:** Working tree and full git history contain `0` real secrets (`.gitignore` excludes `.env*`; only `web/.env.example` was committed).

---

## 4. Commits Made (`security-compliance-audit`)
1. `fix: add web/vercel.json and HTTP security headers`
2. `fix(security): harden BookingApiServer path validation, body size cap, error handling, and headers`
3. `feat(compliance): add Privacy Policy, Terms of Service, and local data deletion modal`
4. `docs(security): add SECURITY_AUDIT.md compliance report`

---

## 5. Manual Actions Required
1. Replace `[CONTACT_EMAIL]` in `web/src/components/LegalModal.tsx` with your contact email (lines 58 & 79).
2. If you ever host the Java API publicly (outside localhost demo mode): set environment variable `BOOKING_CORS_ORIGIN=https://<your-vercel-domain>` and place it behind HTTPS + authentication.
3. Merge `security-compliance-audit` into `main`, push to GitHub, and redeploy on Vercel.

---

## 6. Shared-Database Notes
Not applicable — no shared database exists.

---

## 7. Items Deliberately Not Changed
- **No login/auth added:** Per Skip Rule, did not invent authentication or replace the zero-backend static demo mode (`LocalStorageBookingClient`), keeping the Vercel deployment working cleanly out of the box.
- **CORS default kept `*` when `BOOKING_CORS_ORIGIN` is unset:** Preserves seamless local Vite (`5173`) <-> Java (`8080`) workflow and `BookingApiServerTest` without breaking existing behavior.

---

## 8. Remaining Risks & 30-Day Follow-Up
- **Hosted Persistence:** The static Vercel deployment stores custom businesses and bookings per browser (`localStorage`). If you later want shared multi-device persistence, deploy the Java API on a host with TLS + auth and configure `VITE_API_BASE_URL` on Vercel.
- **30-Day Check:** Run `npm audit` monthly in `web/` and review Dependabot alerts on GitHub.
