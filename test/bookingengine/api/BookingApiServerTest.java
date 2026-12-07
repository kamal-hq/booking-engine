package bookingengine.api;

import bookingengine.config.BookingConfig;
import bookingengine.core.BookingManager;
import bookingengine.model.Member;
import bookingengine.model.Offering;
import bookingengine.model.Session;
import bookingengine.persistence.JsonCodec;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;

import static org.junit.Assert.*;

public class BookingApiServerTest {

    private BookingManager manager;
    private BookingApiServer server;
    private HttpClient http;
    private String baseUrl;
    private Member member;
    private Session session1;
    private Session session2;

    @Before
    public void setUp() throws Exception {
        BookingConfig cfg = BookingConfig.builder()
                .presetId("custom")
                .businessName("API Test Studio")
                .currencySymbol("$")
                .sessionCapacity(2)
                .totalWeeks(2)
                .weeksPerPeriod(1)
                .days(List.of("Monday"))
                .slots(List.of("Morning", "Evening"))
                .offerings(List.of(new Offering("PIL", "Pilates", 25.0)))
                .seedDemoData(false)
                .build();

        manager = new BookingManager(cfg);
        member = manager.addMember("Alice", "alice@example.com", "123");
        List<Session> sessions = List.copyOf(manager.getSessions());
        session1 = sessions.get(0);
        session2 = sessions.get(1);

        server = new BookingApiServer(manager, null, null);
        int port = server.start(0);
        baseUrl = "http://127.0.0.1:" + port;
        http = HttpClient.newHttpClient();
    }

    @After
    public void tearDown() {
        server.stop();
    }

    private HttpResponse<String> send(String method, String path, String body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + path))
                .header("Content-Type", "application/json");
        if ("GET".equals(method)) {
            builder.GET();
        } else {
            builder.method(method, HttpRequest.BodyPublishers.ofString(body == null ? "" : body));
        }
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    public void testHealthAndStateEndpoints() throws Exception {
        HttpResponse<String> health = send("GET", "/api/v1/health", null);
        assertEquals(200, health.statusCode());
        assertTrue(health.body().contains("\"ok\""));

        HttpResponse<String> state = send("GET", "/api/v1/state", null);
        assertEquals(200, state.statusCode());
        Map<String, Object> parsed = JsonCodec.parseObject(state.body());
        assertNotNull(parsed.get("config"));
        assertNotNull(parsed.get("sessions"));
    }

    @Test
    @SuppressWarnings("unchecked")
    public void testBookingLifecycleConflictAndReports() throws Exception {
        // 1. Book session1
        String bookBody = JsonCodec.stringify(Map.of("memberId", member.getId(), "sessionId", session1.getId()));
        HttpResponse<String> booked = send("POST", "/api/v1/reservations", bookBody);
        assertEquals(201, booked.statusCode());

        // 2. Duplicate booking returns 409 Conflict
        HttpResponse<String> dup = send("POST", "/api/v1/reservations", bookBody);
        assertEquals(409, dup.statusCode());
        assertTrue(dup.body().contains("already booked"));

        Map<String, Object> state = JsonCodec.parseObject(booked.body());
        List<Object> resList = (List<Object>) state.get("reservations");
        String resId = String.valueOf(((Map<String, Object>) resList.get(0)).get("id"));

        // 3. Change reservation to session2
        HttpResponse<String> changed = send(
                "PATCH",
                "/api/v1/reservations/" + resId + "/change",
                JsonCodec.stringify(Map.of("sessionId", session2.getId()))
        );
        assertEquals(200, changed.statusCode());

        // 4. Mark attended and verify report counts revenue
        HttpResponse<String> attended = send(
                "POST",
                "/api/v1/reservations/" + resId + "/attend",
                JsonCodec.stringify(Map.of("rating", 5, "review", "Awesome"))
        );
        assertEquals(200, attended.statusCode());

        HttpResponse<String> report = send("GET", "/api/v1/reports?period=1", null);
        assertEquals(200, report.statusCode());
        Map<String, Object> reportMap = JsonCodec.parseObject(report.body());
        assertEquals(25.0, ((Number) reportMap.get("totalRevenue")).doubleValue(), 0.001);
        assertEquals(1, ((Number) reportMap.get("totalAttended")).intValue());
    }

    @Test
    public void testMemberCreationAndCancelFlow() throws Exception {
        HttpResponse<String> added = send(
                "POST",
                "/api/v1/members",
                JsonCodec.stringify(Map.of("name", "Bob", "email", "bob@example.com", "phone", "999"))
        );
        assertEquals(201, added.statusCode());
        Map<String, Object> m = JsonCodec.parseObject(added.body());
        String newMemberId = String.valueOf(m.get("id"));

        HttpResponse<String> booked = send(
                "POST",
                "/api/v1/reservations",
                JsonCodec.stringify(Map.of("memberId", newMemberId, "sessionId", session1.getId()))
        );
        assertEquals(201, booked.statusCode());

        @SuppressWarnings("unchecked")
        List<Object> resList = (List<Object>) JsonCodec.parseObject(booked.body()).get("reservations");
        String resId = String.valueOf(((Map<String, Object>) resList.get(0)).get("id"));

        HttpResponse<String> cancelled = send("POST", "/api/v1/reservations/" + resId + "/cancel", "{}");
        assertEquals(200, cancelled.statusCode());
        assertEquals(0, manager.getSession(session1.getId()).getCurrentAttendees());
    }
}
