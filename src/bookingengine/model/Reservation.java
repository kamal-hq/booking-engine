package bookingengine.model;

/**
 * Links a member to a booked session and tracks reservation lifecycle state.
 */
public class Reservation {
    private final String id;
    private final Member member;
    private Session session;
    private ReservationStatus status;

    public Reservation(String id, Member member, Session session) {
        this.id = id;
        this.member = member;
        this.session = session;
        this.status = ReservationStatus.ACTIVE;
    }

    public String getId() {
        return id;
    }

    public Member getMember() {
        return member;
    }

    public Session getSession() {
        return session;
    }

    public ReservationStatus getStatus() {
        return status;
    }

    public void setSession(Session session) {
        this.session = session;
    }

    public void setStatus(ReservationStatus status) {
        this.status = status;
    }

    @Override
    public String toString() {
        return String.format("Res ID: %s | Member: %s | Session: %s | Status: %s",
                id, member.getName(), session.getId(), status);
    }
}
