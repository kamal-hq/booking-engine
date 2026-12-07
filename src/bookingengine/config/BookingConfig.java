package bookingengine.config;

import bookingengine.model.Offering;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Properties;

/**
 * Immutable configuration describing business rules, schedule shape, offerings, and demo seeding.
 */
public final class BookingConfig {
    private final String presetId;
    private final String businessName;
    private final String currencySymbol;
    private final int sessionCapacity;
    private final int totalWeeks;
    private final int weeksPerPeriod;
    private final List<String> days;
    private final List<String> slots;
    private final List<Offering> offerings;
    private final boolean seedDemoData;
    private final int demoMembers;
    private final int demoCompletedBookings;

    private BookingConfig(Builder b) {
        if (b.businessName == null || b.businessName.isBlank()) {
            throw new IllegalArgumentException("businessName cannot be blank.");
        }
        if (b.currencySymbol == null) {
            throw new IllegalArgumentException("currencySymbol cannot be null.");
        }
        if (b.sessionCapacity < 1) {
            throw new IllegalArgumentException("sessionCapacity must be >= 1.");
        }
        if (b.totalWeeks < 1) {
            throw new IllegalArgumentException("totalWeeks must be >= 1.");
        }
        if (b.weeksPerPeriod < 1) {
            throw new IllegalArgumentException("weeksPerPeriod must be >= 1.");
        }
        if (b.days == null || b.days.isEmpty()) {
            throw new IllegalArgumentException("At least one schedule day is required.");
        }
        if (b.slots == null || b.slots.isEmpty()) {
            throw new IllegalArgumentException("At least one schedule slot is required.");
        }
        if (b.offerings == null || b.offerings.isEmpty()) {
            throw new IllegalArgumentException("At least one offering is required.");
        }
        this.presetId = (b.presetId == null || b.presetId.isBlank()) ? "custom" : b.presetId.trim().toLowerCase(Locale.ROOT);
        this.businessName = b.businessName.trim();
        this.currencySymbol = b.currencySymbol;
        this.sessionCapacity = b.sessionCapacity;
        this.totalWeeks = b.totalWeeks;
        this.weeksPerPeriod = b.weeksPerPeriod;
        this.days = List.copyOf(b.days);
        this.slots = List.copyOf(b.slots);
        this.offerings = List.copyOf(b.offerings);
        this.seedDemoData = b.seedDemoData;
        this.demoMembers = b.demoMembers;
        this.demoCompletedBookings = b.demoCompletedBookings;
    }

    public String getPresetId() { return presetId; }
    public String getBusinessName() { return businessName; }
    public String getCurrencySymbol() { return currencySymbol; }
    public int getSessionCapacity() { return sessionCapacity; }
    public int getTotalWeeks() { return totalWeeks; }
    public int getWeeksPerPeriod() { return weeksPerPeriod; }
    public List<String> getDays() { return days; }
    public List<String> getSlots() { return slots; }
    public List<Offering> getOfferings() { return offerings; }
    public boolean isSeedDemoData() { return seedDemoData; }
    public int getDemoMembers() { return demoMembers; }
    public int getDemoCompletedBookings() { return demoCompletedBookings; }

    public String getShortName() {
        String[] words = businessName.trim().split("\\s+");
        if (words.length == 0 || words[0].isEmpty()) return "BE";
        if (words.length == 1) {
            return words[0].substring(0, Math.min(2, words[0].length())).toUpperCase(Locale.ROOT);
        }
        return ("" + words[0].charAt(0) + words[1].charAt(0)).toUpperCase(Locale.ROOT);
    }

    public int periodCount() {
        return (int) Math.ceil((double) totalWeeks / weeksPerPeriod);
    }

    public static Builder builder() {
        return new Builder();
    }

    public Builder toBuilder() {
        return new Builder()
                .presetId(presetId)
                .businessName(businessName)
                .currencySymbol(currencySymbol)
                .sessionCapacity(sessionCapacity)
                .totalWeeks(totalWeeks)
                .weeksPerPeriod(weeksPerPeriod)
                .days(days)
                .slots(slots)
                .offerings(offerings)
                .seedDemoData(seedDemoData)
                .demoMembers(demoMembers)
                .demoCompletedBookings(demoCompletedBookings);
    }

    public static BookingConfig defaults() {
        return builder()
                .presetId("studio")
                .businessName("Northside Studio")
                .currencySymbol("$")
                .sessionCapacity(6)
                .totalWeeks(6)
                .weeksPerPeriod(3)
                .days(List.of("Monday", "Wednesday", "Friday"))
                .slots(List.of("Morning", "Midday", "Evening"))
                .offerings(List.of(
                        new Offering("PILATES", "Pilates", 12.00, "#FF5C35"),
                        new Offering("SPIN", "Spin Class", 14.00, "#007C83"),
                        new Offering("HIIT", "HIIT Circuit", 10.00, "#7C5CE7"),
                        new Offering("STRETCH", "Mobility & Stretch", 8.50, "#E69A25")
                ))
                .seedDemoData(true)
                .demoMembers(12)
                .demoCompletedBookings(24)
                .build();
    }

    public static BookingConfig load(Path path) throws IOException {
        Properties props = new Properties();
        try (Reader reader = Files.newBufferedReader(path, StandardCharsets.UTF_8)) {
            props.load(reader);
        }
        return fromProperties(props);
    }

    public static BookingConfig fromProperties(Properties props) {
        Builder b = builder();
        if (props.containsKey("preset.id")) {
            b.presetId(props.getProperty("preset.id"));
        }
        if (props.containsKey("business.name")) {
            b.businessName(props.getProperty("business.name"));
        }
        if (props.containsKey("currency.symbol")) {
            b.currencySymbol(props.getProperty("currency.symbol"));
        }
        if (props.containsKey("session.capacity")) {
            b.sessionCapacity(Integer.parseInt(props.getProperty("session.capacity").trim()));
        }
        if (props.containsKey("schedule.weeks")) {
            b.totalWeeks(Integer.parseInt(props.getProperty("schedule.weeks").trim()));
        }
        if (props.containsKey("schedule.weeksPerPeriod")) {
            b.weeksPerPeriod(Integer.parseInt(props.getProperty("schedule.weeksPerPeriod").trim()));
        }
        if (props.containsKey("schedule.days")) {
            b.days(splitCsv(props.getProperty("schedule.days")));
        }
        if (props.containsKey("schedule.slots")) {
            b.slots(splitCsv(props.getProperty("schedule.slots")));
        }
        if (props.containsKey("offerings")) {
            b.offerings(parseOfferings(props.getProperty("offerings")));
        }
        if (props.containsKey("demo.seed")) {
            b.seedDemoData(Boolean.parseBoolean(props.getProperty("demo.seed").trim()));
        }
        if (props.containsKey("demo.members")) {
            b.demoMembers(Integer.parseInt(props.getProperty("demo.members").trim()));
        }
        if (props.containsKey("demo.completedBookings")) {
            b.demoCompletedBookings(Integer.parseInt(props.getProperty("demo.completedBookings").trim()));
        }
        return b.build();
    }

    private static List<String> splitCsv(String raw) {
        List<String> out = new ArrayList<>();
        if (raw == null || raw.isBlank()) {
            return out;
        }
        for (String part : raw.split(",")) {
            String trimmed = part.trim();
            if (!trimmed.isEmpty()) {
                out.add(trimmed);
            }
        }
        return out;
    }

    private static List<Offering> parseOfferings(String raw) {
        List<Offering> out = new ArrayList<>();
        if (raw == null || raw.isBlank()) {
            return out;
        }
        String[] palette = {"#FF5C35", "#007C83", "#7C5CE7", "#E69A25", "#2563EB", "#16856B"};
        int idx = 0;
        for (String item : raw.split(";")) {
            String trimmed = item.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            String[] parts = trimmed.split("\\|");
            if (parts.length < 3 || parts.length > 4) {
                throw new IllegalArgumentException(
                        "Invalid offering entry '" + trimmed + "'. Expected CODE|Display Name|price");
            }
            String color = parts.length == 4 ? parts[3] : palette[idx % palette.length];
            out.add(new Offering(parts[0], parts[1], Double.parseDouble(parts[2].trim()), color));
            idx++;
        }
        return out;
    }

    public static final class Builder {
        private String presetId = "custom";
        private String businessName = "Northside Studio";
        private String currencySymbol = "$";
        private int sessionCapacity = 6;
        private int totalWeeks = 6;
        private int weeksPerPeriod = 3;
        private List<String> days = List.of("Monday", "Wednesday", "Friday");
        private List<String> slots = List.of("Morning", "Midday", "Evening");
        private List<Offering> offerings = List.of(
                new Offering("PILATES", "Pilates", 12.00, "#FF5C35"),
                new Offering("SPIN", "Spin Class", 14.00, "#007C83")
        );
        private boolean seedDemoData = false;
        private int demoMembers = 10;
        private int demoCompletedBookings = 20;

        public Builder presetId(String v) { this.presetId = v; return this; }
        public Builder businessName(String v) { this.businessName = v; return this; }
        public Builder currencySymbol(String v) { this.currencySymbol = v; return this; }
        public Builder sessionCapacity(int v) { this.sessionCapacity = v; return this; }
        public Builder totalWeeks(int v) { this.totalWeeks = v; return this; }
        public Builder weeksPerPeriod(int v) { this.weeksPerPeriod = v; return this; }
        public Builder days(List<String> v) { this.days = v; return this; }
        public Builder slots(List<String> v) { this.slots = v; return this; }
        public Builder offerings(List<Offering> v) { this.offerings = v; return this; }
        public Builder seedDemoData(boolean v) { this.seedDemoData = v; return this; }
        public Builder demoMembers(int v) { this.demoMembers = v; return this; }
        public Builder demoCompletedBookings(int v) { this.demoCompletedBookings = v; return this; }

        public BookingConfig build() {
            return new BookingConfig(this);
        }
    }
}
