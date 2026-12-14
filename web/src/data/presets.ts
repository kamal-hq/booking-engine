import type { BookingSnapshot, BusinessConfig, Member, Reservation, Session } from "../types/booking";

export const PALETTE = ["#FF5C35", "#007C83", "#7C5CE7", "#E69A25", "#2563EB", "#16856B"];

export const PRESETS: Record<"studio" | "tutoring", BusinessConfig> = {
  studio: {
    id: "studio",
    name: "Northside Studio",
    shortName: "NS",
    currency: "$",
    capacity: 6,
    totalWeeks: 6,
    weeksPerPeriod: 3,
    days: ["Monday", "Wednesday", "Friday"],
    slots: ["Morning", "Midday", "Evening"],
    offerings: [
      { code: "PIL", name: "Reformer Pilates", price: 32, color: "#FF5C35" },
      { code: "SPN", name: "Spin Class", price: 26, color: "#007C83" },
      { code: "HIT", name: "HIIT Circuit", price: 24, color: "#7C5CE7" },
      { code: "MOB", name: "Mobility & Stretch", price: 20, color: "#E69A25" },
    ],
  },
  tutoring: {
    id: "tutoring",
    name: "Maple Tutoring Centre",
    shortName: "MT",
    currency: "Rs ",
    capacity: 3,
    totalWeeks: 8,
    weeksPerPeriod: 4,
    days: ["Monday", "Tuesday", "Wednesday", "Thursday"],
    slots: ["09:00", "11:00", "14:00", "16:00"],
    offerings: [
      { code: "MAT", name: "Mathematics", price: 1800, color: "#FF5C35" },
      { code: "PHY", name: "Physics", price: 2000, color: "#007C83" },
      { code: "COD", name: "Intro to Coding", price: 2400, color: "#7C5CE7" },
    ],
  },
};

export const DEMO_MEMBERS: Member[] = [
  { id: "M-01", name: "Maya Chen", email: "maya.chen@example.com", phone: "+1 416 555 0192" },
  { id: "M-02", name: "Noah Williams", email: "noah.w@example.com", phone: "+1 647 555 0144" },
  { id: "M-03", name: "Amelia Hart", email: "amelia.h@example.com", phone: "+1 905 555 0121" },
  { id: "M-04", name: "Leo Park", email: "leo.park@example.com", phone: "+1 416 555 0177" },
  { id: "M-05", name: "Sofia Reyes", email: "sofia.r@example.com", phone: "+1 647 555 0163" },
  { id: "M-06", name: "Ethan Bell", email: "ethan.b@example.com", phone: "+1 905 555 0108" },
  { id: "M-07", name: "Priya Nair", email: "priya.n@example.com", phone: "+1 416 555 0134" },
  { id: "M-08", name: "Lucas Meyer", email: "lucas.m@example.com", phone: "+1 647 555 0159" },
];

const DEMO_REVIEWS = [
  "A calm, focused session. Exactly what I needed.",
  "Great energy and very clear pacing throughout.",
  "Well structured and welcoming for all levels.",
  "Strong progression and helpful feedback.",
  "Consistent quality and smooth scheduling.",
];

export function computeShortName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "BE";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function generateSchedule(config: BusinessConfig): Session[] {
  const sessions: Session[] = [];
  let idx = 1;
  for (let week = 1; week <= config.totalWeeks; week++) {
    for (const day of config.days) {
      for (const slot of config.slots) {
        const offering = config.offerings[(idx - 1) % config.offerings.length];
        sessions.push({
          id: `S-${String(idx).padStart(3, "0")}`,
          offeringCode: offering.code,
          week,
          day,
          slot,
          booked: 0,
          capacity: config.capacity,
        });
        idx++;
      }
    }
  }
  return sessions;
}

export function seedPresetSnapshot(presetId: "studio" | "tutoring"): BookingSnapshot {
  const config: BusinessConfig = {
    ...PRESETS[presetId],
    days: [...PRESETS[presetId].days],
    slots: [...PRESETS[presetId].slots],
    offerings: PRESETS[presetId].offerings.map((o) => ({ ...o })),
  };
  const members = DEMO_MEMBERS.map((m) => ({ ...m }));
  const sessions = generateSchedule(config);
  const reservations: Reservation[] = [];
  let resCounter = 1000;

  const tryBook = (memberIdx: number, sessionIdx: number, status: Reservation["status"], seedIdx: number) => {
    const member = members[memberIdx % members.length];
    const session = sessions[sessionIdx % sessions.length];
    if (!member || !session || session.booked >= session.capacity) return;

    const conflict = reservations.some((r) => {
      if (r.memberId !== member.id || r.status !== "ACTIVE") return false;
      const booked = sessions.find((s) => s.id === r.sessionId);
      if (!booked) return false;
      return booked.id === session.id || (booked.week === session.week && booked.day === session.day && booked.slot === session.slot);
    });
    if (conflict) return;

    const id = `R-${resCounter++}`;
    if (status === "CANCELLED") {
      reservations.push({ id, memberId: member.id, sessionId: session.id, status: "CANCELLED" });
      return;
    }

    session.booked += 1;
    if (status === "COMPLETED") {
      reservations.push({
        id,
        memberId: member.id,
        sessionId: session.id,
        status: "COMPLETED",
        rating: 4 + (seedIdx % 2),
        review: DEMO_REVIEWS[seedIdx % DEMO_REVIEWS.length],
      });
    } else {
      reservations.push({ id, memberId: member.id, sessionId: session.id, status: "ACTIVE" });
    }
  };

  // Seed completed bookings across Period 1
  for (let i = 0; i < Math.min(12, sessions.length); i++) {
    tryBook(i, i, "COMPLETED", i);
    if (i < 5) {
      tryBook(i + 2, i, "COMPLETED", i + 1);
    }
  }

  // Fill session 1 (S-002) to full capacity if possible so UI demonstrates "Full" state
  for (let m = 0; m < config.capacity; m++) {
    tryBook(m, 1, "ACTIVE", m);
  }

  // Seed active bookings across upcoming sessions
  for (let i = 0; i < Math.min(8, sessions.length); i++) {
    tryBook(i + 1, i + 2, "ACTIVE", i);
  }

  // Seed a couple of cancelled reservations
  tryBook(4, 3, "CANCELLED", 0);
  tryBook(5, 4, "CANCELLED", 1);

  return { config, members, sessions, reservations };
}
