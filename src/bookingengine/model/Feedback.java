package bookingengine.model;

/**
 * Post-attendance rating and review tied to a completed reservation.
 */
public class Feedback {
    private final Reservation reservation;
    private final int rating;
    private final String comment;

    public Feedback(Reservation reservation, int rating, String comment) {
        this.reservation = reservation;
        this.rating = rating;
        this.comment = comment;
    }

    public Reservation getReservation() {
        return reservation;
    }

    public int getRating() {
        return rating;
    }

    public String getComment() {
        return comment;
    }
}
