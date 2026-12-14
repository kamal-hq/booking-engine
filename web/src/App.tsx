import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  Dumbbell,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings,
  Sparkles,
  TicketCheck,
  Users,
  X,
} from "lucide-react";
import { createBookingClient } from "./api/client";
import {
  AttendModal,
  BookSessionModal,
  ChangeSessionModal,
  CommandSearchModal,
  ConfirmDialog,
  CreateBusinessModal,
  FeedbackViewModal,
  MemberModal,
} from "./components/Modals";
import { LegalModal, type LegalTab } from "./components/LegalModal";
import { PRESETS } from "./data/presets";
import {
  BookingsView,
  DashboardView,
  MembersView,
  ReportsView,
  ScheduleView,
  SettingsView,
  type Page,
} from "./components/Views";
import type {
  BookingSnapshot,
  BusinessConfig,
  Member,
  Offering,
  PeriodReport,
  Reservation,
  Session,
} from "./types/booking";

type ActiveModal =
  | { kind: "booking"; sessionId?: string; memberId?: string }
  | { kind: "member"; member: Member | null }
  | { kind: "change"; reservation: Reservation }
  | { kind: "attend"; reservation: Reservation }
  | { kind: "feedback"; reservation: Reservation }
  | { kind: "cancel"; reservation: Reservation }
  | { kind: "reset" }
  | { kind: "search" }
  | { kind: "create-business" }
  | { kind: "legal"; tab: LegalTab }
  | null;

const nav: { name: Page; icon: typeof LayoutDashboard }[] = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Schedule", icon: CalendarDays },
  { name: "Bookings", icon: TicketCheck },
  { name: "Members", icon: Users },
  { name: "Reports", icon: BarChart3 },
  { name: "Settings", icon: Settings },
];

const subtitles: Record<Page, string> = {
  Dashboard: "Your business at a glance",
  Schedule: "Browse and manage upcoming sessions",
  Bookings: "Track every reservation in one place",
  Members: "Your growing member community",
  Reports: "Revenue, attendance and session performance",
  Settings: "Shape the booking experience around your business",
};

export function App() {
  const client = useMemo(() => createBookingClient(), []);
  const [snapshot, setSnapshot] = useState<BookingSnapshot | null>(null);
  const [report, setReport] = useState<PeriodReport | null>(null);
  const [reportPeriod, setReportPeriod] = useState(1);
  const [page, setPage] = useState<Page>("Dashboard");
  const [modal, setModal] = useState<ActiveModal>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [customBusinesses, setCustomBusinesses] = useState<BusinessConfig[]>(() => client.listCustomBusinesses());
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  const notify = useCallback((message: string, tone: "success" | "error" = "success") => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    client
      .getSnapshot()
      .then((data) => {
        if (!cancelled) setSnapshot(data);
      })
      .catch((err) => {
        if (!cancelled) {
          notify(err instanceof Error ? err.message : "Failed to load booking engine state", "error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [client, notify]);

  useEffect(() => {
    if (!snapshot || page !== "Reports") return;
    let cancelled = false;
    client
      .getReport(reportPeriod)
      .then((data) => {
        if (!cancelled) setReport(data);
      })
      .catch(() => {
        if (!cancelled) setReport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [client, page, reportPeriod, snapshot]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModal({ kind: "search" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!snapshot) {
    return (
      <div className="loading-screen">
        <div className="panel">Loading booking engine...</div>
      </div>
    );
  }

  const { config, sessions, members, reservations } = snapshot;

  const offering = (code: string): Offering =>
    config.offerings.find((item) => item.code === code) ??
    config.offerings[Math.abs(code.charCodeAt(0)) % config.offerings.length];

  const handleBook = async (memberId: string, sessionId: string) => {
    const updated = await client.book(memberId, sessionId);
    setSnapshot(updated);
    setModal(null);
    notify("Booking confirmed successfully");
  };

  const handleQuickAddMember = async (name: string): Promise<Member> => {
    const res = await client.addMember(name, "", "");
    setSnapshot(res.snapshot);
    notify(`Member ${res.member.name} added`);
    return res.member;
  };

  const handleSaveMember = async (name: string, email: string, phone: string, existingId?: string) => {
    if (existingId) {
      const updated = await client.updateMember(existingId, name, email, phone);
      setSnapshot(updated);
      notify("Member profile updated");
    } else {
      const res = await client.addMember(name, email, phone);
      setSnapshot(res.snapshot);
      notify("Member added successfully");
    }
    setModal(null);
  };

  const handleChangeSession = async (reservationId: string, newSessionId: string) => {
    const updated = await client.changeReservation(reservationId, newSessionId);
    setSnapshot(updated);
    setModal(null);
    notify(`Reservation ${reservationId} updated`);
  };

  const handleAttend = async (reservationId: string, rating: number, review: string) => {
    const updated = await client.markAttended(reservationId, rating, review);
    setSnapshot(updated);
    setModal(null);
    notify("Attendance and feedback recorded");
  };

  const handleCancelReservation = async (reservationId: string) => {
    try {
      const updated = await client.cancelReservation(reservationId);
      setSnapshot(updated);
      setModal(null);
      notify("Reservation cancelled. Seat released.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not cancel reservation", "error");
    }
  };

  const handleSaveConfig = async (nextConfig: BusinessConfig) => {
    const updated = await client.saveConfig(nextConfig);
    setSnapshot(updated);
    setCustomBusinesses(client.listCustomBusinesses());
    setReportPeriod(1);
    notify("Configuration saved and applied");
  };

  const handleSwitchPreset = async (id: "studio" | "tutoring") => {
    try {
      const updated = await client.applyPreset(id);
      setSnapshot(updated);
      setPresetMenuOpen(false);
      setReportPeriod(1);
      notify(`${updated.config.name} preset applied`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not switch preset", "error");
    }
  };

  const handleCreateBusiness = async (cfg: BusinessConfig, seedDemo: boolean) => {
    const updated = await client.createBusiness(cfg, seedDemo);
    setSnapshot(updated);
    setCustomBusinesses(client.listCustomBusinesses());
    setModal(null);
    setPresetMenuOpen(false);
    setReportPeriod(1);
    notify(`${updated.config.name} created and activated`);
  };

  const handleSwitchCustomBusiness = async (businessId: string) => {
    try {
      const updated = await client.switchCustomBusiness(businessId);
      setSnapshot(updated);
      setPresetMenuOpen(false);
      setReportPeriod(1);
      notify(`Switched to ${updated.config.name}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not switch business", "error");
    }
  };

  const handleDeleteCustomBusiness = async (businessId: string) => {
    try {
      const updated = await client.deleteCustomBusiness(businessId);
      setSnapshot(updated);
      setCustomBusinesses(client.listCustomBusinesses());
      notify("Custom business deleted");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete business", "error");
    }
  };

  const handleResetDemo = async () => {
    try {
      const updated = await client.resetDemoData();
      setSnapshot(updated);
      setReportPeriod(1);
      setModal(null);
      notify("Demo data reset");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not reset demo data", "error");
    }
  };

  const presetLabel =
    config.id === "studio" ? "Studio preset" : config.id === "tutoring" ? "Education preset" : "Custom preset";
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button type="button" className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close menu" />
      )}
      <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Dumbbell size={20} strokeWidth={2.3} />
          </div>
          <div>
            <strong>{config.name}</strong>
            <span>Booking Engine</span>
          </div>
          <button type="button" className="close-mobile" onClick={() => setMobileOpen(false)} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="workspace-pill">
          <span className="pulse-dot" /> {presetLabel}
        </div>

        <nav>
          <p className="nav-label">Workspace</p>
          {nav.map(({ name, icon: Icon }) => (
            <button
              type="button"
              key={name}
              className={page === name ? "nav-item active" : "nav-item"}
              onClick={() => {
                setPage(name);
                setMobileOpen(false);
              }}
            >
              <Icon size={19} />
              <span>{name}</span>
              {page === name && <span className="nav-notch" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="preset-label">
            <span>Business workspace</span>
            <button type="button" onClick={() => setPage("Settings")}>
              Edit
            </button>
          </div>
          <div className="preset-switch-wrap">
            {presetMenuOpen && (
              <div className="preset-popover" role="menu">
                <p className="preset-pop-label">Presets</p>
                {Object.values(PRESETS).map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    className={config.id === p.id ? "preset-pop-item active" : "preset-pop-item"}
                    onClick={() => void handleSwitchPreset(p.id as "studio" | "tutoring")}
                  >
                    <span className="mini-avatar">{p.shortName}</span>
                    <span>{p.name}</span>
                    {config.id === p.id && <Check size={14} />}
                  </button>
                ))}
                {customBusinesses.length > 0 && (
                  <>
                    <p className="preset-pop-label">Your businesses</p>
                    {customBusinesses.map((biz) => (
                      <button
                        type="button"
                        key={biz.id}
                        className={config.id === biz.id ? "preset-pop-item active" : "preset-pop-item"}
                        onClick={() => void handleSwitchCustomBusiness(biz.id)}
                      >
                        <span className="mini-avatar">{biz.shortName}</span>
                        <span>{biz.name}</span>
                        {config.id === biz.id && <Check size={14} />}
                      </button>
                    ))}
                  </>
                )}
                <button
                  type="button"
                  className="preset-pop-add"
                  onClick={() => {
                    setPresetMenuOpen(false);
                    setModal({ kind: "create-business" });
                  }}
                >
                  <Plus size={14} /> Add New Business
                </button>
              </div>
            )}
            <button
              type="button"
              className="preset-select"
              onClick={() => setPresetMenuOpen((o) => !o)}
            >
              <span className="mini-avatar">{config.shortName}</span>
              <span>
                <b>{config.name}</b>
                <small>
                  {config.currency.trim()} · {config.capacity} seats
                </small>
              </span>
              <ChevronDown size={16} />
            </button>
          </div>
          <div className="demo-badge">
            <Sparkles size={14} /> {client.modeLabel} <span>Live</span>
          </div>
          <div className="legal-footer-links">
            <button type="button" onClick={() => setModal({ kind: "legal", tab: "privacy" })}>
              Privacy
            </button>
            <span>·</span>
            <button type="button" onClick={() => setModal({ kind: "legal", tab: "terms" })}>
              Terms
            </button>
          </div>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div className="title-group">
            <button type="button" className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu size={21} />
            </button>
            <div>
              <h1>{page}</h1>
              <p>{subtitles[page]}</p>
            </div>
          </div>

          <div className="header-actions">
            <button type="button" className="header-search" onClick={() => setModal({ kind: "search" })}>
              <Search size={15} />
              <span>Quick search</span>
              <kbd>⌘ K</kbd>
            </button>
            <div className="bell-wrap">
              <button
                type="button"
                className="icon-button"
                aria-label="Recent activity"
                onClick={() => setBellOpen((o) => !o)}
              >
                <Bell size={19} />
                {reservations.length > 0 && <i />}
              </button>
              {bellOpen && (
                <div className="bell-popover panel" role="dialog" aria-label="Recent reservations">
                  <div className="bell-head">
                    <b>Recent activity</b>
                    <button type="button" onClick={() => setBellOpen(false)}>
                      <X size={14} />
                    </button>
                  </div>
                  {reservations.slice(0, 5).map((r) => {
                    const m = memberMap.get(r.memberId);
                    const s = sessionMap.get(r.sessionId);
                    return (
                      <div className="bell-item" key={r.id}>
                        <b>
                          {r.id} · {m?.name ?? r.memberId}
                        </b>
                        <span>
                          {s ? offering(s.offeringCode).name : r.sessionId} · {r.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <button type="button" className="primary-button" onClick={() => setModal({ kind: "booking" })}>
              <Plus size={18} /> New Booking
            </button>
          </div>
        </header>

        <div className="page-content">
          {page === "Dashboard" && (
            <DashboardView
              snapshot={snapshot}
              offering={offering}
              openBooking={(s?: Session) => setModal({ kind: "booking", sessionId: s?.id })}
              openMemberModal={() => setModal({ kind: "member", member: null })}
              go={setPage}
            />
          )}
          {page === "Schedule" && (
            <ScheduleView
              config={config}
              sessions={sessions}
              offering={offering}
              openBooking={(s: Session) => setModal({ kind: "booking", sessionId: s.id })}
            />
          )}
          {page === "Bookings" && (
            <BookingsView
              snapshot={snapshot}
              offering={offering}
              onChangeSession={(r) => setModal({ kind: "change", reservation: r })}
              onAttend={(r) => setModal({ kind: "attend", reservation: r })}
              onCancel={(r) => setModal({ kind: "cancel", reservation: r })}
              onViewFeedback={(r) => setModal({ kind: "feedback", reservation: r })}
            />
          )}
          {page === "Members" && (
            <MembersView
              snapshot={snapshot}
              offering={offering}
              onAddMember={() => setModal({ kind: "member", member: null })}
              onEditMember={(m) => setModal({ kind: "member", member: m })}
              onBookForMember={(m) => setModal({ kind: "booking", memberId: m.id })}
              onChangeSession={(r) => setModal({ kind: "change", reservation: r })}
              onAttend={(r) => setModal({ kind: "attend", reservation: r })}
              onCancel={(r) => setModal({ kind: "cancel", reservation: r })}
            />
          )}
          {page === "Reports" && (
            <ReportsView
              snapshot={snapshot}
              reportOverride={report}
              onPeriodChange={(p) => setReportPeriod(p)}
            />
          )}
          {page === "Settings" && (
            <SettingsView
              config={config}
              customBusinesses={customBusinesses}
              onSaveConfig={handleSaveConfig}
              onSwitchPreset={handleSwitchPreset}
              onSwitchCustomBusiness={handleSwitchCustomBusiness}
              onDeleteCustomBusiness={handleDeleteCustomBusiness}
              onOpenCreateBusiness={() => setModal({ kind: "create-business" })}
              onResetDemo={() => setModal({ kind: "reset" })}
            />
          )}
        </div>
      </main>

      {modal?.kind === "booking" && (
        <BookSessionModal
          config={config}
          sessions={sessions}
          members={members}
          initialSessionId={modal.sessionId}
          initialMemberId={modal.memberId}
          onQuickAddMember={handleQuickAddMember}
          onConfirm={handleBook}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "member" && (
        <MemberModal member={modal.member} onSave={handleSaveMember} onClose={() => setModal(null)} />
      )}

      {modal?.kind === "change" && (
        <ChangeSessionModal
          reservation={modal.reservation}
          config={config}
          sessions={sessions}
          onSave={handleChangeSession}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "attend" && (
        <AttendModal
          reservation={modal.reservation}
          member={memberMap.get(modal.reservation.memberId)}
          session={sessionMap.get(modal.reservation.sessionId)}
          offeringName={(() => {
            const s = sessionMap.get(modal.reservation.sessionId);
            return s ? offering(s.offeringCode).name : modal.reservation.sessionId;
          })()}
          onSubmit={handleAttend}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "feedback" && (
        <FeedbackViewModal
          reservation={modal.reservation}
          member={memberMap.get(modal.reservation.memberId)}
          session={sessionMap.get(modal.reservation.sessionId)}
          offeringName={(() => {
            const s = sessionMap.get(modal.reservation.sessionId);
            return s ? offering(s.offeringCode).name : modal.reservation.sessionId;
          })()}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "cancel" && (
        <ConfirmDialog
          title="Cancel reservation?"
          subtitle={`${modal.reservation.id} · ${memberMap.get(modal.reservation.memberId)?.name ?? modal.reservation.memberId}`}
          message="Cancelling this active reservation releases the member's seat immediately."
          confirmLabel="Confirm Cancel"
          danger
          onConfirm={() => handleCancelReservation(modal.reservation.id)}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "reset" && (
        <ConfirmDialog
          title="Reset demo data?"
          subtitle={config.name}
          message="This restores the default demo members, schedule occupancy, and reservations for the active preset."
          confirmLabel="Reset Demo Data"
          danger
          onConfirm={handleResetDemo}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "search" && (
        <CommandSearchModal
          config={config}
          sessions={sessions}
          members={members}
          reservations={reservations}
          onSelectSession={(s) => setModal({ kind: "booking", sessionId: s.id })}
          onSelectMember={(m) => setModal({ kind: "booking", memberId: m.id })}
          onGoBookings={() => {
            setModal(null);
            setPage("Bookings");
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "create-business" && (
        <CreateBusinessModal
          onCreate={handleCreateBusiness}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === "legal" && (
        <LegalModal
          tab={modal.tab}
          onSwitchTab={(next) => setModal({ kind: "legal", tab: next })}
          onClearLocalData={() => {
            setCustomBusinesses([]);
            void handleResetDemo();
          }}
          onClose={() => setModal(null)}
        />
      )}

      {toast && (
        <div className={`toast ${toast.tone === "error" ? "is-error" : ""}`} role="status">
          <span>{toast.tone === "error" ? <AlertCircle size={16} /> : <Check size={16} />}</span>
          {toast.message}
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
