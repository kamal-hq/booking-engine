package bookingengine.core;

import bookingengine.model.Session;

/**
 * Attendance and average rating summary for a single scheduled session.
 */
public record SessionReportRow(Session session, int attendedCount, double averageRating) {
}
