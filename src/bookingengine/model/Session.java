package bookingengine.model;

import bookingengine.core.BookingException;

/**
 * A scheduled session instance with capacity enforcement.
 */
public class Session {
    private final String id;
    private final Offering offering;
    private final int week;
    private final String day;
    private final String slot;
    private final int capacity;
    private int currentAttendees;

    public Session(String id, Offering offering, int week, String day, String slot, int capacity) {
        this.id = id;
        this.offering = offering;
        this.week = week;
        this.day = day;
        this.slot = slot;
        this.capacity = capacity;
        this.currentAttendees = 0;
    }

    public String getId() {
        return id;
    }

    public Offering getOffering() {
        return offering;
    }

    public int getWeek() {
        return week;
    }

    public String getDay() {
        return day;
    }

    public String getSlot() {
        return slot;
    }

    public int getCapacity() {
        return capacity;
    }

    public int getCurrentAttendees() {
        return currentAttendees;
    }

    public int getPeriod(int weeksPerPeriod) {
        return ((week - 1) / weeksPerPeriod) + 1;
    }

    public boolean isFull() {
        return currentAttendees >= capacity;
    }

    public void addAttendee() throws BookingException {
        if (isFull()) {
            throw new BookingException("The selected session is currently full.");
        }
        currentAttendees++;
    }

    public void removeAttendee() {
        if (currentAttendees > 0) {
            currentAttendees--;
        }
    }

    public String format(String currencySymbol) {
        return String.format("[%s] Week %d %s %s | %s | %s%.2f | (%d/%d Booked)",
                id, week, day, slot, offering.getDisplayName(), currencySymbol,
                offering.getPrice(), currentAttendees, capacity);
    }

    @Override
    public String toString() {
        return String.format("[%s] Week %d %s %s | %s | %.2f | (%d/%d Booked)",
                id, week, day, slot, offering.getDisplayName(),
                offering.getPrice(), currentAttendees, capacity);
    }
}
