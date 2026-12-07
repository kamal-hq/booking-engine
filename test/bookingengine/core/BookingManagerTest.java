package bookingengine.core;

import bookingengine.config.BookingConfig;
import bookingengine.model.Member;
import bookingengine.model.Offering;
import bookingengine.model.ReservationStatus;
import bookingengine.model.Session;
import org.junit.Before;
import org.junit.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.Assert.*;

public class BookingManagerTest {

    private BookingManager manager;
    private Member testMember;
    private Session session1;
    private Session session2;

    @Before
    public void setUp() {
        BookingConfig cfg = BookingConfig.builder()
                .businessName("Test Studio")
                .sessionCapacity(4)
                .totalWeeks(4)
                .weeksPerPeriod(2)
                .days(List.of("Monday", "Wednesday"))
                .slots(List.of("Morning", "Evening"))
                .offerings(List.of(
                        new Offering("YOG", "Yoga", 15.0),
                        new Offering("PIL", "Pilates", 12.0)
                ))
                .seedDemoData(false)
                .build();

        manager = new BookingManager(cfg);
        testMember = manager.addMember("Test User");
        List<Session> sessions = new ArrayList<>(manager.getSessions());
        session1 = sessions.get(0);
        session2 = sessions.get(1);
    }

    @Test
    public void testSuccessfulBooking() throws BookingException {
        int initial = session1.getCurrentAttendees();
        String resId = manager.book(testMember, session1);

        assertNotNull(resId);
        assertEquals(initial + 1, session1.getCurrentAttendees());
    }

    @Test
    public void testCapacityLimitEnforced() throws BookingException {
        manager.book(manager.addMember("A"), session1);
        manager.book(manager.addMember("B"), session1);
        manager.book(manager.addMember("C"), session1);
        manager.book(manager.addMember("D"), session1);

        try {
            manager.book(testMember, session1);
            fail("Expected BookingException when session is full");
        } catch (BookingException e) {
            assertEquals("The selected session is currently full.", e.getMessage());
        }
    }

    @Test
    public void testDuplicateBookingConflict() throws BookingException {
        manager.book(testMember, session1);
        try {
            manager.book(testMember, session1);
            fail("Expected BookingException for duplicate booking");
        } catch (BookingException e) {
            assertTrue(e.getMessage().contains("already booked this session"));
        }
    }

    @Test
    public void testCancelReservationReleasesSpot() throws BookingException {
        int initial = session1.getCurrentAttendees();
        String resId = manager.book(testMember, session1);
        assertEquals(initial + 1, session1.getCurrentAttendees());

        manager.cancel(resId);
        assertEquals(initial, session1.getCurrentAttendees());
        assertEquals(ReservationStatus.CANCELLED, manager.getReservation(resId).getStatus());
    }

    @Test
    public void testChangeReservationSuccess() throws BookingException {
        String resId = manager.book(testMember, session1);
        manager.change(resId, session2);

        assertEquals(session2.getId(), manager.getReservation(resId).getSession().getId());
        assertEquals(0, session1.getCurrentAttendees());
        assertEquals(1, session2.getCurrentAttendees());
    }

    @Test
    public void testChangeReservationTimeConflict() throws BookingException {
        manager.book(testMember, session1);
        Session conflictingSession = new Session(
                "S-CONFLICT",
                new Offering("PIL", "Pilates", 12.0),
                session1.getWeek(),
                session1.getDay(),
                session1.getSlot(),
                4
        );
        String resId2 = manager.book(testMember, session2);

        try {
            manager.change(resId2, conflictingSession);
            fail("Expected time conflict exception");
        } catch (BookingException e) {
            assertTrue(e.getMessage().contains("Time conflict!"));
        }
    }

    @Test
    public void testMarkAsAttendedSuccess() throws BookingException {
        String resId = manager.book(testMember, session1);
        manager.markAttended(resId, 5, "Great session!");

        assertEquals(ReservationStatus.COMPLETED, manager.getReservation(resId).getStatus());
        assertEquals(1, manager.getFeedback().size());
    }

    @Test
    public void testCannotAttendCancelledReservation() throws BookingException {
        String resId = manager.book(testMember, session1);
        manager.cancel(resId);
        try {
            manager.markAttended(resId, 4, "Good");
            fail("Expected BookingException for cancelled reservation");
        } catch (BookingException e) {
            assertEquals("Reservation is not active.", e.getMessage());
        }
    }

    @Test
    public void testInvalidLookupsReturnNull() {
        assertNull(manager.getMember("GHOST-99"));
        assertNull(manager.getSession("GHOST-99"));
        assertNull(manager.getReservation("GHOST-99"));
    }

    @Test
    public void testRatingOutOfRangeThrows() throws BookingException {
        String resId = manager.book(testMember, session1);
        try {
            manager.markAttended(resId, 6, "Too high");
            fail("Expected BookingException for out-of-range rating");
        } catch (BookingException e) {
            assertTrue(e.getMessage().contains("between 1 and 5"));
        }
    }
}
