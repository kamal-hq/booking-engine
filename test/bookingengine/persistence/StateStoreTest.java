package bookingengine.persistence;

import bookingengine.config.BookingConfig;
import bookingengine.core.BookingException;
import bookingengine.core.BookingManager;
import bookingengine.model.*;
import org.junit.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.Assert.*;

public class StateStoreTest {

    @Test
    public void testSaveAndLoadPreservesMembersSessionsReservationsAndFeedback()
            throws IOException, BookingException {
        BookingConfig cfg = BookingConfig.builder()
                .presetId("custom")
                .businessName("Persist Studio")
                .currencySymbol("$")
                .sessionCapacity(4)
                .totalWeeks(2)
                .weeksPerPeriod(1)
                .days(List.of("Monday"))
                .slots(List.of("Morning", "Evening"))
                .offerings(List.of(new Offering("YOG", "Yoga", 15.0, "#FF5C35")))
                .seedDemoData(false)
                .build();

        BookingManager original = new BookingManager(cfg);
        Member m1 = original.addMember("Maya Chen", "maya@example.com", "555-0100");
        List<Session> sessions = List.copyOf(original.getSessions());
        String r1 = original.book(m1, sessions.get(0));
        original.markAttended(r1, 5, "Excellent!");
        String r2 = original.book(m1, sessions.get(1));

        Path tempFile = Files.createTempFile("booking-state-", ".json");
        try {
            StateStore.save(tempFile, original);
            BookingManager loaded = StateStore.load(tempFile);

            assertEquals("Persist Studio", loaded.getConfig().getBusinessName());
            assertEquals("maya@example.com", loaded.getMember(m1.getId()).getEmail());
            assertEquals(1, loaded.getSession(sessions.get(0).getId()).getCurrentAttendees());
            assertEquals(1, loaded.getSession(sessions.get(1).getId()).getCurrentAttendees());
            assertEquals(ReservationStatus.COMPLETED, loaded.getReservation(r1).getStatus());
            assertEquals(ReservationStatus.ACTIVE, loaded.getReservation(r2).getStatus());
            assertEquals(1, loaded.getFeedback().size());
            assertEquals("Excellent!", loaded.getFeedback().get(0).getComment());
        } finally {
            Files.deleteIfExists(tempFile);
        }
    }
}
