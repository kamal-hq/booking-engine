import { useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  Check,
  Download,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Star,
  TicketCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { computePeriodReport, sessionPeriod, totalPeriodsFor, validateConfig } from "../api/localEngine";
import { PALETTE, PRESETS } from "../data/presets";
import type {
  BookingSnapshot,
  BusinessConfig,
  Member,
  Offering,
  PeriodReport,
  Reservation,
  ReservationStatus,
  Session,
} from "../types/booking";

export type Page = "Dashboard" | "Schedule" | "Bookings" | "Members" | "Reports" | "Settings";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const str = String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function DashboardView({
  snapshot,
  offering,
  openBooking,
  openMemberModal,
  go,
}: {
  snapshot: BookingSnapshot;
  offering: (code: string) => Offering;
  openBooking: (session?: Session) => void;
  openMemberModal: () => void;
  go: (page: Page) => void;
}) {
  const { config, sessions, members, reservations } = snapshot;
  const periodCount = totalPeriodsFor(config);
  const [periodFilter, setPeriodFilter] = useState<number | "ALL">(1);

  const visibleSessions =
    periodFilter === "ALL"
      ? sessions
      : sessions.filter((s) => sessionPeriod(s.week, config.weeksPerPeriod) === periodFilter);
  const visibleSessionIds = new Set(visibleSessions.map((s) => s.id));
  const visibleReservations = reservations.filter((r) => visibleSessionIds.has(r.sessionId));

  const activeCount = visibleReservations.filter((r) => r.status === "ACTIVE").length;
  const completed = visibleReservations.filter((r) => r.status === "COMPLETED");

  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const memberMap = new Map(members.map((m) => [m.id, m]));

  const revenue = completed.reduce((sum, r) => {
    const sess = sessionMap.get(r.sessionId);
    return sum + (sess ? offering(sess.offeringCode).price : 0);
  }, 0);

  const rated = completed.filter((r) => typeof r.rating === "number");
  const avgRating =
    rated.length > 0 ? rated.reduce((sum, r) => sum + (r.rating ?? 0), 0) / rated.length : 0;

  const totalSeats = visibleSessions.reduce((sum, s) => sum + s.capacity, 0);
  const bookedSeats = visibleSessions.reduce((sum, s) => sum + s.booked, 0);
  const occupancyPct = totalSeats > 0 ? Math.round((bookedSeats / totalSeats) * 100) : 0;
  const remainingSeats = Math.max(0, totalSeats - bookedSeats);

  const dayPlanSessions = visibleSessions.slice(0, 4);
  const latestFeedback = reservations.filter((r) => r.status === "COMPLETED" && r.review).slice(0, 2);

  return (
    <>
      <section className="dashboard-hero">
        <div className="hero-copy">
          <span className="hero-date">{config.name} · Schedule Overview</span>
          <h2>
            Plan smoothly.
            <br />
            <em>Fill every seat.</em>
          </h2>
          <p>
            Managing {sessions.length} scheduled sessions across {config.totalWeeks} weeks for {members.length} registered
            members.
          </p>
          <div className="hero-actions">
            <button type="button" onClick={() => openBooking()}>
              <Plus size={16} /> Book a session
            </button>
            <button type="button" onClick={() => go("Schedule")}>
              View schedule <span>→</span>
            </button>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />
          <div className="visual-board">
            <div className="board-top">
              <span />
              <span />
              <span />
              <b>{config.shortName}</b>
            </div>
            <div className="board-grid">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i className="marked" />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i className="marked coral" />
              <i />
              <i />
            </div>
          </div>
          {dayPlanSessions[0] && (
            <div className="visual-ticket">
              <span>{dayPlanSessions[0].slot}</span>
              <b>{offering(dayPlanSessions[0].offeringCode).name}</b>
              <small>
                {dayPlanSessions[0].booked} / {dayPlanSessions[0].capacity} seats
              </small>
            </div>
          )}
        </div>
      </section>

      <div className="dashboard-subhead">
        <div>
          <span>Performance</span>
          <h3>Your business, at a glance</h3>
        </div>
        <div className="period-tabs">
          {Array.from({ length: periodCount }, (_, idx) => idx + 1).map((p) => (
            <button
              type="button"
              key={p}
              className={periodFilter === p ? "active" : ""}
              onClick={() => setPeriodFilter(p)}
            >
              Period {p}
            </button>
          ))}
          <button
            type="button"
            className={periodFilter === "ALL" ? "active" : ""}
            onClick={() => setPeriodFilter("ALL")}
          >
            All periods
          </button>
        </div>
      </div>

      <section className="kpi-grid">
        <Kpi
          icon={<TicketCheck />}
          tone="orange"
          label="Active bookings"
          value={String(activeCount)}
          note={`${visibleReservations.length} total in selection`}
        />
        <Kpi
          icon={<BarChart3 />}
          tone="teal"
          label="Schedule occupancy"
          value={`${occupancyPct}%`}
          note={`${bookedSeats} of ${totalSeats} seats booked`}
          progress={occupancyPct}
        />
        <Kpi
          icon={<Sparkles />}
          tone="violet"
          label="Period revenue"
          value={`${config.currency}${revenue.toLocaleString()}`}
          note="From completed bookings"
        />
        <Kpi
          icon={<Star />}
          tone="amber"
          label="Average rating"
          value={rated.length > 0 ? avgRating.toFixed(1) : "—"}
          note={`${rated.length} verified reviews`}
          suffix={rated.length > 0 ? "/ 5.0" : undefined}
        />
      </section>

      <div className="quick-actions">
        <div>
          <b>Quick actions</b>
          <p>Jump straight into common workflows</p>
        </div>
        <button type="button" className="quick-primary" onClick={() => openBooking()}>
          <Plus size={14} /> Book a session
        </button>
        <button type="button" onClick={openMemberModal}>
          <UserPlus size={14} /> Add member
        </button>
        <button type="button" onClick={() => go("Reports")}>
          <BarChart3 size={14} /> View reports
        </button>
        <button type="button" onClick={() => go("Settings")}>
          <Settings size={14} /> Customize business
        </button>
      </div>

      <section className="operations-canvas">
        <div className="day-plan">
          <header>
            <div>
              <span>{periodFilter === "ALL" ? "All periods" : `Period ${periodFilter}`} · Upcoming Sessions</span>
              <h3>Schedule snapshot</h3>
            </div>
            <button type="button" onClick={() => go("Schedule")}>
              Open schedule <span>↗</span>
            </button>
          </header>
          <div className="timeline">
            {dayPlanSessions.map((session) => {
              const item = offering(session.offeringCode);
              const full = session.booked >= session.capacity;
              const sessionMembers = reservations
                .filter((r) => r.sessionId === session.id && r.status !== "CANCELLED")
                .map((r) => memberMap.get(r.memberId)?.name ?? r.memberId);

              return (
                <div className="timeline-event" key={session.id}>
                  <time>
                    Wk {session.week}
                    <small>{session.day.slice(0, 3).toUpperCase()}</small>
                  </time>
                  <div className="timeline-node" style={{ "--event-color": item.color } as React.CSSProperties}>
                    <i />
                  </div>
                  <div className="event-detail">
                    <span>
                      {session.id} · {session.slot} · {config.currency}
                      {item.price}
                    </span>
                    <h4>{item.name}</h4>
                    <div className="event-people">
                      <div>
                        {sessionMembers.slice(0, 2).map((name, idx) => (
                          <b key={idx}>{initials(name)}</b>
                        ))}
                        {session.booked > 2 && <b>+{session.booked - 2}</b>}
                      </div>
                      <small>
                        {session.booked} of {session.capacity} booked
                      </small>
                    </div>
                  </div>
                  <div className={`event-status ${full ? "is-full" : ""}`}>
                    <span>{full ? "Full" : `${session.capacity - session.booked} spots`}</span>
                    <button
                      type="button"
                      disabled={full}
                      title={full ? "Session is full" : `Book ${item.name}`}
                      onClick={() => openBooking(session)}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="booking-pulse">
          <div className="pulse-intro">
            <span>Booking pulse</span>
            <button type="button" onClick={() => go("Reports")} aria-label="Open reports">
              ↗
            </button>
          </div>
          <div
            className="occupancy-orbit"
            style={{ background: `conic-gradient(#ff6d4d 0 ${occupancyPct}%, #ffffff18 ${occupancyPct}% 100%)` }}
          >
            <div>
              <b>{occupancyPct}%</b>
              <span>occupied</span>
            </div>
          </div>
          <div className="pulse-copy">
            <b>{remainingSeats === 0 ? "Fully booked!" : "Capacity overview"}</b>
            <p>
              {remainingSeats} open seat{remainingSeats === 1 ? "" : "s"} remaining across {visibleSessions.length}{" "}
              sessions.
            </p>
          </div>
          <div className="pulse-metrics">
            <div>
              <span>Completed</span>
              <b>{completed.length}</b>
            </div>
            <div>
              <span>Active</span>
              <b>{activeCount}</b>
            </div>
          </div>
          {latestFeedback[0] && (
            <div className="pulse-feedback">
              <div className="stars">{"★".repeat(latestFeedback[0].rating ?? 5)}</div>
              <p>“{latestFeedback[0].review}”</p>
              <small>{memberMap.get(latestFeedback[0].memberId)?.name ?? latestFeedback[0].memberId}</small>
            </div>
          )}
        </aside>
      </section>
    </>
  );
}

function Kpi({
  icon,
  tone,
  label,
  value,
  note,
  suffix,
  progress,
}: {
  icon: React.ReactNode;
  tone: string;
  label: string;
  value: string;
  note: string;
  suffix?: string;
  progress?: number;
}) {
  return (
    <div className="kpi-card">
      <div className={`kpi-icon ${tone}`}>{icon}</div>
      <p>{label}</p>
      <div className="kpi-value">
        {value} {suffix && <small>{suffix}</small>}
      </div>
      {typeof progress === "number" ? (
        <div className="mini-progress">
          <i style={{ width: `${progress}%` }} />
        </div>
      ) : null}
      <span>{note}</span>
    </div>
  );
}

export function ScheduleView({
  config,
  sessions,
  offering,
  openBooking,
}: {
  config: BusinessConfig;
  sessions: Session[];
  offering: (code: string) => Offering;
  openBooking: (s: Session) => void;
}) {
  const [search, setSearch] = useState("");
  const [weekFilter, setWeekFilter] = useState<string>("ALL");
  const [dayFilter, setDayFilter] = useState<string>("ALL");
  const [offeringFilter, setOfferingFilter] = useState<string>("ALL");
  const [hideFull, setHideFull] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const q = search.trim().toLowerCase();
  const visible = sessions.filter((s) => {
    if (hideFull && s.booked >= s.capacity) return false;
    if (weekFilter !== "ALL" && s.week !== Number(weekFilter)) return false;
    if (dayFilter !== "ALL" && s.day !== dayFilter) return false;
    if (offeringFilter !== "ALL" && s.offeringCode !== offeringFilter) return false;
    if (q) {
      const o = offering(s.offeringCode);
      const hay = `${s.id} ${o.name} ${o.code} week ${s.week} ${s.day} ${s.slot}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <>
      <div className="toolbar">
        <div className="search-field grow">
          <Search size={17} />
          <input
            placeholder="Search sessions by ID, offering, day or slot..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select value={weekFilter} onChange={(e) => setWeekFilter(e.target.value)}>
          <option value="ALL">All weeks</option>
          {Array.from({ length: config.totalWeeks }, (_, i) => i + 1).map((w) => (
            <option key={w} value={w}>
              Week {w}
            </option>
          ))}
        </select>
        <select value={offeringFilter} onChange={(e) => setOfferingFilter(e.target.value)}>
          <option value="ALL">All offerings</option>
          {config.offerings.map((o) => (
            <option key={o.code} value={o.code}>
              {o.name}
            </option>
          ))}
        </select>
        <label className="toggle-label">
          <button
            type="button"
            className={`toggle ${hideFull ? "on" : ""}`}
            onClick={() => setHideFull(!hideFull)}
            aria-pressed={hideFull}
          >
            <i />
          </button>
          Hide full
        </label>
        <div className="view-toggle" role="group" aria-label="Schedule layout">
          <button
            type="button"
            className={viewMode === "grid" ? "active" : ""}
            onClick={() => setViewMode("grid")}
            title="Card grid view"
          >
            <LayoutGrid size={14} />
          </button>
          <button
            type="button"
            className={viewMode === "table" ? "active" : ""}
            onClick={() => setViewMode("table")}
            title="Table view"
          >
            <List size={14} />
          </button>
        </div>
      </div>

      <div className="day-chips">
        <button type="button" className={dayFilter === "ALL" ? "active" : ""} onClick={() => setDayFilter("ALL")}>
          All days
        </button>
        {config.days.map((d) => (
          <button type="button" key={d} className={dayFilter === d ? "active" : ""} onClick={() => setDayFilter(d)}>
            {d}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="panel empty-panel">No sessions match your filters.</div>
      ) : viewMode === "grid" ? (
        <div className="schedule-grid">
          {visible.map((s) => {
            const o = offering(s.offeringCode);
            const full = s.booked >= s.capacity;
            const almost = !full && s.booked >= s.capacity - 1;
            const pct = Math.min(100, Math.round((s.booked / s.capacity) * 100));
            return (
              <article className="session-card" key={s.id}>
                <div className="session-card-top">
                  <span style={{ background: `${o.color}18`, color: o.color }}>{o.code}</span>
                  <b className={full ? "status full" : almost ? "status almost" : "status open"}>
                    {full ? "Full" : almost ? "Almost full" : "Open"}
                  </b>
                </div>
                <h3>{o.name}</h3>
                <p className="session-card-id">{s.id}</p>
                <div className="schedule-time">
                  <CalendarDays size={17} />
                  <span>
                    Week {s.week} · {s.day}
                    <b>{s.slot}</b>
                  </span>
                </div>
                <div className="card-capacity">
                  <span>
                    {s.booked} of {s.capacity} seats
                  </span>
                  <strong>{pct}%</strong>
                  <div>
                    <i style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <footer>
                  <strong>
                    {config.currency}
                    {o.price}
                    <small> / session</small>
                  </strong>
                  <button type="button" disabled={full} onClick={() => openBooking(s)}>
                    {full ? "Full" : "Book session"}
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="panel full-panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Offering</th>
                  <th>Schedule</th>
                  <th>Capacity</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => {
                  const o = offering(s.offeringCode);
                  const full = s.booked >= s.capacity;
                  const almost = !full && s.booked >= s.capacity - 1;
                  return (
                    <tr key={s.id}>
                      <td>
                        <b>{s.id}</b>
                      </td>
                      <td>{o.name}</td>
                      <td>
                        <b>
                          Week {s.week} · {s.day}
                        </b>
                        <small>{s.slot}</small>
                      </td>
                      <td>
                        {s.booked} / {s.capacity}
                      </td>
                      <td>
                        <b>
                          {config.currency}
                          {o.price}
                        </b>
                      </td>
                      <td>
                        <span className={full ? "status full" : almost ? "status almost" : "status open"}>
                          {full ? "Full" : almost ? "Almost full" : "Open"}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button type="button" disabled={full} onClick={() => openBooking(s)}>
                            {full ? "Full" : "Book session"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

export function BookingsView({
  snapshot,
  offering,
  onChangeSession,
  onAttend,
  onCancel,
  onViewFeedback,
}: {
  snapshot: BookingSnapshot;
  offering: (code: string) => Offering;
  onChangeSession: (reservation: Reservation) => void;
  onAttend: (reservation: Reservation) => void;
  onCancel: (reservation: Reservation) => void;
  onViewFeedback: (reservation: Reservation) => void;
}) {
  const { config, reservations, members, sessions } = snapshot;
  const [filter, setFilter] = useState<"ALL" | ReservationStatus>("ALL");
  const [search, setSearch] = useState("");
  const [offeringFilter, setOfferingFilter] = useState("ALL");

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const q = search.trim().toLowerCase();

  const visible = reservations.filter((r) => {
    if (filter !== "ALL" && r.status !== filter) return false;
    const s = sessionMap.get(r.sessionId);
    const m = memberMap.get(r.memberId);
    if (offeringFilter !== "ALL" && s?.offeringCode !== offeringFilter) return false;
    if (q) {
      const oName = s ? offering(s.offeringCode).name : "";
      const hay = `${r.id} ${r.sessionId} ${m?.name ?? ""} ${m?.id ?? ""} ${oName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="panel full-panel">
      <div className="booking-tabs">
        {(["ALL", "ACTIVE", "COMPLETED", "CANCELLED"] as const).map((item) => (
          <button
            type="button"
            className={filter === item ? "active" : ""}
            onClick={() => setFilter(item)}
            key={item}
          >
            {item[0] + item.slice(1).toLowerCase()}{" "}
            <span>
              {item === "ALL" ? reservations.length : reservations.filter((r) => r.status === item).length}
            </span>
          </button>
        ))}
      </div>

      <div className="table-tools">
        <div className="search-field">
          <Search size={17} />
          <input
            placeholder="Search reservation, member or session..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select value={offeringFilter} onChange={(e) => setOfferingFilter(e.target.value)}>
          <option value="ALL">All offerings</option>
          {config.offerings.map((o) => (
            <option key={o.code} value={o.code}>
              {o.name}
            </option>
          ))}
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Reservation</th>
              <th>Member</th>
              <th>Offering</th>
              <th>Schedule</th>
              <th>Price</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty-table">
                  No reservations match this filter.
                </td>
              </tr>
            ) : (
              visible.map((r) => {
                const m = memberMap.get(r.memberId);
                const s = sessionMap.get(r.sessionId);
                const o = s ? offering(s.offeringCode) : config.offerings[0];
                return (
                  <tr className={r.status === "CANCELLED" ? "muted-row" : ""} key={r.id}>
                    <td>
                      <b>{r.id}</b>
                    </td>
                    <td>
                      <div className="member-cell">
                        <span>{initials(m?.name ?? r.memberId)}</span>
                        <div>
                          <b>{m?.name ?? r.memberId}</b>
                          <small>{r.memberId}</small>
                        </div>
                      </div>
                    </td>
                    <td>{o?.name ?? "—"}</td>
                    <td>
                      {s ? (
                        <>
                          <b>
                            Week {s.week} · {s.day}
                          </b>
                          <small>
                            {s.slot} · {s.id}
                          </small>
                        </>
                      ) : (
                        r.sessionId
                      )}
                    </td>
                    <td>
                      <b>
                        {config.currency}
                        {o?.price ?? 0}
                      </b>
                    </td>
                    <td>
                      <span className={`reservation-status ${r.status.toLowerCase()}`}>{r.status}</span>
                    </td>
                    <td>
                      {r.status === "ACTIVE" ? (
                        <div className="row-actions">
                          <button type="button" onClick={() => onChangeSession(r)}>
                            Change
                          </button>
                          <button type="button" onClick={() => onAttend(r)}>
                            Attend
                          </button>
                          <button type="button" className="danger" onClick={() => onCancel(r)}>
                            Cancel
                          </button>
                        </div>
                      ) : r.status === "COMPLETED" ? (
                        <button type="button" className="text-button" onClick={() => onViewFeedback(r)}>
                          View feedback
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MembersView({
  snapshot,
  offering,
  onAddMember,
  onEditMember,
  onBookForMember,
  onChangeSession,
  onAttend,
  onCancel,
}: {
  snapshot: BookingSnapshot;
  offering: (code: string) => Offering;
  onAddMember: () => void;
  onEditMember: (member: Member) => void;
  onBookForMember: (member: Member) => void;
  onChangeSession: (reservation: Reservation) => void;
  onAttend: (reservation: Reservation) => void;
  onCancel: (reservation: Reservation) => void;
}) {
  const { members, reservations, sessions } = snapshot;
  const [search, setSearch] = useState("");
  const [drawerMemberId, setDrawerMemberId] = useState<string | null>(null);

  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const q = search.trim().toLowerCase();
  const visibleMembers = members.filter(
    (m) =>
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.phone.toLowerCase().includes(q),
  );

  const drawerMember = drawerMemberId ? members.find((m) => m.id === drawerMemberId) ?? null : null;
  const drawerRes = drawerMember ? reservations.filter((r) => r.memberId === drawerMember.id) : [];
  const activeRes = drawerRes.filter((r) => r.status === "ACTIVE");
  const pastRes = drawerRes.filter((r) => r.status !== "ACTIVE");

  return (
    <>
      <div className="directory-head">
        <div className="search-field grow">
          <Search size={17} />
          <input
            placeholder="Search name, ID, email or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" className="primary-button" onClick={onAddMember}>
          <UserPlus size={17} /> Add member
        </button>
      </div>

      {visibleMembers.length === 0 ? (
        <div className="panel empty-panel">No members match "{search}".</div>
      ) : (
        <div className="member-grid">
          {visibleMembers.map((m, index) => {
            const active = reservations.filter((r) => r.memberId === m.id && r.status === "ACTIVE").length;
            const done = reservations.filter((r) => r.memberId === m.id && r.status === "COMPLETED").length;
            return (
              <article className="member-card" key={m.id}>
                <div className={`large-avatar tone-${index % 4}`}>{initials(m.name)}</div>
                <h3>{m.name}</h3>
                <span>{m.id}</span>
                <p>
                  {m.email || "No email"}
                  <br />
                  {m.phone || "No phone"}
                </p>
                <div className="member-stats">
                  <div>
                    <b>{active}</b>
                    <span>Active</span>
                  </div>
                  <div>
                    <b>{done}</b>
                    <span>Completed</span>
                  </div>
                </div>
                <footer>
                  <button type="button" onClick={() => onBookForMember(m)}>
                    Book session
                  </button>
                  <button type="button" onClick={() => setDrawerMemberId(m.id)}>
                    View history
                  </button>
                  <button type="button" onClick={() => onEditMember(m)}>
                    Edit
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      {drawerMember && (
        <div className="drawer-backdrop" role="presentation" onMouseDown={() => setDrawerMemberId(null)}>
          <aside className="drawer" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <div>
                <span className="eyebrow">{drawerMember.id}</span>
                <h2>{drawerMember.name}</h2>
                <p>
                  {drawerMember.email || "No email"} · {drawerMember.phone || "No phone"}
                </p>
              </div>
              <button type="button" onClick={() => setDrawerMemberId(null)} aria-label="Close drawer">
                <X size={18} />
              </button>
            </header>

            <div className="drawer-actions">
              <button type="button" className="primary-button" onClick={() => onBookForMember(drawerMember)}>
                <Plus size={15} /> Book for member
              </button>
              <button type="button" className="secondary-button" onClick={() => onEditMember(drawerMember)}>
                Edit profile
              </button>
            </div>

            <div className="drawer-body">
              <section>
                <h4>Active bookings ({activeRes.length})</h4>
                {activeRes.length === 0 ? (
                  <p className="empty-inline">No active bookings.</p>
                ) : (
                  activeRes.map((r) => {
                    const s = sessionMap.get(r.sessionId);
                    const o = s ? offering(s.offeringCode) : undefined;
                    return (
                      <div className="drawer-item" key={r.id}>
                        <div>
                          <b>
                            {r.id} · {o?.name ?? r.sessionId}
                          </b>
                          <p>{s ? `Week ${s.week} · ${s.day} · ${s.slot}` : r.sessionId}</p>
                        </div>
                        <div className="row-actions">
                          <button type="button" onClick={() => onChangeSession(r)}>
                            Change
                          </button>
                          <button type="button" onClick={() => onAttend(r)}>
                            Attend
                          </button>
                          <button type="button" className="danger" onClick={() => onCancel(r)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </section>

              <section>
                <h4>Past bookings &amp; reviews ({pastRes.length})</h4>
                {pastRes.length === 0 ? (
                  <p className="empty-inline">No completed or cancelled bookings yet.</p>
                ) : (
                  pastRes.map((r) => {
                    const s = sessionMap.get(r.sessionId);
                    const o = s ? offering(s.offeringCode) : undefined;
                    return (
                      <div className="drawer-item" key={r.id}>
                        <div>
                          <b>
                            {r.id} · {o?.name ?? r.sessionId}{" "}
                            <span className={`reservation-status ${r.status.toLowerCase()}`}>{r.status}</span>
                          </b>
                          <p>{s ? `Week ${s.week} · ${s.day} · ${s.slot}` : r.sessionId}</p>
                          {r.status === "COMPLETED" && (
                            <p className="drawer-review">
                              {"★".repeat(r.rating ?? 5)} {r.review ? `— “${r.review}”` : ""}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </section>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export function ReportsView({
  snapshot,
  reportOverride,
  onPeriodChange,
}: {
  snapshot: BookingSnapshot;
  reportOverride?: PeriodReport | null;
  onPeriodChange: (period: number) => void;
}) {
  const { config } = snapshot;
  const totalPeriods = totalPeriodsFor(config);
  const [period, setPeriod] = useState(1);

  useEffect(() => {
    if (period > totalPeriods) {
      setPeriod(1);
    }
  }, [period, totalPeriods]);

  const report =
    reportOverride && reportOverride.period === period
      ? reportOverride
      : computePeriodReport(snapshot, Math.min(period, totalPeriods));

  const maxRev = Math.max(...report.revenueByOffering.map((r) => r.revenue), 1);
  const topPct =
    report.topOffering && report.totalRevenue > 0
      ? Math.round((report.topOffering.revenue / report.totalRevenue) * 100)
      : 0;

  const selectPeriod = (p: number) => {
    setPeriod(p);
    onPeriodChange(p);
  };

  const exportAttendance = () => {
    downloadCsv(
      `attendance-period-${report.period}.csv`,
      ["Session ID", "Offering", "Week", "Day", "Slot", "Booked", "Capacity", "Verified Attended", "Avg Rating"],
      report.rows.map((r) => [
        r.sessionId,
        r.offeringName,
        r.week,
        r.day,
        r.slot,
        r.booked,
        r.capacity,
        r.attended,
        r.avgRating.toFixed(1),
      ]),
    );
  };

  const exportRevenue = () => {
    downloadCsv(
      `revenue-period-${report.period}.csv`,
      ["Code", "Offering", "Unit Price", "Completed Attendees", "Total Revenue"],
      report.revenueByOffering.map((r) => [r.code, r.name, r.price, r.completedCount, r.revenue.toFixed(2)]),
    );
  };

  return (
    <>
      <div className="report-controls">
        <div className="period-tabs">
          {Array.from({ length: totalPeriods }, (_, i) => i + 1).map((p) => (
            <button type="button" key={p} className={period === p ? "active" : ""} onClick={() => selectPeriod(p)}>
              Period {p}
            </button>
          ))}
        </div>
        <div>
          <button type="button" className="secondary-button" onClick={exportAttendance}>
            <Download size={16} /> Attendance CSV
          </button>
          <button type="button" className="secondary-button" onClick={exportRevenue}>
            <Download size={16} /> Revenue CSV
          </button>
        </div>
      </div>

      <section className="spotlight">
        {report.topOffering ? (
          <>
            <div>
              <span className="section-kicker">Top revenue offering · Period {report.period}</span>
              <h2>{report.topOffering.name}</h2>
              <p>
                Contributing {topPct}% of total period revenue from {report.totalAttended} verified attendances.
              </p>
            </div>
            <div className="spotlight-stat">
              <span>Total revenue</span>
              <b>
                {config.currency}
                {report.topOffering.revenue.toLocaleString()}
              </b>
              <small>{report.topOffering.completedCount} completed attendees</small>
            </div>
          </>
        ) : (
          <div>
            <span className="section-kicker">Top revenue offering · Period {report.period}</span>
            <h2>No completed sessions yet</h2>
            <p>Mark active bookings as attended in Period {report.period} to populate revenue analytics.</p>
          </div>
        )}
        <Sparkles />
      </section>

      <div className="reports-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Revenue by offering</h3>
              <p>Completed reservations only</p>
            </div>
            <span className="section-kicker">
              Total: {config.currency}
              {report.totalRevenue.toLocaleString()}
            </span>
          </div>
          <div className="bar-chart">
            {report.revenueByOffering.map((r) => (
              <div className="bar-row" key={r.code}>
                <span>
                  {r.name}
                  <small>
                    {r.completedCount} × {config.currency}
                    {r.price}
                  </small>
                </span>
                <div>
                  <i style={{ width: `${r.revenue > 0 ? Math.max(5, (r.revenue / maxRev) * 100) : 0}%`, background: r.color }} />
                </div>
                <b>
                  {config.currency}
                  {r.revenue.toLocaleString()}
                </b>
              </div>
            ))}
          </div>
          <div className="info-note">Revenue and attendance are calculated strictly from COMPLETED reservations.</div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Session attendance &amp; ratings</h3>
              <p>Period {report.period} sessions ({report.rows.length})</p>
            </div>
            <span className="section-kicker">
              Avg: {report.overallAvgRating > 0 ? `${report.overallAvgRating.toFixed(1)} / 5.0` : "—"}
            </span>
          </div>
          <div className="performance-list">
            {report.rows.map((row) => (
              <div key={row.sessionId}>
                <span className="session-id">{row.sessionId}</span>
                <div>
                  <b>{row.offeringName}</b>
                  <small>
                    Week {row.week} · {row.day} · {row.slot}
                  </small>
                </div>
                <span>
                  {row.attended} att / {row.booked}/{row.capacity}
                </span>
                <strong>
                  <Star size={14} fill={row.avgRating > 0 ? "currentColor" : "none"} />{" "}
                  {row.avgRating > 0 ? row.avgRating.toFixed(1) : "—"}
                </strong>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

export function SettingsView({
  config,
  customBusinesses,
  onSaveConfig,
  onSwitchPreset,
  onSwitchCustomBusiness,
  onDeleteCustomBusiness,
  onOpenCreateBusiness,
  onResetDemo,
}: {
  config: BusinessConfig;
  customBusinesses: BusinessConfig[];
  onSaveConfig: (next: BusinessConfig) => Promise<void>;
  onSwitchPreset: (id: "studio" | "tutoring") => Promise<void>;
  onSwitchCustomBusiness: (id: string) => Promise<void>;
  onDeleteCustomBusiness: (id: string) => Promise<void>;
  onOpenCreateBusiness: () => void;
  onResetDemo: () => void;
}) {
  const [draft, setDraft] = useState<BusinessConfig>(config);
  const [newDay, setNewDay] = useState("");
  const [newSlot, setNewSlot] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(config);
    setError(null);
  }, [config]);

  const markEdited = (patch: Partial<BusinessConfig>) => {
    setDraft((prev) => ({
      ...prev,
      ...patch,
      id: prev.id.startsWith("biz-") ? prev.id : "custom",
    }));
  };

  const addDay = () => {
    const val = newDay.trim();
    if (!val) return;
    if (!draft.days.some((d) => d.toLowerCase() === val.toLowerCase())) {
      markEdited({ days: [...draft.days, val] });
    }
    setNewDay("");
  };

  const addSlot = () => {
    const val = newSlot.trim();
    if (!val) return;
    if (!draft.slots.some((s) => s.toLowerCase() === val.toLowerCase())) {
      markEdited({ slots: [...draft.slots, val] });
    }
    setNewSlot("");
  };

  const addOffering = () => {
    const idx = draft.offerings.length + 1;
    markEdited({
      offerings: [
        ...draft.offerings,
        {
          code: `OFF${idx}`,
          name: `New Offering ${idx}`,
          price: 20,
          color: PALETTE[(idx - 1) % PALETTE.length],
        },
      ],
    });
  };

  const updateOffering = (index: number, patch: Partial<Offering>) => {
    const next = draft.offerings.map((o, i) => (i === index ? { ...o, ...patch } : o));
    markEdited({ offerings: next });
  };

  const removeOffering = (index: number) => {
    markEdited({
      offerings: draft.offerings.filter((_, i) => i !== index),
    });
  };

  const handleSave = async () => {
    setError(null);
    try {
      validateConfig(draft);
      setBusy(true);
      await onSaveConfig(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid configuration.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="settings-layout">
      <section>
        <div className="settings-heading">
          <span>01</span>
          <div>
            <h2>Choose a starting point</h2>
            <p>Apply a ready-made preset, switch to a custom business, or create your own.</p>
          </div>
          <button type="button" className="secondary-button reset-btn" onClick={onResetDemo}>
            <RotateCcw size={14} /> Reset demo data
          </button>
        </div>
        <div className="preset-cards">
          {Object.values(PRESETS).map((p) => (
            <button
              type="button"
              key={p.id}
              className={config.id === p.id ? "preset-card selected" : "preset-card"}
              onClick={() => void onSwitchPreset(p.id as "studio" | "tutoring")}
            >
              <span className="preset-card-icon">{p.shortName}</span>
              <div>
                <h3>{p.name}</h3>
                <p>
                  {p.days.length} days · {p.slots.length} time slots · {p.offerings.length} offerings
                </p>
                <small>
                  {p.currency} currency · {p.capacity} seats
                </small>
              </div>
              {config.id === p.id && <Check size={19} />}
            </button>
          ))}

          {customBusinesses.map((biz) => (
            <div
              role="button"
              tabIndex={0}
              key={biz.id}
              className={config.id === biz.id ? "preset-card selected" : "preset-card"}
              onClick={() => void onSwitchCustomBusiness(biz.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  void onSwitchCustomBusiness(biz.id);
                }
              }}
            >
              <span className="preset-card-icon">{biz.shortName}</span>
              <div>
                <h3>
                  {biz.name} <span className="custom-pill">Custom</span>
                </h3>
                <p>
                  {biz.days.length} days · {biz.slots.length} time slots · {biz.offerings.length} offerings
                </p>
                <small>
                  {biz.currency} currency · {biz.capacity} seats
                </small>
              </div>
              <button
                type="button"
                className="preset-delete-btn"
                title={`Delete ${biz.name}`}
                aria-label={`Delete ${biz.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  void onDeleteCustomBusiness(biz.id);
                }}
              >
                <Trash2 size={15} />
              </button>
              {config.id === biz.id && <Check size={19} />}
            </div>
          ))}

          <button
            type="button"
            className="preset-card add-business-card"
            onClick={onOpenCreateBusiness}
          >
            <span className="preset-card-icon">
              <Plus size={20} />
            </span>
            <div>
              <h3>Add Your Own Business</h3>
              <p>Set custom business name, days, time slots & offerings</p>
              <small>Create independent workspace</small>
            </div>
          </button>
        </div>
      </section>

      {error && (
        <div className="inline-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <section>
        <div className="settings-heading">
          <span>02</span>
          <div>
            <h2>General configuration</h2>
            <p>The essentials your schedule runs on.</p>
          </div>
        </div>
        <div className="settings-form panel">
          <div className="form-grid three">
            <div>
              <label>Business name</label>
              <input
                value={draft.name}
                onChange={(e) => markEdited({ name: e.target.value })}
              />
            </div>
            <div>
              <label>Currency symbol</label>
              <input
                value={draft.currency}
                onChange={(e) => markEdited({ currency: e.target.value })}
              />
            </div>
            <div>
              <label>Session capacity</label>
              <input
                type="number"
                min={1}
                value={draft.capacity}
                onChange={(e) =>
                  markEdited({ capacity: Math.max(1, Number(e.target.value) || 1) })
                }
              />
            </div>
            <div>
              <label>Total weeks</label>
              <input
                type="number"
                min={1}
                value={draft.totalWeeks}
                onChange={(e) =>
                  markEdited({ totalWeeks: Math.max(1, Number(e.target.value) || 1) })
                }
              />
            </div>
            <div>
              <label>Weeks per period</label>
              <input
                type="number"
                min={1}
                value={draft.weeksPerPeriod}
                onChange={(e) =>
                  markEdited({ weeksPerPeriod: Math.max(1, Number(e.target.value) || 1) })
                }
              />
            </div>
            <div className="period-calc">
              <span>Total periods</span>
              <b>{totalPeriodsFor(draft)}</b>
            </div>
          </div>

          <div className="editor-row">
            <label>Schedule days</label>
            <div className="tag-editor">
              {draft.days.map((d) => (
                <span key={d}>
                  {d}{" "}
                  <button
                    type="button"
                    className="tag-remove"
                    aria-label={`Remove ${d}`}
                    onClick={() => markEdited({ days: draft.days.filter((x) => x !== d) })}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <div className="inline-tag-add">
                <input
                  placeholder="Add day..."
                  value={newDay}
                  onChange={(e) => setNewDay(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addDay();
                    }
                  }}
                />
                <button type="button" onClick={addDay}>
                  <Plus size={14} /> Add day
                </button>
              </div>
            </div>
          </div>

          <div className="editor-row">
            <label>Time slots</label>
            <div className="tag-editor">
              {draft.slots.map((s) => (
                <span key={s}>
                  {s}{" "}
                  <button
                    type="button"
                    className="tag-remove"
                    aria-label={`Remove ${s}`}
                    onClick={() => markEdited({ slots: draft.slots.filter((x) => x !== s) })}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <div className="inline-tag-add">
                <input
                  placeholder="Add slot..."
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSlot();
                    }
                  }}
                />
                <button type="button" onClick={addSlot}>
                  <Plus size={14} /> Add slot
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="settings-heading">
          <span>03</span>
          <div>
            <h2>Offerings catalog</h2>
            <p>Services members can reserve.</p>
          </div>
        </div>
        <div className="panel offering-editor">
          {draft.offerings.map((o, idx) => (
            <div key={idx}>
              <i style={{ background: o.color }} />
              <input
                aria-label="Offering code"
                value={o.code}
                onChange={(e) => updateOffering(idx, { code: e.target.value.toUpperCase() })}
              />
              <input
                aria-label="Offering name"
                value={o.name}
                onChange={(e) => updateOffering(idx, { name: e.target.value })}
              />
              <div className="price-input">
                <span>{draft.currency}</span>
                <input
                  aria-label="Offering price"
                  type="number"
                  min={0}
                  step="0.5"
                  value={o.price}
                  onChange={(e) => updateOffering(idx, { price: Number(e.target.value) })}
                />
              </div>
              <button type="button" onClick={() => removeOffering(idx)}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" className="add-offering" onClick={addOffering}>
            <Plus size={16} /> Add offering
          </button>
        </div>
      </section>

      <div className="save-bar">
        <div>
          <b>Ready to publish changes?</b>
          <span>Changing days, slots, or total weeks regenerates the schedule grid.</span>
        </div>
        <button type="button" className="secondary-button" onClick={() => { setDraft(config); setError(null); }}>
          Discard
        </button>
        <button type="button" className="primary-button" disabled={busy} onClick={() => void handleSave()}>
          {busy ? "Saving..." : "Save & apply configuration"}
        </button>
      </div>
    </div>
  );
}
