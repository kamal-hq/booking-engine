package bookingengine.persistence;

import org.junit.Test;

import java.util.List;
import java.util.Map;

import static org.junit.Assert.*;

public class JsonCodecTest {

    @Test
    public void testRoundTripNestedObjectsAndArrays() {
        Map<String, Object> input = Map.of(
                "name", "Northside \"Studio\"\nLine2",
                "capacity", 6,
                "active", true,
                "tags", List.of("a", "b")
        );

        String json = JsonCodec.stringify(input);
        Map<String, Object> parsed = JsonCodec.parseObject(json);

        assertEquals("Northside \"Studio\"\nLine2", parsed.get("name"));
        assertEquals(6L, ((Number) parsed.get("capacity")).longValue());
        assertEquals(Boolean.TRUE, parsed.get("active"));
        assertEquals(List.of("a", "b"), parsed.get("tags"));
    }

    @Test(expected = IllegalArgumentException.class)
    public void testInvalidJsonThrows() {
        JsonCodec.parse("{invalid");
    }
}
