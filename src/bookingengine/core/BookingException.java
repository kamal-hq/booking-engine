package bookingengine.core;

/**
 * Domain exception raised when a booking constraint or state transition is violated.
 */
public class BookingException extends Exception {
    public BookingException(String message) {
        super(message);
    }
}
