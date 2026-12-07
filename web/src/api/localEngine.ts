import { computeShortName, generateSchedule, seedPresetSnapshot } from "../data/presets";
import type {
  BookingSnapshot,
  BusinessConfig,
  Member,
  OfferingRevenueRow,
  PeriodReport,
  Reservation,
  SessionReportRow,
} from "../types/booking";

export interface BookingApiClient {
  readonly modeLabel: string;
  getSnapshot(): Promise<BookingSnapshot>;
  getReport(period: number): Promise<PeriodReport>;
  book(memberId: string, sessionId: string): Promise<BookingSnapshot>;
  changeReservation(reservationId: string, newSessionId: string): Promise<BookingSnapshot>;
  cancelReservation(reservationId: string): Promise<BookingSnapshot>;
  markAttended(reservationId: string, rating: number, review: string): Promise<BookingSnapshot>;
  addMember(name: string, email: string, phone: string): Promise<{ snapshot: BookingSnapshot; member: Member }>;
  updateMember(id: string, name: string, email: string, phone: string): Promise<BookingSnapshot>;
  saveConfig(config: BusinessConfig): Promise<BookingSnapshot>;
  applyPreset(presetId: "studio" | "tutoring"): Promise<BookingSnapshot>;
  resetDemoData(): Promise<BookingSnapshot>;
}

const STORAGE_KEY = "booking_engine_state_v1";

function cloneSnapshot(s: BookingSnapshot): BookingSnapshot {
  return {
    config: {
      ...s.config,
      days: [...s.config.days],
      slots: [...s.config.slots],
      offerings: s.config.offerings.map((o) => ({ ...o })),
    },
    members: s.members.map((m) => ({ ...m })),
    sessions: s.sessions.map((sess) => ({ ...sess })),
    reservations: s.reservations.map((r) => ({ ...r })),
  };
}

export function totalPeriodsFor(config: BusinessConfig): number {
  return Math.max(1, Math.ceil(config.totalWeeks / Math.max(1, config.weeksPerPeriod)));
}

export function sessionPeriod(week: number, weeksPerPeriod: number): number {
  return Math.floor((week - 1) / Math.max(1, weeksPerPeriod)) + 1;
}

export function computePeriodReport(snapshot: BookingSnapshot, period: number): PeriodReport {
  const totalPeriods = totalPeriodsFor(snapshot.config);
  if (period < 1 || period > totalPeriods) {
    throw new Error(`Period must be between 1 and ${totalPeriods}, got: ${period}`);
  }

  const offeringMap = new Map(snapshot.config.offerings.map((o) => [o.code, o]));
  const periodSessions = snapshot.sessions.filter(
    (s) => sessionPeriod(s.week, snapshot.config.weeksPerPeriod) === period,
  );

  const rows: SessionReportRow[] = periodSessions.map((session) => {
    const offering = offeringMap.get(session.offeringCode) ?? snapshot.config.offerings[0];
    const completedForSession = snapshot.reservations.filter(
      (r) => r.sessionId === session.id && r.status === "COMPLETED",
    );
    const rated = completedForSession.filter((r) => typeof r.rating === "number");
    const avgRating =
      rated.length > 0 ? rated.reduce((sum, r) => sum + (r.rating ?? 0), 0) / rated.length : 0;

    return {
      sessionId: session.id,
      offeringCode: offering?.code ?? session.offeringCode,
      offeringName: offering?.name ?? session.offeringCode,
      week: session.week,
      day: session.day,
      slot: session.slot,
      price: offering?.price ?? 0,
      capacity: session.capacity,
      booked: session.booked,
      attended: completedForSession.length,
      avgRating,
    };
  });

  const revenueMap = new Map<string, OfferingRevenueRow>();
  for (const o of snapshot.config.offerings) {
    revenueMap.set(o.code, {
      code: o.code,
      name: o.name,
      color: o.color,
      price: o.price,
      completedCount: 0,
      revenue: 0,
    });
  }

  const sessionMap = new Map(snapshot.sessions.map((s) => [s.id, s]));
  for (const res of snapshot.reservations) {
    if (res.status !== "COMPLETED") continue;
    const session = sessionMap.get(res.sessionId);
    if (!session || sessionPeriod(session.week, snapshot.config.weeksPerPeriod) !== period) continue;
    const row = revenueMap.get(session.offeringCode);
    if (row) {
      row.completedCount += 1;
      row.revenue += row.price;
    }
  }

  const revenueByOffering = Array.from(revenueMap.values());
  let topOffering: OfferingRevenueRow | null = null;
  for (const item of revenueByOffering) {
    if (item.revenue > 0 && (!topOffering || item.revenue > topOffering.revenue)) {
      topOffering = item;
    }
  }

  const totalRevenue = revenueByOffering.reduce((sum, r) => sum + r.revenue, 0);
  const totalAttended = rows.reduce((sum, r) => sum + r.attended, 0);

  const allCompletedInPeriod = snapshot.reservations.filter((r) => {
    if (r.status !== "COMPLETED" || typeof r.rating !== "number") return false;
    const sess = sessionMap.get(r.sessionId);
    return sess ? sessionPeriod(sess.week, snapshot.config.weeksPerPeriod) === period : false;
  });
  const overallAvgRating =
    allCompletedInPeriod.length > 0
      ? allCompletedInPeriod.reduce((sum, r) => sum + (r.rating ?? 0), 0) / allCompletedInPeriod.length
      : 0;

  return {
    period,
    totalPeriods,
    rows,
    revenueByOffering,
    topOffering,
    totalRevenue,
    totalAttended,
    overallAvgRating,
  };
}

export function validateConfig(cfg: BusinessConfig): void {
  if (!cfg.name.trim()) throw new Error("Business name cannot be blank.");
  if (cfg.capacity < 1) throw new Error("Session capacity must be at least 1.");
  if (cfg.totalWeeks < 1) throw new Error("Total weeks must be at least 1.");
  if (cfg.weeksPerPeriod < 1) throw new Error("Weeks per period must be at least 1.");
  if (cfg.days.length === 0) throw new Error("At least one schedule day is required.");
  if (cfg.slots.length === 0) throw new Error("At least one time slot is required.");
  if (cfg.offerings.length === 0) throw new Error("At least one offering is required.");

  const seenCodes = new Set<string>();
  for (const o of cfg.offerings) {
    const code = o.code.trim().toUpperCase();
    if (!code) throw new Error("Offering code cannot be blank.");
    if (!o.name.trim()) throw new Error(`Offering name for ${code} cannot be blank.`);
    if (Number.isNaN(o.price) || o.price < 0) throw new Error(`Price for ${o.name} must be >= 0.`);
    if (seenCodes.has(code)) throw new Error(`Duplicate offering code: ${code}`);
    seenCodes.add(code);
  }
}

export class LocalBookingClient implements BookingApiClient {
  readonly modeLabel = "Demo mode · Local";
  private state: BookingSnapshot;

  constructor() {
    this.state = this.load();
  }

  private load(): BookingSnapshot {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BookingSnapshot;
        if (parsed && parsed.config && Array.isArray(parsed.sessions) && Array.isArray(parsed.members)) {
          return parsed;
        }
      }
    } catch {
      // Fall back to freshly seeded studio preset
    }
    const fresh = seedPresetSnapshot("studio");
    this.persist(fresh);
    return fresh;
  }

  private persist(next: BookingSnapshot): void {
    this.state = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues in restricted browser modes
    }
  }

  private nextMemberId(members: Member[]): string {
    let maxNum = 0;
    for (const m of members) {
      const n = Number.parseInt(m.id.replace(/\D+/g, ""), 10);
      if (!Number.isNaN(n)) maxNum = Math.max(maxNum, n);
    }
    return `M-${String(maxNum + 1).padStart(2, "0")}`;
  }

  private nextReservationId(reservations: Reservation[]): string {
    let maxNum = 999;
    for (const r of reservations) {
      const n = Number.parseInt(r.id.replace(/\D+/g, ""), 10);
      if (!Number.isNaN(n)) maxNum = Math.max(maxNum, n);
    }
    return `R-${maxNum + 1}`;
  }

  private checkConflicts(
    snapshot: BookingSnapshot,
    memberId: string,
    targetSessionId: string,
    ignoreReservationId?: string,
  ): void {
    const target = snapshot.sessions.find((s) => s.id === targetSessionId);
    if (!target) throw new Error("Selected session not found.");
    const offeringByCode = new Map(snapshot.config.offerings.map((o) => [o.code, o.name]));

    for (const existing of snapshot.reservations) {
      if (existing.memberId !== memberId || existing.status !== "ACTIVE") continue;
      if (ignoreReservationId && existing.id === ignoreReservationId) continue;

      const booked = snapshot.sessions.find((s) => s.id === existing.sessionId);
      if (!booked) continue;
      if (booked.id === target.id) {
        throw new Error("You have already booked this session.");
      }
      if (
        booked.week === target.week &&
        booked.day.toLowerCase() === target.day.toLowerCase() &&
        booked.slot.toLowerCase() === target.slot.toLowerCase()
      ) {
        const name = offeringByCode.get(booked.offeringCode) ?? booked.offeringCode;
        throw new Error(`Time conflict! You are already booked for ${name} at this time.`);
      }
    }
  }

  async getSnapshot(): Promise<BookingSnapshot> {
    return cloneSnapshot(this.state);
  }

  async getReport(period: number): Promise<PeriodReport> {
    return computePeriodReport(this.state, period);
  }

  async book(memberId: string, sessionId: string): Promise<BookingSnapshot> {
    const next = cloneSnapshot(this.state);
    const member = next.members.find((m) => m.id === memberId);
    if (!member) throw new Error("Selected member not found.");
    const session = next.sessions.find((s) => s.id === sessionId);
    if (!session) throw new Error("Selected session not found.");
    if (session.booked >= session.capacity) {
      throw new Error("The selected session is currently full.");
    }
    this.checkConflicts(next, memberId, sessionId);

    session.booked += 1;
    next.reservations.unshift({
      id: this.nextReservationId(next.reservations),
      memberId,
      sessionId,
      status: "ACTIVE",
    });
    this.persist(next);
    return cloneSnapshot(next);
  }

  async changeReservation(reservationId: string, newSessionId: string): Promise<BookingSnapshot> {
    const next = cloneSnapshot(this.state);
    const res = next.reservations.find((r) => r.id === reservationId);
    if (!res) throw new Error("Reservation ID not found.");
    if (res.status !== "ACTIVE") throw new Error("Only ACTIVE reservations can be changed.");

    const oldSession = next.sessions.find((s) => s.id === res.sessionId);
    const newSession = next.sessions.find((s) => s.id === newSessionId);
    if (!newSession) throw new Error("The selected new session was not found.");
    if (newSession.booked >= newSession.capacity) {
      throw new Error("The selected session is currently full.");
    }
    this.checkConflicts(next, res.memberId, newSessionId, res.id);

    if (oldSession && oldSession.booked > 0) oldSession.booked -= 1;
    newSession.booked += 1;
    res.sessionId = newSessionId;
    this.persist(next);
    return cloneSnapshot(next);
  }

  async cancelReservation(reservationId: string): Promise<BookingSnapshot> {
    const next = cloneSnapshot(this.state);
    const res = next.reservations.find((r) => r.id === reservationId);
    if (!res) throw new Error("Reservation ID not found.");
    if (res.status !== "ACTIVE") throw new Error("Only ACTIVE reservations can be cancelled.");

    const session = next.sessions.find((s) => s.id === res.sessionId);
    if (session && session.booked > 0) session.booked -= 1;
    res.status = "CANCELLED";
    this.persist(next);
    return cloneSnapshot(next);
  }

  async markAttended(reservationId: string, rating: number, review: string): Promise<BookingSnapshot> {
    if (rating < 1 || rating > 5) {
      throw new Error("Rating must be between 1 and 5.");
    }
    const next = cloneSnapshot(this.state);
    const res = next.reservations.find((r) => r.id === reservationId);
    if (!res) throw new Error("Reservation ID not found.");
    if (res.status !== "ACTIVE") throw new Error("Reservation is not active.");

    res.status = "COMPLETED";
    res.rating = rating;
    res.review = review.trim();
    this.persist(next);
    return cloneSnapshot(next);
  }

  async addMember(
    name: string,
    email: string,
    phone: string,
  ): Promise<{ snapshot: BookingSnapshot; member: Member }> {
    if (!name.trim()) throw new Error("Member full name is required.");
    const next = cloneSnapshot(this.state);
    const member: Member = {
      id: this.nextMemberId(next.members),
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
    };
    next.members.push(member);
    this.persist(next);
    return { snapshot: cloneSnapshot(next), member };
  }

  async updateMember(id: string, name: string, email: string, phone: string): Promise<BookingSnapshot> {
    if (!name.trim()) throw new Error("Member full name is required.");
    const next = cloneSnapshot(this.state);
    const member = next.members.find((m) => m.id === id);
    if (!member) throw new Error("Member not found.");
    member.name = name.trim();
    member.email = email.trim();
    member.phone = phone.trim();
    this.persist(next);
    return cloneSnapshot(next);
  }

  async saveConfig(nextConfigRaw: BusinessConfig): Promise<BookingSnapshot> {
    const normalized: BusinessConfig = {
      ...nextConfigRaw,
      name: nextConfigRaw.name.trim(),
      shortName: computeShortName(nextConfigRaw.name),
      days: nextConfigRaw.days.map((d) => d.trim()).filter(Boolean),
      slots: nextConfigRaw.slots.map((s) => s.trim()).filter(Boolean),
      offerings: nextConfigRaw.offerings.map((o) => ({
        ...o,
        code: o.code.trim().toUpperCase(),
        name: o.name.trim(),
      })),
    };
    validateConfig(normalized);

    const prev = this.state.config;
    const gridChanged =
      prev.totalWeeks !== normalized.totalWeeks ||
      prev.days.join("|") !== normalized.days.join("|") ||
      prev.slots.join("|") !== normalized.slots.join("|");

    const nextCodeSet = new Set(normalized.offerings.map((o) => o.code));
    const offeringRemoved = this.state.sessions.some((s) => !nextCodeSet.has(s.offeringCode));

    const next = cloneSnapshot(this.state);
    next.config = normalized;

    if (gridChanged || offeringRemoved) {
      next.sessions = generateSchedule(normalized);
      next.reservations = [];
    } else {
      for (const s of next.sessions) {
        s.capacity = normalized.capacity;
      }
    }

    this.persist(next);
    return cloneSnapshot(next);
  }

  async applyPreset(presetId: "studio" | "tutoring"): Promise<BookingSnapshot> {
    const fresh = seedPresetSnapshot(presetId);
    this.persist(fresh);
    return cloneSnapshot(fresh);
  }

  async resetDemoData(): Promise<BookingSnapshot> {
    const targetPreset = this.state.config.id === "tutoring" ? "tutoring" : "studio";
    const fresh = seedPresetSnapshot(targetPreset);
    this.persist(fresh);
    return cloneSnapshot(fresh);
  }
}
