# Rules — Configurable Booking Engine

1. **De-Identification & Domain Agnosticism:** Never hardcode client names, specific business branding, fixed currencies, or hardcoded exercise/service enums. All domain specifics belong in `.properties` presets or Settings state.
2. **Zero External Java Dependencies:** Keep the Java backend buildable using only JDK 17+ (`javac --release 17`) and the existing JUnit 4 jars in `lib/`.
3. **Single Source of Business Rules:** Keep frontend `LocalBookingClient` and backend `BookingManager` + `ReportService` aligned on conflict, capacity, and `COMPLETED`-only revenue rules.
4. **Repository Hygiene:** Keep `out/`, `dist/`, `data/`, `web/node_modules/`, `web/dist/`, and `web/.env` gitignored.
5. **Verification Gate:** Before committing, verify:
   - `powershell -ExecutionPolicy Bypass -File scripts\build.ps1` passes all JUnit 4 tests and builds `dist\booking-engine.jar`.
   - `cd web && npm run build` passes `tsc --noEmit` and Vite bundling cleanly.
