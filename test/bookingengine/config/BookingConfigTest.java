package bookingengine.config;

import org.junit.Test;

import java.util.List;
import java.util.Properties;

import static org.junit.Assert.*;

public class BookingConfigTest {

    @Test
    public void testFromPropertiesParsesOfferingsDaysSlotsAndPeriods() {
        Properties props = new Properties();
        props.setProperty("business.name", "Test Hub");
        props.setProperty("currency.symbol", "EUR ");
        props.setProperty("session.capacity", "5");
        props.setProperty("schedule.weeks", "7");
        props.setProperty("schedule.weeksPerPeriod", "3");
        props.setProperty("schedule.days", "Tue, Thu");
        props.setProperty("schedule.slots", "AM, PM");
        props.setProperty("offerings", "A|Alpha|10.50;B|Beta|25.00");
        props.setProperty("demo.seed", "false");

        BookingConfig cfg = BookingConfig.fromProperties(props);

        assertEquals("Test Hub", cfg.getBusinessName());
        assertEquals("EUR ", cfg.getCurrencySymbol());
        assertEquals(5, cfg.getSessionCapacity());
        assertEquals(3, cfg.periodCount());
        assertEquals(List.of("Tue", "Thu"), cfg.getDays());
        assertEquals(List.of("AM", "PM"), cfg.getSlots());
        assertEquals(2, cfg.getOfferings().size());
        assertEquals("Alpha", cfg.getOfferings().get(0).getDisplayName());
        assertEquals(25.00, cfg.getOfferings().get(1).getPrice(), 0.001);
        assertFalse(cfg.isSeedDemoData());
    }

    @Test(expected = IllegalArgumentException.class)
    public void testInvalidZeroCapacityThrows() {
        BookingConfig.builder().sessionCapacity(0).build();
    }

    @Test(expected = IllegalArgumentException.class)
    public void testNegativeOfferingPriceThrows() {
        Properties props = new Properties();
        props.setProperty("offerings", "BAD|Bad Offering|-5.0");
        BookingConfig.fromProperties(props);
    }

    @Test(expected = IllegalArgumentException.class)
    public void testEmptyDaysThrows() {
        BookingConfig.builder().days(List.of()).build();
    }
}
