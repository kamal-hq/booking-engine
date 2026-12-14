package bookingengine.api;

import bookingengine.config.BookingConfig;
import bookingengine.core.BookingException;
import bookingengine.core.BookingManager;
import bookingengine.core.ReportService;
import bookingengine.core.SessionReportRow;
import bookingengine.model.*;
import bookingengine.persistence.JsonCodec;
import bookingengine.persistence.StateStore;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.Executors;

/**
 * Zero-dependency REST API and static asset server built on JDK HttpServer.
 */
public class BookingApiServer {
    private static final int MAX_BODY_BYTES = 1_048_576;
    private static final Path CONFIG_DIR = Path.of("config").toAbsolutePath().normalize();

    private final BookingManager manager;
    private final Path statePath;
    private final Path staticDir;
    private final BookingConfig initialPresetConfig;
    private HttpServer server;

    public BookingApiServer(BookingManager manager, Path statePath, Path staticDir) {
        this.manager = Objects.requireNonNull(manager, "BookingManager is required");
        this.statePath = statePath;
        this.staticDir = staticDir;
        this.initialPresetConfig = manager.getConfig();
    }

    public synchronized int start(int port) throws IOException {
        if (server != null) {
            return server.getAddress().getPort();
        }
        server = HttpServer.create(new InetSocketAddress(port), 0);
        server.setExecutor(Executors.newFixedThreadPool(4));
        server.createContext("/", this::handleRequest);
        server.start();
        return server.getAddress().getPort();
    }

    public synchronized void stop() {
        if (server != null) {
            server.stop(0);
            server = null;
        }
    }

    public int getPort() {
        return server == null ? -1 : server.getAddress().getPort();
    }

    private void handleRequest(HttpExchange exchange) throws IOException {
        try {
            addSecurityHeaders(exchange.getResponseHeaders());
            addCorsHeaders(exchange.getResponseHeaders());
            String method = exchange.getRequestMethod().toUpperCase(Locale.ROOT);
            if ("OPTIONS".equals(method)) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            String rawPath = exchange.getRequestURI().getPath();
            String query = exchange.getRequestURI().getRawQuery();

            if (rawPath.startsWith("/api/")) {
                handleApi(exchange, method, rawPath, parseQuery(query));
            } else {
                handleStatic(exchange, rawPath);
            }
        } catch (BookingException e) {
            sendJson(exchange, 409, Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            sendJson(exchange, 400, Map.of("error", e.getMessage()));
        } catch (Exception e) {
            sendJson(exchange, 500, Map.of("error", "Internal server error"));
        } finally {
            exchange.close();
        }
    }

    private void handleApi(HttpExchange exchange, String method, String path, Map<String, String> query)
            throws IOException, BookingException {
        if ("GET".equals(method) && "/api/v1/health".equals(path)) {
            sendJson(exchange, 200, Map.of("status", "ok"));
            return;
        }
        if ("GET".equals(method) && "/api/v1/state".equals(path)) {
            synchronized (manager) {
                sendJson(exchange, 200, snapshotMap());
            }
            return;
        }
        if ("GET".equals(method) && "/api/v1/config".equals(path)) {
            synchronized (manager) {
                sendJson(exchange, 200, StateStore.configToMap(manager.getConfig()));
            }
            return;
        }
        if ("PUT".equals(method) && "/api/v1/config".equals(path)) {
            Map<String, Object> body = readJsonObject(exchange);
            BookingConfig next = StateStore.mapToConfig(body);
            synchronized (manager) {
                manager.applyConfig(next);
                persistIfConfigured();
                sendJson(exchange, 200, snapshotMap());
            }
            return;
        }
        if ("POST".equals(method) && path.startsWith("/api/v1/presets/")) {
            String name = path.substring("/api/v1/presets/".length());
            BookingConfig presetCfg = loadPreset(name);
            synchronized (manager) {
                manager.resetWithConfig(presetCfg);
                persistIfConfigured();
                sendJson(exchange, 200, snapshotMap());
            }
            return;
        }
        if ("POST".equals(method) && "/api/v1/reset".equals(path)) {
            synchronized (manager) {
                String id = manager.getConfig().getPresetId();
                BookingConfig cfg = ("studio".equals(id) || "tutoring".equals(id))
                        ? loadPreset(id)
                        : initialPresetConfig.toBuilder().seedDemoData(true).build();
                manager.resetWithConfig(cfg);
                persistIfConfigured();
                sendJson(exchange, 200, snapshotMap());
            }
            return;
        }
        if ("GET".equals(method) && "/api/v1/members".equals(path)) {
            synchronized (manager) {
                sendJson(exchange, 200, membersList());
            }
            return;
        }
        if ("POST".equals(method) && "/api/v1/members".equals(path)) {
            Map<String, Object> body = readJsonObject(exchange);
            String name = requiredStr(body, "name");
            String email = optionalStr(body, "email");
            String phone = optionalStr(body, "phone");
            synchronized (manager) {
                Member created = manager.addMember(name, email, phone);
                persistIfConfigured();
                sendJson(exchange, 201, memberMap(created));
            }
            return;
        }
        if ("PUT".equals(method) && path.startsWith("/api/v1/members/")) {
            String memberId = path.substring("/api/v1/members/".length());
            Map<String, Object> body = readJsonObject(exchange);
            String name = requiredStr(body, "name");
            String email = optionalStr(body, "email");
            String phone = optionalStr(body, "phone");
            synchronized (manager) {
                manager.updateMember(memberId, name, email, phone);
                persistIfConfigured();
                sendJson(exchange, 200, snapshotMap());
            }
            return;
        }
        if ("GET".equals(method) && "/api/v1/sessions".equals(path)) {
            synchronized (manager) {
                sendJson(exchange, 200, filteredSessions(query));
            }
            return;
        }
        if ("GET".equals(method) && "/api/v1/reservations".equals(path)) {
            synchronized (manager) {
                sendJson(exchange, 200, filteredReservations(query));
            }
            return;
        }
        if ("POST".equals(method) && "/api/v1/reservations".equals(path)) {
            Map<String, Object> body = readJsonObject(exchange);
            String memberId = requiredStr(body, "memberId");
            String sessionId = requiredStr(body, "sessionId");
            synchronized (manager) {
                Member member = manager.getMember(memberId);
                if (member == null) throw new IllegalArgumentException("Member not found: " + memberId);
                Session session = manager.getSession(sessionId);
                if (session == null) throw new IllegalArgumentException("Session not found: " + sessionId);
                manager.book(member, session);
                persistIfConfigured();
                sendJson(exchange, 201, snapshotMap());
            }
            return;
        }
        if ("PATCH".equals(method) && path.startsWith("/api/v1/reservations/") && path.endsWith("/change")) {
            String resId = extractMiddleSegment(path, "/api/v1/reservations/", "/change");
            Map<String, Object> body = readJsonObject(exchange);
            String newSessionId = requiredStr(body, "sessionId");
            synchronized (manager) {
                Session newSession = manager.getSession(newSessionId);
                if (newSession == null) throw new IllegalArgumentException("Session not found: " + newSessionId);
                manager.change(resId, newSession);
                persistIfConfigured();
                sendJson(exchange, 200, snapshotMap());
            }
            return;
        }
        if ("POST".equals(method) && path.startsWith("/api/v1/reservations/") && path.endsWith("/cancel")) {
            String resId = extractMiddleSegment(path, "/api/v1/reservations/", "/cancel");
            synchronized (manager) {
                manager.cancel(resId);
                persistIfConfigured();
                sendJson(exchange, 200, snapshotMap());
            }
            return;
        }
        if ("POST".equals(method) && path.startsWith("/api/v1/reservations/") && path.endsWith("/attend")) {
            String resId = extractMiddleSegment(path, "/api/v1/reservations/", "/attend");
            Map<String, Object> body = readJsonObject(exchange);
            if (!body.containsKey("rating") || !(body.get("rating") instanceof Number)) {
                throw new IllegalArgumentException("Numeric rating (1-5) is required.");
            }
            int rating = ((Number) body.get("rating")).intValue();
            String review = optionalStr(body, "review");
            synchronized (manager) {
                manager.markAttended(resId, rating, review);
                persistIfConfigured();
                sendJson(exchange, 200, snapshotMap());
            }
            return;
        }
        if ("GET".equals(method) && "/api/v1/reports".equals(path)) {
            int period = query.containsKey("period") ? Integer.parseInt(query.get("period")) : 1;
            synchronized (manager) {
                sendJson(exchange, 200, reportMap(period));
            }
            return;
        }

        sendJson(exchange, 404, Map.of("error", "Endpoint not found: " + path));
    }

    private void handleStatic(HttpExchange exchange, String rawPath) throws IOException {
        if (staticDir == null || !Files.isDirectory(staticDir)) {
            sendJson(exchange, 404, Map.of("error", "Static frontend directory not found. Run 'npm run build' inside web/."));
            return;
        }
        String rel = rawPath.equals("/") ? "index.html" : rawPath.replaceFirst("^/+", "");
        Path resolved = staticDir.resolve(rel).normalize();
        if (!resolved.startsWith(staticDir.normalize()) || !Files.isRegularFile(resolved)) {
            resolved = staticDir.resolve("index.html");
        }
        if (!Files.isRegularFile(resolved)) {
            sendJson(exchange, 404, Map.of("error", "Not found"));
            return;
        }
        byte[] bytes = Files.readAllBytes(resolved);
        exchange.getResponseHeaders().set("Content-Type", mimeType(resolved.getFileName().toString()));
        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private BookingConfig loadPreset(String name) throws IOException {
        String key = name.trim().toLowerCase(Locale.ROOT);
        if (!key.matches("^[a-z0-9_-]+$")) {
            throw new IllegalArgumentException("Invalid preset identifier.");
        }
        Path cfgFile = CONFIG_DIR.resolve(key + ".properties").normalize();
        if (!cfgFile.startsWith(CONFIG_DIR)) {
            throw new IllegalArgumentException("Invalid preset path.");
        }
        if (Files.isRegularFile(cfgFile)) {
            return BookingConfig.load(cfgFile);
        }
        if ("studio".equals(key)) {
            return BookingConfig.defaults();
        }
        if ("tutoring".equals(key)) {
            return BookingConfig.builder()
                    .presetId("tutoring")
                    .businessName("Maple Tutoring Centre")
                    .currencySymbol("Rs ")
                    .sessionCapacity(3)
                    .totalWeeks(8)
                    .weeksPerPeriod(4)
                    .days(List.of("Monday", "Tuesday", "Wednesday", "Thursday"))
                    .slots(List.of("09:00", "11:00", "14:00", "16:00"))
                    .offerings(List.of(
                            new Offering("MATH", "Mathematics", 1500, "#FF5C35"),
                            new Offering("PHY", "Physics", 1500, "#007C83"),
                            new Offering("CODE", "Intro to Coding", 2000, "#7C5CE7")
                    ))
                    .seedDemoData(true)
                    .demoMembers(8)
                    .demoCompletedBookings(15)
                    .build();
        }
        throw new IllegalArgumentException("Unknown preset: " + name);
    }

    private void persistIfConfigured() throws IOException {
        if (statePath != null) {
            StateStore.save(statePath, manager);
        }
    }

    private Map<String, Object> snapshotMap() {
        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("config", StateStore.configToMap(manager.getConfig()));
        snap.put("members", membersList());
        snap.put("sessions", filteredSessions(Map.of()));
        snap.put("reservations", filteredReservations(Map.of()));
        return snap;
    }

    private List<Map<String, Object>> membersList() {
        List<Map<String, Object>> list = new ArrayList<>();
        for (Member m : manager.getMembers()) {
            list.add(memberMap(m));
        }
        return list;
    }

    private Map<String, Object> memberMap(Member m) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", m.getId());
        map.put("name", m.getName());
        map.put("email", m.getEmail());
        map.put("phone", m.getPhone());
        return map;
    }

    private List<Map<String, Object>> filteredSessions(Map<String, String> query) {
        List<Map<String, Object>> list = new ArrayList<>();
        Integer weekFilter = query.containsKey("week") ? Integer.parseInt(query.get("week")) : null;
        String dayFilter = query.get("day");
        String offeringFilter = query.get("offering");
        boolean availableOnly = "true".equalsIgnoreCase(query.get("availableOnly"));

        for (Session s : manager.getSessions()) {
            if (weekFilter != null && s.getWeek() != weekFilter) continue;
            if (dayFilter != null && !s.getDay().equalsIgnoreCase(dayFilter)) continue;
            if (offeringFilter != null && !s.getOffering().getCode().equalsIgnoreCase(offeringFilter)) continue;
            if (availableOnly && s.isFull()) continue;
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", s.getId());
            map.put("offeringCode", s.getOffering().getCode());
            map.put("week", s.getWeek());
            map.put("day", s.getDay());
            map.put("slot", s.getSlot());
            map.put("booked", s.getCurrentAttendees());
            map.put("capacity", s.getCapacity());
            list.add(map);
        }
        return list;
    }

    private List<Map<String, Object>> filteredReservations(Map<String, String> query) {
        Map<String, Feedback> fbByRes = new HashMap<>();
        for (Feedback fb : manager.getFeedback()) {
            fbByRes.put(fb.getReservation().getId(), fb);
        }
        String statusFilter = query.get("status");
        String memberFilter = query.get("memberId");

        List<Map<String, Object>> list = new ArrayList<>();
        for (Reservation r : manager.getReservations()) {
            if (statusFilter != null && !r.getStatus().name().equalsIgnoreCase(statusFilter)) continue;
            if (memberFilter != null && !r.getMember().getId().equalsIgnoreCase(memberFilter)) continue;
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", r.getId());
            map.put("memberId", r.getMember().getId());
            map.put("sessionId", r.getSession().getId());
            map.put("status", r.getStatus().name());
            Feedback fb = fbByRes.get(r.getId());
            if (fb != null) {
                map.put("rating", fb.getRating());
                map.put("review", fb.getComment());
            }
            list.add(map);
        }
        Collections.reverse(list);
        return list;
    }

    private Map<String, Object> reportMap(int period) {
        ReportService service = new ReportService(manager);
        BookingConfig cfg = manager.getConfig();
        List<SessionReportRow> attRows = service.attendance(period);
        Map<Offering, Double> revMap = service.revenueByOffering(period);
        Optional<Offering> top = service.topRevenueOffering(period);

        List<Map<String, Object>> rowsJson = new ArrayList<>();
        int totalAttended = 0;
        double ratingSum = 0;
        int ratingCount = 0;
        for (SessionReportRow row : attRows) {
            Session s = row.session();
            totalAttended += row.attendedCount();
            Map<String, Object> jm = new LinkedHashMap<>();
            jm.put("sessionId", s.getId());
            jm.put("offeringCode", s.getOffering().getCode());
            jm.put("offeringName", s.getOffering().getDisplayName());
            jm.put("week", s.getWeek());
            jm.put("day", s.getDay());
            jm.put("slot", s.getSlot());
            jm.put("price", s.getOffering().getPrice());
            jm.put("capacity", s.getCapacity());
            jm.put("booked", s.getCurrentAttendees());
            jm.put("attended", row.attendedCount());
            jm.put("avgRating", row.averageRating());
            rowsJson.add(jm);
        }

        for (Feedback fb : manager.getFeedback()) {
            if (fb.getReservation().getSession().getPeriod(cfg.getWeeksPerPeriod()) == period) {
                ratingSum += fb.getRating();
                ratingCount++;
            }
        }

        List<Map<String, Object>> revList = new ArrayList<>();
        Map<String, Object> topJson = null;
        double totalRevenue = 0;
        for (Map.Entry<Offering, Double> entry : revMap.entrySet()) {
            Offering o = entry.getKey();
            double rev = entry.getValue();
            totalRevenue += rev;
            int completedCount = o.getPrice() > 0 ? (int) Math.round(rev / o.getPrice()) : 0;
            Map<String, Object> rm = new LinkedHashMap<>();
            rm.put("code", o.getCode());
            rm.put("name", o.getDisplayName());
            rm.put("color", o.getColor());
            rm.put("price", o.getPrice());
            rm.put("completedCount", completedCount);
            rm.put("revenue", rev);
            revList.add(rm);
            if (top.isPresent() && top.get().equals(o)) {
                topJson = rm;
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("period", period);
        out.put("totalPeriods", cfg.periodCount());
        out.put("rows", rowsJson);
        out.put("revenueByOffering", revList);
        out.put("topOffering", topJson);
        out.put("totalRevenue", totalRevenue);
        out.put("totalAttended", totalAttended);
        out.put("overallAvgRating", ratingCount > 0 ? ratingSum / ratingCount : 0.0);
        return out;
    }

    private static String extractMiddleSegment(String path, String prefix, String suffix) {
        return path.substring(prefix.length(), path.length() - suffix.length());
    }

    private static Map<String, Object> readJsonObject(HttpExchange exchange) throws IOException {
        try (InputStream in = exchange.getRequestBody()) {
            byte[] bytes = in.readNBytes(MAX_BODY_BYTES + 1);
            if (bytes.length > MAX_BODY_BYTES) {
                throw new IllegalArgumentException("Request body too large.");
            }
            String raw = new String(bytes, StandardCharsets.UTF_8);
            if (raw.isBlank()) return Map.of();
            return JsonCodec.parseObject(raw);
        }
    }

    private static String requiredStr(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (val == null || String.valueOf(val).isBlank()) {
            throw new IllegalArgumentException("Field '" + key + "' is required.");
        }
        return String.valueOf(val);
    }

    private static String optionalStr(Map<String, Object> map, String key) {
        Object val = map.get(key);
        return val == null ? "" : String.valueOf(val);
    }

    private static Map<String, String> parseQuery(String rawQuery) {
        Map<String, String> map = new HashMap<>();
        if (rawQuery == null || rawQuery.isBlank()) return map;
        for (String pair : rawQuery.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0) {
                String k = URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8);
                String v = URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8);
                map.put(k, v);
            }
        }
        return map;
    }

    private static void addSecurityHeaders(Headers headers) {
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("X-Frame-Options", "DENY");
        headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
        headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    }

    private static void addCorsHeaders(Headers headers) {
        String allowedOrigin = System.getenv("BOOKING_CORS_ORIGIN");
        String origin = (allowedOrigin == null || allowedOrigin.isBlank()) ? "*" : allowedOrigin.trim();
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Content-Type");
    }

    private static void sendJson(HttpExchange exchange, int status, Object payload) throws IOException {
        byte[] bytes = JsonCodec.stringify(payload).getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private static String mimeType(String filename) {
        String lower = filename.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".json")) return "application/json; charset=utf-8";
        return "application/octet-stream";
    }
}
