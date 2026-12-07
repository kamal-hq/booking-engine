package bookingengine.model;

import java.util.Objects;

/**
 * Configurable offering type (e.g., class, workshop, tutoring subject) with a unit price and color.
 */
public class Offering {
    private static final String[] PALETTE = {
            "#FF5C35", "#007C83", "#7C5CE7", "#E69A25", "#2563EB", "#16856B"
    };

    private final String code;
    private final String displayName;
    private final double price;
    private final String color;

    public Offering(String code, String displayName, double price) {
        this(code, displayName, price, defaultColorFor(code));
    }

    public Offering(String code, String displayName, double price, String color) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("Offering code cannot be blank.");
        }
        if (displayName == null || displayName.isBlank()) {
            throw new IllegalArgumentException("Offering display name cannot be blank.");
        }
        if (price < 0) {
            throw new IllegalArgumentException("Offering price cannot be negative: " + price);
        }
        this.code = code.trim();
        this.displayName = displayName.trim();
        this.price = price;
        this.color = (color == null || color.isBlank()) ? defaultColorFor(this.code) : color.trim();
    }

    private static String defaultColorFor(String code) {
        if (code == null || code.isEmpty()) return PALETTE[0];
        return PALETTE[Math.abs(code.hashCode()) % PALETTE.length];
    }

    public String getCode() {
        return code;
    }

    public String getDisplayName() {
        return displayName;
    }

    public double getPrice() {
        return price;
    }

    public String getColor() {
        return color;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Offering other)) return false;
        return code.equals(other.code);
    }

    @Override
    public int hashCode() {
        return Objects.hash(code);
    }

    @Override
    public String toString() {
        return displayName;
    }
}
