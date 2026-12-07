package bookingengine.core;

import bookingengine.config.BookingConfig;
import bookingengine.model.*;

import java.util.*;

/**
 * Computes attendance and revenue reports from verified COMPLETED reservations and feedback.
 */
public class ReportService {
    private final BookingManager manager;

    public ReportService(BookingManager manager) {
        this.manager = Objects.requireNonNull(manager, "BookingManager is required");
    }

    private void validatePeriod(int period) {
        int max = manager.getConfig().periodCount();
        if (period < 1 || period > max) {
            throw new IllegalArgumentException("Period must be between 1 and " + max + ", got: " + period);
        }
    }

    public List<SessionReportRow> attendance(int period) {
        validatePeriod(period);
        int weeksPerPeriod = manager.getConfig().getWeeksPerPeriod();
        List<SessionReportRow> rows = new ArrayList<>();

        for (Session session : manager.getSessions()) {
            if (session.getPeriod(weeksPerPeriod) != period) {
                continue;
            }
            int attended = 0;
            for (Reservation res : manager.getReservations()) {
                if (res.getStatus() == ReservationStatus.COMPLETED
                        && res.getSession().getId().equals(session.getId())) {
                    attended++;
                }
            }
            double ratingSum = 0.0;
            int ratingCount = 0;
            for (Feedback fb : manager.getFeedback()) {
                if (fb.getReservation().getSession().getId().equals(session.getId())) {
                    ratingSum += fb.getRating();
                    ratingCount++;
                }
            }
            double avg = ratingCount > 0 ? ratingSum / ratingCount : 0.0;
            rows.add(new SessionReportRow(session, attended, avg));
        }
        return rows;
    }

    public Map<Offering, Double> revenueByOffering(int period) {
        validatePeriod(period);
        BookingConfig cfg = manager.getConfig();
        int weeksPerPeriod = cfg.getWeeksPerPeriod();

        Map<Offering, Double> revenue = new LinkedHashMap<>();
        for (Offering offering : cfg.getOfferings()) {
            revenue.put(offering, 0.0);
        }
        for (Reservation res : manager.getReservations()) {
            if (res.getStatus() == ReservationStatus.COMPLETED) {
                Session s = res.getSession();
                if (s.getPeriod(weeksPerPeriod) == period) {
                    Offering o = s.getOffering();
                    revenue.put(o, revenue.getOrDefault(o, 0.0) + o.getPrice());
                }
            }
        }
        return Collections.unmodifiableMap(revenue);
    }

    public Optional<Offering> topRevenueOffering(int period) {
        Map<Offering, Double> revenue = revenueByOffering(period);
        Offering top = null;
        double max = 0.0;
        for (Map.Entry<Offering, Double> entry : revenue.entrySet()) {
            if (entry.getValue() > max) {
                max = entry.getValue();
                top = entry.getKey();
            }
        }
        return Optional.ofNullable(top);
    }

    public String formatAttendanceReport(int period) {
        BookingConfig cfg = manager.getConfig();
        StringBuilder sb = new StringBuilder();
        sb.append("=== ").append(cfg.getBusinessName())
                .append(" | Attendance Report (Period ").append(period).append(") ===\n\n");
        for (SessionReportRow row : attendance(period)) {
            sb.append(String.format("%s - Attended: %d | Avg Rating: %.1f / 5.0%n",
                    row.session().format(cfg.getCurrencySymbol()),
                    row.attendedCount(),
                    row.averageRating()));
        }
        return sb.toString();
    }

    public String formatRevenueReport(int period) {
        BookingConfig cfg = manager.getConfig();
        String cur = cfg.getCurrencySymbol();
        Map<Offering, Double> revenue = revenueByOffering(period);
        Optional<Offering> top = topRevenueOffering(period);

        StringBuilder sb = new StringBuilder();
        sb.append("=== ").append(cfg.getBusinessName())
                .append(" | Revenue Report (Period ").append(period).append(") ===\n\n");
        for (Map.Entry<Offering, Double> entry : revenue.entrySet()) {
            sb.append(String.format("%-22s Total Revenue: %s%.2f%n",
                    entry.getKey().getDisplayName(), cur, entry.getValue()));
        }
        if (top.isPresent()) {
            Offering best = top.get();
            sb.append(String.format("%nTOP OFFERING: %s (%s%.2f)%n",
                    best.getDisplayName(), cur, revenue.get(best)));
        } else {
            sb.append("\nNo sessions were attended in this period.\n");
        }
        return sb.toString();
    }
}
