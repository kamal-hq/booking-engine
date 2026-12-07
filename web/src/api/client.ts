import {
  LocalBookingClient,
  readStoredCustomBusinesses,
  validateConfig,
  writeStoredCustomBusinesses,
  type BookingApiClient,
} from "./localEngine";
import { computeShortName, PRESETS } from "../data/presets";
import type { BookingSnapshot, BusinessConfig, Member, PeriodReport } from "../types/booking";

export class HttpBookingClient implements BookingApiClient {
  readonly modeLabel = "API mode · Java";
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      ...init,
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  }

  getSnapshot(): Promise<BookingSnapshot> {
    return this.request<BookingSnapshot>("/api/v1/state");
  }

  getReport(period: number): Promise<PeriodReport> {
    return this.request<PeriodReport>(`/api/v1/reports?period=${encodeURIComponent(period)}`);
  }

  book(memberId: string, sessionId: string): Promise<BookingSnapshot> {
    return this.request<BookingSnapshot>("/api/v1/reservations", {
      method: "POST",
      body: JSON.stringify({ memberId, sessionId }),
    });
  }

  changeReservation(reservationId: string, newSessionId: string): Promise<BookingSnapshot> {
    return this.request<BookingSnapshot>(`/api/v1/reservations/${encodeURIComponent(reservationId)}/change`, {
      method: "PATCH",
      body: JSON.stringify({ sessionId: newSessionId }),
    });
  }

  cancelReservation(reservationId: string): Promise<BookingSnapshot> {
    return this.request<BookingSnapshot>(`/api/v1/reservations/${encodeURIComponent(reservationId)}/cancel`, {
      method: "POST",
      body: "{}",
    });
  }

  markAttended(reservationId: string, rating: number, review: string): Promise<BookingSnapshot> {
    return this.request<BookingSnapshot>(`/api/v1/reservations/${encodeURIComponent(reservationId)}/attend`, {
      method: "POST",
      body: JSON.stringify({ rating, review }),
    });
  }

  async addMember(
    name: string,
    email: string,
    phone: string,
  ): Promise<{ snapshot: BookingSnapshot; member: Member }> {
    const member = await this.request<Member>("/api/v1/members", {
      method: "POST",
      body: JSON.stringify({ name, email, phone }),
    });
    const snapshot = await this.getSnapshot();
    return { snapshot, member };
  }

  updateMember(id: string, name: string, email: string, phone: string): Promise<BookingSnapshot> {
    return this.request<BookingSnapshot>(`/api/v1/members/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify({ name, email, phone }),
    });
  }

  async saveConfig(config: BusinessConfig): Promise<BookingSnapshot> {
    const snap = await this.request<BookingSnapshot>("/api/v1/config", {
      method: "PUT",
      body: JSON.stringify(config),
    });
    if (config.id.startsWith("biz-")) {
      const list = readStoredCustomBusinesses();
      const idx = list.findIndex((b) => b.id === config.id);
      if (idx >= 0) {
        list[idx] = { ...config, shortName: computeShortName(config.name) };
        writeStoredCustomBusinesses(list);
      }
    }
    return snap;
  }

  applyPreset(presetId: "studio" | "tutoring"): Promise<BookingSnapshot> {
    return this.request<BookingSnapshot>(`/api/v1/presets/${presetId}`, {
      method: "POST",
      body: "{}",
    });
  }

  resetDemoData(): Promise<BookingSnapshot> {
    return this.request<BookingSnapshot>("/api/v1/reset", {
      method: "POST",
      body: "{}",
    });
  }

  listCustomBusinesses(): BusinessConfig[] {
    return readStoredCustomBusinesses();
  }

  async createBusiness(config: BusinessConfig, _seedDemo: boolean): Promise<BookingSnapshot> {
    const normalized: BusinessConfig = {
      ...config,
      id: `biz-${Date.now()}`,
      name: config.name.trim(),
      shortName: computeShortName(config.name),
      days: config.days.map((d) => d.trim()).filter(Boolean),
      slots: config.slots.map((s) => s.trim()).filter(Boolean),
      offerings: config.offerings.map((o) => ({
        ...o,
        code: o.code.trim().toUpperCase(),
        name: o.name.trim(),
      })),
    };
    validateConfig(normalized);
    const list = readStoredCustomBusinesses();
    writeStoredCustomBusinesses([...list, normalized]);
    return this.saveConfig(normalized);
  }

  switchCustomBusiness(businessId: string): Promise<BookingSnapshot> {
    const biz = readStoredCustomBusinesses().find((b) => b.id === businessId);
    if (!biz) {
      return Promise.reject(new Error("Saved business not found."));
    }
    return this.saveConfig(biz);
  }

  async deleteCustomBusiness(businessId: string): Promise<BookingSnapshot> {
    const list = readStoredCustomBusinesses().filter((b) => b.id !== businessId);
    writeStoredCustomBusinesses(list);
    const current = await this.getSnapshot();
    if (current.config.id === businessId || current.config.name === PRESETS.studio.name) {
      return this.applyPreset("studio");
    }
    return current;
  }
}

export function createBookingClient(): BookingApiClient {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (configured) {
    return new HttpBookingClient(configured);
  }
  return new LocalBookingClient();
}

export type { BookingApiClient };
