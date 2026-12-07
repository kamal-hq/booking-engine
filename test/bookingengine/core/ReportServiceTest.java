package bookingengine.core;

import bookingengine.config.BookingConfig;
import bookingengine.model.Member;
import bookingengine.model.Offering;
import bookingengine.model.Session;
import org.junit.Before;
import org.junit.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.Assert.*;

public class ReportServiceTest {

    private BookingManager manager;
    private ReportService reportService;
    private Offering offA;
    private Offering offB;

    @Before
    public void setUp() {
        offA = new Offering("A", "Offering A", 20.0);
        offB = new Offering("B", "Offering B", 50.0);

        BookingConfig cfg = BookingConfig.builder()
                .businessName("Report Studio")
                .currencySymbol("$")
                .sessionCapacity(4)
                .totalWeeks(4)
                .weeksPerPeriod(2)
                .days(List.of("Monday"))
                .slots(List.of("Morning", "Evening"))
                .offerings(List.of(offA, offB))
                .seedDemoData(false)
                .build();

        manager = new BookingManager(cfg);
        reportService = new ReportService(manager);
    }

    @Test
    public void testRevenueCountsOnlyCompletedReservations() throws BookingException {
        List<Session> sessions = new ArrayList<>(manager.getSessions());
        Session s1 = sessions.get(0); // Period 1, offA ($20)
        Session s2 = sessions.get(1); // Period 1, offB ($50)

        Member m1 = manager.addMember("M1");
        Member m2 = manager.addMember("M2");
        Member m3 = manager.addMember("M3");

        String r1 = manager.book(m1, s1);
        manager.markAttended(r1, 5, "Nice");

        // Active and cancelled bookings should NOT count toward revenue
        manager.book(m2, s2);
        String r3 = manager.book(m3, s2);
        manager.cancel(r3);

        Map<Offering, Double> rev = reportService.revenueByOffering(1);
        assertEquals(20.0, rev.get(offA), 0.001);
        assertEquals(0.0, rev.get(offB), 0.001);
        assertEquals(offA, reportService.topRevenueOffering(1).orElseThrow());
    }

    @Test
    public void testTopRevenueEmptyWhenNothingAttended() {
        assertTrue(reportService.topRevenueOffering(1).isEmpty());
    }

    @Test(expected = IllegalArgumentException.class)
    public void testPeriodOutOfRangeThrows() {
        reportService.attendance(3);
    }
}
