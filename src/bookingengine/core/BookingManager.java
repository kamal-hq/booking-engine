package bookingengine.core;

import bookingengine.config.BookingConfig;
import bookingengine.model.*;

import java.util.*;

/**
 * Facade managing members, scheduled sessions, reservations, conflict rules, and feedback.
 */
public class BookingManager {
    private BookingConfig config;
    private final Map<String, Member> members = new LinkedHashMap<>();
    private final Map<String, Session> sessions = new LinkedHashMap<>();
    private final Map<String, Reservation> reservations = new LinkedHashMap<>();
    private final List<Feedback> feedbackList = new ArrayList<>();

    private int memberCounter = 1;
    private int reservationCounter = 1000;

    public BookingManager(BookingConfig config) {
        this.config = Objects.requireNonNull(config, "BookingConfig is required");
        buildSchedule();
        if (config.isSeedDemoData()) {
            seedDemo();
        }
    }

    private BookingManager(BookingConfig config, boolean skipInit) {
        this.config = Objects.requireNonNull(config, "BookingConfig is required");
        if (!skipInit) {
            buildSchedule();
            if (config.isSeedDemoData()) {
                seedDemo();
            }
        }
    }

    public static BookingManager createEmpty(BookingConfig config) {
        return new BookingManager(config, true);
    }

    private void buildSchedule() {
        sessions.clear();
        int idx = 1;
        List<Offering> offerings = config.getOfferings();
        for (int week = 1; week <= config.getTotalWeeks(); week++) {
            for (String day : config.getDays()) {
                for (String slot : config.getSlots()) {
                    Offering offering = offerings.get((idx - 1) % offerings.size());
                    String id = String.format("S-%03d", idx);
                    sessions.put(id, new Session(id, offering, week, day, slot, config.getSessionCapacity()));
                    idx++;
                }
            }
        }
    }

    private void seedDemo() {
        for (int i = 1; i <= config.getDemoMembers(); i++) {
            addMember("Member " + i, "member" + i + "@example.com", "");
        }
        List<Member> memberList = new ArrayList<>(members.values());
        List<Session> sessionList = new ArrayList<>(sessions.values());
        if (memberList.isEmpty() || sessionList.isEmpty()) {
            return;
        }
        int target = Math.min(config.getDemoCompletedBookings(), sessionList.size());
        for (int i = 0; i < target; i++) {
            Member member = memberList.get(i % memberList.size());
            Session session = sessionList.get(i);
            try {
                String resId = book(member, session);
                int rating = 3 + (i % 3);
                markAttended(resId, rating, "Pre-seeded session review.");
            } catch (BookingException ignored) {
                // Skip if demo constraints hit capacity or conflicts
            }
        }
    }

    public BookingConfig getConfig() {
        return config;
    }

    public int getMemberCounter() {
        return memberCounter;
    }

    public int getReservationCounter() {
        return reservationCounter;
    }

    public void restoreState(
            List<Member> loadedMembers,
            List<Session> loadedSessions,
            List<Reservation> loadedReservations,
            List<Feedback> loadedFeedback,
            int memberCounter,
            int reservationCounter
    ) {
        members.clear();
        for (Member m : loadedMembers) {
            members.put(m.getId().toUpperCase(Locale.ROOT), m);
        }
        sessions.clear();
        for (Session s : loadedSessions) {
            sessions.put(s.getId().toUpperCase(Locale.ROOT), s);
        }
        reservations.clear();
        for (Reservation r : loadedReservations) {
            reservations.put(r.getId().toUpperCase(Locale.ROOT), r);
        }
        feedbackList.clear();
        feedbackList.addAll(loadedFeedback);
        this.memberCounter = Math.max(1, memberCounter);
        this.reservationCounter = Math.max(1000, reservationCounter);
    }

    public void applyConfig(BookingConfig newConfig) {
        Objects.requireNonNull(newConfig, "BookingConfig is required");
        BookingConfig prev = this.config;
        boolean gridChanged = prev.getTotalWeeks() != newConfig.getTotalWeeks()
                || !prev.getDays().equals(newConfig.getDays())
                || !prev.getSlots().equals(newConfig.getSlots());

        Map<String, Offering> nextOfferingsByCode = new HashMap<>();
        for (Offering o : newConfig.getOfferings()) {
            nextOfferingsByCode.put(o.getCode(), o);
        }
        boolean offeringRemoved = sessions.values().stream()
                .anyMatch(s -> !nextOfferingsByCode.containsKey(s.getOffering().getCode()));

        this.config = newConfig;
        if (gridChanged || offeringRemoved) {
            reservations.clear();
            feedbackList.clear();
            reservationCounter = 1000;
            buildSchedule();
        } else {
            List<Session> updated = new ArrayList<>();
            for (Session old : sessions.values()) {
                Offering newOffering = nextOfferingsByCode.getOrDefault(old.getOffering().getCode(), old.getOffering());
                Session replacement = new Session(
                        old.getId(), newOffering, old.getWeek(), old.getDay(), old.getSlot(), newConfig.getSessionCapacity());
                for (int i = 0; i < old.getCurrentAttendees(); i++) {
                    try {
                        replacement.addAttendee();
                    } catch (BookingException ignored) {
                        break;
                    }
                }
                updated.add(replacement);
            }
            sessions.clear();
            Map<String, Session> byId = new HashMap<>();
            for (Session s : updated) {
                sessions.put(s.getId().toUpperCase(Locale.ROOT), s);
                byId.put(s.getId(), s);
            }
            for (Reservation r : reservations.values()) {
                Session replacement = byId.get(r.getSession().getId());
                if (replacement != null) {
                    r.setSession(replacement);
                }
            }
        }
    }

    public void resetWithConfig(BookingConfig newConfig) {
        this.config = Objects.requireNonNull(newConfig, "BookingConfig is required");
        members.clear();
        sessions.clear();
        reservations.clear();
        feedbackList.clear();
        memberCounter = 1;
        reservationCounter = 1000;
        buildSchedule();
        if (newConfig.isSeedDemoData()) {
            seedDemo();
        }
    }

    public Member addMember(String name) {
        return addMember(name, "", "");
    }

    public Member addMember(String name, String email, String phone) {
        String id = String.format("M-%02d", memberCounter++);
        Member member = new Member(id, name, email, phone);
        members.put(id.toUpperCase(Locale.ROOT), member);
        return member;
    }

    public Member updateMember(String id, String name, String email, String phone) throws BookingException {
        Member member = getMember(id);
        if (member == null) {
            throw new BookingException("Member ID not found: " + id);
        }
        if (name == null || name.isBlank()) {
            throw new BookingException("Member name cannot be blank.");
        }
        member.setName(name);
        member.setEmail(email);
        member.setPhone(phone);
        return member;
    }

    public Member getMember(String id) {
        if (id == null) return null;
        return members.get(id.toUpperCase(Locale.ROOT));
    }

    public Session getSession(String id) {
        if (id == null) return null;
        return sessions.get(id.toUpperCase(Locale.ROOT));
    }

    public Reservation getReservation(String id) {
        if (id == null) return null;
        return reservations.get(id.toUpperCase(Locale.ROOT));
    }

    public Collection<Member> getMembers() {
        return Collections.unmodifiableCollection(members.values());
    }

    public Collection<Session> getSessions() {
        return Collections.unmodifiableCollection(sessions.values());
    }

    public Collection<Reservation> getReservations() {
        return Collections.unmodifiableCollection(reservations.values());
    }

    public List<Feedback> getFeedback() {
        return Collections.unmodifiableList(feedbackList);
    }

    public String book(Member member, Session targetSession) throws BookingException {
        Objects.requireNonNull(member, "Member is required");
        Objects.requireNonNull(targetSession, "Session is required");
        if (targetSession.isFull()) {
            throw new BookingException("The selected session is currently full.");
        }
        checkConflicts(member, targetSession, null);

        targetSession.addAttendee();
        String resId = "R-" + (reservationCounter++);
        Reservation reservation = new Reservation(resId, member, targetSession);
        reservations.put(resId.toUpperCase(Locale.ROOT), reservation);
        return resId;
    }

    public void cancel(String resId) throws BookingException {
        Reservation res = requireActiveReservation(resId, "Only ACTIVE reservations can be cancelled.");
        res.getSession().removeAttendee();
        res.setStatus(ReservationStatus.CANCELLED);
    }

    public void change(String resId, Session newSession) throws BookingException {
        Objects.requireNonNull(newSession, "New session is required");
        Reservation res = requireActiveReservation(resId, "Only ACTIVE reservations can be changed.");
        if (newSession.isFull()) {
            throw new BookingException("The selected session is currently full.");
        }
        checkConflicts(res.getMember(), newSession, res.getId());

        res.getSession().removeAttendee();
        newSession.addAttendee();
        res.setSession(newSession);
    }

    public void markAttended(String resId, int rating, String comment) throws BookingException {
        if (rating < 1 || rating > 5) {
            throw new BookingException("Rating must be between 1 and 5.");
        }
        Reservation res = requireActiveReservation(resId, "Reservation is not active.");
        res.setStatus(ReservationStatus.COMPLETED);
        feedbackList.add(new Feedback(res, rating, comment == null ? "" : comment));
    }

    private Reservation requireActiveReservation(String resId, String inactiveMessage) throws BookingException {
        Reservation res = getReservation(resId);
        if (res == null) {
            throw new BookingException("Reservation ID not found.");
        }
        if (res.getStatus() != ReservationStatus.ACTIVE) {
            throw new BookingException(inactiveMessage);
        }
        return res;
    }

    private void checkConflicts(Member member, Session target, String ignoreReservationId) throws BookingException {
        for (Reservation existing : reservations.values()) {
            if (!existing.getMember().equals(member) || existing.getStatus() != ReservationStatus.ACTIVE) {
                continue;
            }
            if (ignoreReservationId != null && existing.getId().equalsIgnoreCase(ignoreReservationId)) {
                continue;
            }
            Session booked = existing.getSession();
            if (booked.getId().equalsIgnoreCase(target.getId())) {
                throw new BookingException("You have already booked this session.");
            }
            if (booked.getWeek() == target.getWeek()
                    && booked.getDay().equalsIgnoreCase(target.getDay())
                    && booked.getSlot().equalsIgnoreCase(target.getSlot())) {
                throw new BookingException(
                        "Time conflict! You are already booked for "
                                + booked.getOffering().getDisplayName() + " at this time.");
            }
        }
    }
}
