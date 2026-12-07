package bookingengine.persistence;

import bookingengine.config.BookingConfig;
import bookingengine.core.BookingException;
import bookingengine.core.BookingManager;
import bookingengine.model.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/**
 * Atomic JSON snapshot persistence for BookingManager state.
 */
public final class StateStore {
    private StateStore() {}

    public static void save(Path path, BookingManager manager) throws IOException {
        Objects.requireNonNull(path, "Path is required");
        Objects.requireNonNull(manager, "BookingManager is required");
        Path parent = path.getParent();
        if (parent != null) {
            Files.createDirectories(parent);
        }

        Map<String, Object> root = new LinkedHashMap<>();
        root.put("memberCounter", manager.getMemberCounter());
        root.put("reservationCounter", manager.getReservationCounter());
        root.put("config", configToMap(manager.getConfig()));

        List<Map<String, Object>> membersList = new ArrayList<>();
        for (Member m : manager.getMembers()) {
            Map<String, Object> mm = new LinkedHashMap<>();
            mm.put("id", m.getId());
            mm.put("name", m.getName());
            mm.put("email", m.getEmail());
            mm.put("phone", m.getPhone());
            membersList.add(mm);
        }
        root.put("members", membersList);

        List<Map<String, Object>> sessionsList = new ArrayList<>();
        for (Session s : manager.getSessions()) {
            Map<String, Object> sm = new LinkedHashMap<>();
            sm.put("id", s.getId());
            sm.put("offeringCode", s.getOffering().getCode());
            sm.put("week", s.getWeek());
            sm.put("day", s.getDay());
            sm.put("slot", s.getSlot());
            sm.put("capacity", s.getCapacity());
            sm.put("booked", s.getCurrentAttendees());
            sessionsList.add(sm);
        }
        root.put("sessions", sessionsList);

        Map<String, Feedback> fbByResId = new HashMap<>();
        for (Feedback fb : manager.getFeedback()) {
            fbByResId.put(fb.getReservation().getId(), fb);
        }

        List<Map<String, Object>> resList = new ArrayList<>();
        for (Reservation r : manager.getReservations()) {
            Map<String, Object> rm = new LinkedHashMap<>();
            rm.put("id", r.getId());
            rm.put("memberId", r.getMember().getId());
            rm.put("sessionId", r.getSession().getId());
            rm.put("status", r.getStatus().name());
            Feedback fb = fbByResId.get(r.getId());
            if (fb != null) {
                rm.put("rating", fb.getRating());
                rm.put("review", fb.getComment());
            }
            resList.add(rm);
        }
        root.put("reservations", resList);

        String json = JsonCodec.stringify(root);
        Path tmp = path.resolveSibling(path.getFileName() + ".tmp");
        Files.writeString(tmp, json, StandardCharsets.UTF_8);
        try {
            Files.move(tmp, path, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(tmp, path, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    @SuppressWarnings("unchecked")
    public static BookingManager load(Path path) throws IOException {
        String raw = Files.readString(path, StandardCharsets.UTF_8);
        Map<String, Object> root = JsonCodec.parseObject(raw);

        BookingConfig cfg = mapToConfig((Map<String, Object>) root.get("config"));
        BookingManager manager = BookingManager.createEmpty(cfg);

        Map<String, Offering> offeringByCode = new LinkedHashMap<>();
        for (Offering o : cfg.getOfferings()) {
            offeringByCode.put(o.getCode(), o);
        }

        List<Member> members = new ArrayList<>();
        Map<String, Member> memberMap = new HashMap<>();
        for (Object item : (List<Object>) root.get("members")) {
            Map<String, Object> mm = (Map<String, Object>) item;
            Member m = new Member(
                    str(mm.get("id")),
                    str(mm.get("name")),
                    strOrEmpty(mm.get("email")),
                    strOrEmpty(mm.get("phone"))
            );
            members.add(m);
            memberMap.put(m.getId(), m);
        }

        List<Session> sessions = new ArrayList<>();
        Map<String, Session> sessionMap = new HashMap<>();
        for (Object item : (List<Object>) root.get("sessions")) {
            Map<String, Object> sm = (Map<String, Object>) item;
            String code = str(sm.get("offeringCode"));
            Offering o = offeringByCode.getOrDefault(code, cfg.getOfferings().get(0));
            Session s = new Session(
                    str(sm.get("id")),
                    o,
                    asInt(sm.get("week")),
                    str(sm.get("day")),
                    str(sm.get("slot")),
                    asInt(sm.get("capacity"))
            );
            sessions.add(s);
            sessionMap.put(s.getId(), s);
        }

        List<Reservation> reservations = new ArrayList<>();
        List<Feedback> feedbackList = new ArrayList<>();
        for (Object item : (List<Object>) root.get("reservations")) {
            Map<String, Object> rm = (Map<String, Object>) item;
            Member member = memberMap.get(str(rm.get("memberId")));
            Session session = sessionMap.get(str(rm.get("sessionId")));
            if (member == null || session == null) continue;

            ReservationStatus status = ReservationStatus.valueOf(str(rm.get("status")));
            Reservation r = new Reservation(str(rm.get("id")), member, session);
            r.setStatus(status);
            reservations.add(r);

            if (status == ReservationStatus.ACTIVE || status == ReservationStatus.COMPLETED) {
                try {
                    session.addAttendee();
                } catch (BookingException ignored) {
                }
            }
            if (status == ReservationStatus.COMPLETED && rm.containsKey("rating")) {
                feedbackList.add(new Feedback(r, asInt(rm.get("rating")), strOrEmpty(rm.get("review"))));
            }
        }

        int mCounter = root.containsKey("memberCounter") ? asInt(root.get("memberCounter")) : members.size() + 1;
        int rCounter = root.containsKey("reservationCounter") ? asInt(root.get("reservationCounter")) : 1000 + reservations.size();
        manager.restoreState(members, sessions, reservations, feedbackList, mCounter, rCounter);
        return manager;
    }

    public static Map<String, Object> configToMap(BookingConfig cfg) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", cfg.getPresetId());
        map.put("name", cfg.getBusinessName());
        map.put("shortName", cfg.getShortName());
        map.put("currency", cfg.getCurrencySymbol());
        map.put("capacity", cfg.getSessionCapacity());
        map.put("totalWeeks", cfg.getTotalWeeks());
        map.put("weeksPerPeriod", cfg.getWeeksPerPeriod());
        map.put("days", cfg.getDays());
        map.put("slots", cfg.getSlots());
        List<Map<String, Object>> offs = new ArrayList<>();
        for (Offering o : cfg.getOfferings()) {
            Map<String, Object> om = new LinkedHashMap<>();
            om.put("code", o.getCode());
            om.put("name", o.getDisplayName());
            om.put("price", o.getPrice());
            om.put("color", o.getColor());
            offs.add(om);
        }
        map.put("offerings", offs);
        return map;
    }

    @SuppressWarnings("unchecked")
    public static BookingConfig mapToConfig(Map<String, Object> map) {
        List<String> days = new ArrayList<>();
        for (Object d : (List<Object>) map.get("days")) {
            days.add(String.valueOf(d));
        }
        List<String> slots = new ArrayList<>();
        for (Object s : (List<Object>) map.get("slots")) {
            slots.add(String.valueOf(s));
        }
        List<Offering> offerings = new ArrayList<>();
        for (Object item : (List<Object>) map.get("offerings")) {
            Map<String, Object> om = (Map<String, Object>) item;
            offerings.add(new Offering(
                    str(om.get("code")),
                    str(om.get("name")),
                    ((Number) om.get("price")).doubleValue(),
                    strOrEmpty(om.get("color"))
            ));
        }
        return BookingConfig.builder()
                .presetId(strOrEmpty(map.get("id")).isEmpty() ? "custom" : str(map.get("id")))
                .businessName(str(map.get("name")))
                .currencySymbol(map.get("currency") == null ? "$" : String.valueOf(map.get("currency")))
                .sessionCapacity(asInt(map.get("capacity")))
                .totalWeeks(asInt(map.get("totalWeeks")))
                .weeksPerPeriod(asInt(map.get("weeksPerPeriod")))
                .days(days)
                .slots(slots)
                .offerings(offerings)
                .seedDemoData(false)
                .build();
    }

    private static String str(Object o) {
        if (o == null) throw new IllegalArgumentException("Missing required string field");
        return String.valueOf(o);
    }

    private static String strOrEmpty(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    private static int asInt(Object o) {
        if (o instanceof Number n) return n.intValue();
        return Integer.parseInt(String.valueOf(o));
    }
}
