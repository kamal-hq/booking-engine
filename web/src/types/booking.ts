export type PresetId = "studio" | "tutoring" | "custom" | (string & {});
export type ReservationStatus = "ACTIVE" | "COMPLETED" | "CANCELLED";

export interface Offering {
  code: string;
  name: string;
  price: number;
  color: string;
}

export interface BusinessConfig {
  id: PresetId;
  name: string;
  shortName: string;
  currency: string;
  capacity: number;
  totalWeeks: number;
  weeksPerPeriod: number;
  days: string[];
  slots: string[];
  offerings: Offering[];
}

export interface Session {
  id: string;
  offeringCode: string;
  week: number;
  day: string;
  slot: string;
  booked: number;
  capacity: number;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface Reservation {
  id: string;
  memberId: string;
  sessionId: string;
  status: ReservationStatus;
  rating?: number;
  review?: string;
}

export interface SessionReportRow {
  sessionId: string;
  offeringCode: string;
  offeringName: string;
  week: number;
  day: string;
  slot: string;
  price: number;
  capacity: number;
  booked: number;
  attended: number;
  avgRating: number;
}

export interface OfferingRevenueRow {
  code: string;
  name: string;
  color: string;
  price: number;
  completedCount: number;
  revenue: number;
}

export interface PeriodReport {
  period: number;
  totalPeriods: number;
  rows: SessionReportRow[];
  revenueByOffering: OfferingRevenueRow[];
  topOffering: OfferingRevenueRow | null;
  totalRevenue: number;
  totalAttended: number;
  overallAvgRating: number;
}

export interface BookingSnapshot {
  config: BusinessConfig;
  members: Member[];
  sessions: Session[];
  reservations: Reservation[];
}
