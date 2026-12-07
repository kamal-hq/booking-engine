import { useEffect, useState } from "react";
import { AlertCircle, Building2, CalendarDays, Plus, Search, Star, TicketCheck, UserPlus, Users, X } from "lucide-react";
import { validateConfig } from "../api/localEngine";
import { computeShortName, PALETTE } from "../data/presets";
import type { BusinessConfig, Member, Offering, Reservation, Session } from "../types/booking";

export function ModalShell({
  title,
  subtitle,
  close,
  children,
}: {
  title: string;
  subtitle: string;
  close: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={close}>
      <section className="modal" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <header>
          <div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <button type="button" onClick={close} aria-label="Close modal">
            <X size={19} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

export function BookSessionModal({
  config,
  sessions,
  members,
  initialSessionId,
  initialMemberId,
  onQuickAddMember,
  onConfirm,
  onClose,
}: {
  config: BusinessConfig;
  sessions: Session[];
  members: Member[];
  initialSessionId?: string;
  initialMemberId?: string;
  onQuickAddMember: (name: string) => Promise<Member>;
  onConfirm: (memberId: string, sessionId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [sessionId, setSessionId] = useState(initialSessionId || sessions[0]?.id || "");
  const [memberId, setMemberId] = useState(initialMemberId || members[0]?.id || "");
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedSession = sessions.find((s) => s.id === sessionId) ?? sessions[0];
  const offeringMap = new Map(config.offerings.map((o) => [o.code, o]));
  const selectedOffering = selectedSession ? offeringMap.get(selectedSession.offeringCode) : undefined;

  const handleQuickAdd = async () => {
    if (!quickName.trim()) {
      setError("Enter a member name first.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const created = await onQuickAddMember(quickName.trim());
      setMemberId(created.id);
      setQuickName("");
      setQuickOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add member.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async () => {
    if (!memberId || !sessionId) {
      setError("Select both a session and a member.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onConfirm(memberId, sessionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Book a session" subtitle="Reserve a spot for a member" close={onClose}>
      {error && (
        <div className="inline-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <label>Session</label>
      <select value={sessionId} onChange={(e) => { setSessionId(e.target.value); setError(null); }}>
        {sessions.map((s) => {
          const o = offeringMap.get(s.offeringCode);
          return (
            <option key={s.id} value={s.id}>
              {s.id} · {o?.name ?? s.offeringCode} · Week {s.week} {s.day} {s.slot} ({s.booked}/{s.capacity})
            </option>
          );
        })}
      </select>

      {selectedSession && selectedOffering && (
        <div className="selected-summary">
          <span className="summary-icon">
            <CalendarDays size={19} />
          </span>
          <div>
            <b>{selectedOffering.name}</b>
            <p>
              Week {selectedSession.week} · {selectedSession.day} · {selectedSession.slot} ·{" "}
              {selectedSession.booked}/{selectedSession.capacity} booked
            </p>
          </div>
          <strong>
            {config.currency}
            {selectedOffering.price}
          </strong>
        </div>
      )}

      <label>Member</label>
      <div className="search-field">
        <Search size={17} />
        <select value={memberId} onChange={(e) => { setMemberId(e.target.value); setError(null); }}>
          {members.map((m) => (
            <option value={m.id} key={m.id}>
              {m.name} · {m.id}
            </option>
          ))}
        </select>
      </div>

      {!quickOpen ? (
        <button type="button" className="inline-link" onClick={() => setQuickOpen(true)}>
          <UserPlus size={15} /> Quick add member
        </button>
      ) : (
        <div className="quick-add-box">
          <input
            placeholder="New member full name"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleQuickAdd();
            }}
          />
          <button type="button" className="secondary-button" onClick={() => setQuickOpen(false)}>
            Cancel
          </button>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void handleQuickAdd()}>
            Add
          </button>
        </div>
      )}

      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="primary-button wide" disabled={busy} onClick={() => void handleSubmit()}>
          {busy ? "Booking..." : "Confirm Booking"}
        </button>
      </div>
    </ModalShell>
  );
}

export function MemberModal({
  member,
  onSave,
  onClose,
}: {
  member: Member | null;
  onSave: (name: string, email: string, phone: string, existingId?: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError("Full name is required.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onSave(name.trim(), email.trim(), phone.trim(), member?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save member.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={member ? `Edit ${member.name}` : "Add a new member"}
      subtitle={member ? `Update profile (${member.id})` : "Create their profile in a few seconds"}
      close={onClose}
    >
      {error && (
        <div className="inline-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      <label>
        Full name <em>*</em>
      </label>
      <input
        placeholder="e.g. Jordan Lee"
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />
      <div className="form-grid">
        <div>
          <label>Email</label>
          <input
            type="email"
            placeholder="jordan@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label>Phone</label>
          <input
            placeholder="+1 555 000 0000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="primary-button wide" disabled={busy} onClick={() => void handleSubmit()}>
          {busy ? "Saving..." : "Save Member"}
        </button>
      </div>
    </ModalShell>
  );
}

export function ChangeSessionModal({
  reservation,
  config,
  sessions,
  onSave,
  onClose,
}: {
  reservation: Reservation;
  config: BusinessConfig;
  sessions: Session[];
  onSave: (reservationId: string, newSessionId: string) => Promise<void>;
  onClose: () => void;
}) {
  const current = sessions.find((s) => s.id === reservation.sessionId);
  const candidates = sessions.filter((s) => s.id !== reservation.sessionId && s.booked < s.capacity);
  const [targetId, setTargetId] = useState(candidates[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const offeringMap = new Map(config.offerings.map((o) => [o.code, o]));
  const currentOffering = current ? offeringMap.get(current.offeringCode) : undefined;

  const handleSubmit = async () => {
    if (!targetId) {
      setError("No open alternative sessions are available.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onSave(reservation.id, targetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change session.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title="Change session"
      subtitle={`Preserves Reservation ID ${reservation.id}`}
      close={onClose}
    >
      {error && (
        <div className="inline-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {current && currentOffering && (
        <div className="selected-summary">
          <span className="summary-icon">
            <TicketCheck size={19} />
          </span>
          <div>
            <b>Current: {currentOffering.name}</b>
            <p>
              {current.id} · Week {current.week} · {current.day} · {current.slot}
            </p>
          </div>
          <strong>{reservation.id}</strong>
        </div>
      )}

      <label>Select new session</label>
      <select value={targetId} onChange={(e) => { setTargetId(e.target.value); setError(null); }}>
        {candidates.length === 0 ? (
          <option value="">No open sessions available</option>
        ) : (
          candidates.map((s) => {
            const o = offeringMap.get(s.offeringCode);
            return (
              <option key={s.id} value={s.id}>
                {s.id} · {o?.name ?? s.offeringCode} · Week {s.week} {s.day} {s.slot} ({s.capacity - s.booked} open ·{" "}
                {config.currency}
                {o?.price ?? 0})
              </option>
            );
          })
        )}
      </select>

      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="primary-button wide"
          disabled={busy || !targetId}
          onClick={() => void handleSubmit()}
        >
          {busy ? "Saving..." : "Save Session Change"}
        </button>
      </div>
    </ModalShell>
  );
}

export function AttendModal({
  reservation,
  member,
  session,
  offeringName,
  onSubmit,
  onClose,
}: {
  reservation: Reservation;
  member?: Member;
  session?: Session;
  offeringName: string;
  onSubmit: (reservationId: string, rating: number, review: string) => Promise<void>;
  onClose: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setBusy(true);
    try {
      await onSubmit(reservation.id, rating, review);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit attendance.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title="Attend & leave feedback"
      subtitle={`${reservation.id} · ${member?.name ?? reservation.memberId}`}
      close={onClose}
    >
      {error && (
        <div className="inline-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="selected-summary">
        <span className="summary-icon">
          <CalendarDays size={19} />
        </span>
        <div>
          <b>{offeringName}</b>
          <p>
            {session ? `${session.id} · Week ${session.week} · ${session.day} · ${session.slot}` : reservation.sessionId}
          </p>
        </div>
        <strong>{rating} / 5</strong>
      </div>

      <label>Rating (1–5 stars)</label>
      <div className="star-picker" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            className={value <= rating ? "star-btn active" : "star-btn"}
            onClick={() => setRating(value)}
            aria-label={`${value} star${value === 1 ? "" : "s"}`}
          >
            <Star size={20} fill={value <= rating ? "currentColor" : "none"} />
          </button>
        ))}
      </div>

      <label>Short review (optional)</label>
      <textarea
        rows={3}
        placeholder="Share session feedback..."
        value={review}
        onChange={(e) => setReview(e.target.value)}
      />

      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="primary-button wide" disabled={busy} onClick={() => void handleSubmit()}>
          {busy ? "Submitting..." : "Submit Attendance"}
        </button>
      </div>
    </ModalShell>
  );
}

export function FeedbackViewModal({
  reservation,
  member,
  session,
  offeringName,
  onClose,
}: {
  reservation: Reservation;
  member?: Member;
  session?: Session;
  offeringName: string;
  onClose: () => void;
}) {
  const stars = reservation.rating ?? 5;
  return (
    <ModalShell
      title="Session feedback"
      subtitle={`${reservation.id} · ${member?.name ?? reservation.memberId}`}
      close={onClose}
    >
      <div className="selected-summary">
        <span className="summary-icon">
          <Star size={19} />
        </span>
        <div>
          <b>{offeringName}</b>
          <p>{session ? `${session.id} · Week ${session.week} · ${session.day} · ${session.slot}` : ""}</p>
        </div>
        <strong>{stars} / 5</strong>
      </div>
      <div className="feedback-card">
        <div className="stars">{"★".repeat(stars)}{"☆".repeat(5 - stars)}</div>
        <p>{reservation.review ? `“${reservation.review}”` : "No written review provided."}</p>
        <span>Verified attendance · {member?.name ?? reservation.memberId}</span>
      </div>
      <div className="modal-actions">
        <button type="button" className="primary-button" onClick={onClose}>
          Done
        </button>
      </div>
    </ModalShell>
  );
}

export function ConfirmDialog({
  title,
  subtitle,
  message,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  title: string;
  subtitle: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title={title} subtitle={subtitle} close={onClose}>
      <p className="confirm-copy">{message}</p>
      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          Keep as is
        </button>
        <button
          type="button"
          className={danger ? "danger-button" : "primary-button"}
          disabled={busy}
          onClick={() => void handleConfirm()}
        >
          {busy ? "Working..." : confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}

export function CommandSearchModal({
  config,
  sessions,
  members,
  reservations,
  onSelectSession,
  onSelectMember,
  onGoBookings,
  onClose,
}: {
  config: BusinessConfig;
  sessions: Session[];
  members: Member[];
  reservations: Reservation[];
  onSelectSession: (session: Session) => void;
  onSelectMember: (member: Member) => void;
  onGoBookings: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const offeringMap = new Map(config.offerings.map((o) => [o.code, o.name]));

  const matchedSessions = sessions
    .filter((s) => {
      if (!q) return true;
      const oName = (offeringMap.get(s.offeringCode) ?? s.offeringCode).toLowerCase();
      return (
        s.id.toLowerCase().includes(q) ||
        oName.includes(q) ||
        s.day.toLowerCase().includes(q) ||
        s.slot.toLowerCase().includes(q)
      );
    })
    .slice(0, 4);

  const matchedMembers = members
    .filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q),
    )
    .slice(0, 4);

  const matchedReservations = reservations
    .filter((r) => !q || r.id.toLowerCase().includes(q) || r.sessionId.toLowerCase().includes(q))
    .slice(0, 4);

  return (
    <ModalShell title="Quick search" subtitle="Jump to sessions, members, or reservations" close={onClose}>
      <div className="search-field">
        <Search size={17} />
        <input
          autoFocus
          placeholder="Search S-001, Maya, R-1000, Pilates..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="quick-results">
        {matchedSessions.length > 0 && (
          <div>
            <p className="nav-label">Sessions</p>
            {matchedSessions.map((s) => (
              <button
                type="button"
                key={s.id}
                className="quick-result-row"
                onClick={() => {
                  onClose();
                  onSelectSession(s);
                }}
              >
                <CalendarDays size={15} />
                <span>
                  <b>{s.id}</b> · {offeringMap.get(s.offeringCode) ?? s.offeringCode} · Week {s.week} {s.day} {s.slot}
                </span>
                <small>
                  {s.booked}/{s.capacity}
                </small>
              </button>
            ))}
          </div>
        )}

        {matchedMembers.length > 0 && (
          <div>
            <p className="nav-label">Members</p>
            {matchedMembers.map((m) => (
              <button
                type="button"
                key={m.id}
                className="quick-result-row"
                onClick={() => {
                  onClose();
                  onSelectMember(m);
                }}
              >
                <Users size={15} />
                <span>
                  <b>{m.name}</b> · {m.id}
                </span>
                <small>{m.email}</small>
              </button>
            ))}
          </div>
        )}

        {matchedReservations.length > 0 && (
          <div>
            <p className="nav-label">Reservations</p>
            {matchedReservations.map((r) => (
              <button
                type="button"
                key={r.id}
                className="quick-result-row"
                onClick={() => {
                  onClose();
                  onGoBookings();
                }}
              >
                <TicketCheck size={15} />
                <span>
                  <b>{r.id}</b> · {r.sessionId}
                </span>
                <small>{r.status}</small>
              </button>
            ))}
          </div>
        )}

        {matchedSessions.length === 0 && matchedMembers.length === 0 && matchedReservations.length === 0 && (
          <p className="empty-inline">No matching sessions, members, or reservations.</p>
        )}
      </div>
    </ModalShell>
  );
}

export function CreateBusinessModal({
  onCreate,
  onClose,
}: {
  onCreate: (config: BusinessConfig, seedDemo: boolean) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("$");
  const [capacity, setCapacity] = useState(6);
  const [totalWeeks, setTotalWeeks] = useState(4);
  const [weeksPerPeriod, setWeeksPerPeriod] = useState(2);
  const [days, setDays] = useState<string[]>(["Monday", "Wednesday", "Friday"]);
  const [slots, setSlots] = useState<string[]>(["09:00", "12:00", "15:00"]);
  const [newDay, setNewDay] = useState("");
  const [newSlot, setNewSlot] = useState("");
  const [offerings, setOfferings] = useState<Offering[]>([
    { code: "SVC1", name: "Standard Session", price: 45, color: PALETTE[0] },
    { code: "SVC2", name: "Priority Consultation", price: 75, color: PALETTE[1] },
  ]);
  const [seedDemo, setSeedDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const addDay = () => {
    const v = newDay.trim();
    if (!v) return;
    if (!days.some((d) => d.toLowerCase() === v.toLowerCase())) {
      setDays([...days, v]);
    }
    setNewDay("");
  };

  const addSlot = () => {
    const v = newSlot.trim();
    if (!v) return;
    if (!slots.some((s) => s.toLowerCase() === v.toLowerCase())) {
      setSlots([...slots, v]);
    }
    setNewSlot("");
  };

  const addOffering = () => {
    const idx = offerings.length + 1;
    setOfferings([
      ...offerings,
      {
        code: `SVC${idx}`,
        name: `Service ${idx}`,
        price: 35,
        color: PALETTE[(idx - 1) % PALETTE.length],
      },
    ]);
  };

  const handleSubmit = async () => {
    setError(null);
    const draft: BusinessConfig = {
      id: "custom",
      name: name.trim(),
      shortName: computeShortName(name),
      currency: currency.trim() || "$",
      capacity: Math.max(1, capacity),
      totalWeeks: Math.max(1, totalWeeks),
      weeksPerPeriod: Math.max(1, weeksPerPeriod),
      days,
      slots,
      offerings,
    };
    try {
      validateConfig(draft);
      setBusy(true);
      await onCreate(draft, seedDemo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create business.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title="Add your own business"
      subtitle="Configure your business name, schedule structure, and service catalog"
      close={onClose}
    >
      {error && (
        <div className="inline-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="form-grid">
        <div>
          <label>Business name *</label>
          <input
            placeholder="e.g. Apex Dental Clinic"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        </div>
        <div>
          <label>Currency symbol</label>
          <input value={currency} onChange={(e) => setCurrency(e.target.value)} />
        </div>
        <div>
          <label>Seats per session</label>
          <input
            type="number"
            min={1}
            value={capacity}
            onChange={(e) => setCapacity(Math.max(1, Number(e.target.value) || 1))}
          />
        </div>
        <div>
          <label>Total weeks / Weeks per period</label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <input
              aria-label="Total weeks"
              type="number"
              min={1}
              value={totalWeeks}
              onChange={(e) => setTotalWeeks(Math.max(1, Number(e.target.value) || 1))}
            />
            <input
              aria-label="Weeks per period"
              type="number"
              min={1}
              value={weeksPerPeriod}
              onChange={(e) => setWeeksPerPeriod(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
        </div>
      </div>

      <div className="editor-row">
        <label>Operating days</label>
        <div className="tag-editor">
          {days.map((d) => (
            <span key={d}>
              {d}{" "}
              <button
                type="button"
                className="tag-remove"
                aria-label={`Remove ${d}`}
                onClick={() => setDays(days.filter((x) => x !== d))}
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
              <Plus size={13} /> Add
            </button>
          </div>
        </div>
      </div>

      <div className="editor-row">
        <label>Daily time slots</label>
        <div className="tag-editor">
          {slots.map((s) => (
            <span key={s}>
              {s}{" "}
              <button
                type="button"
                className="tag-remove"
                aria-label={`Remove ${s}`}
                onClick={() => setSlots(slots.filter((x) => x !== s))}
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
              <Plus size={13} /> Add
            </button>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <label>Offerings / services</label>
        <div className="create-biz-offerings">
          {offerings.map((o, idx) => (
            <div className="create-biz-offering-row" key={idx}>
              <i style={{ background: o.color }} />
              <input
                aria-label="Code"
                value={o.code}
                onChange={(e) =>
                  setOfferings(offerings.map((item, i) => (i === idx ? { ...item, code: e.target.value.toUpperCase() } : item)))
                }
              />
              <input
                aria-label="Service name"
                value={o.name}
                onChange={(e) =>
                  setOfferings(offerings.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)))
                }
              />
              <input
                aria-label="Price"
                type="number"
                min={0}
                step="0.5"
                value={o.price}
                onChange={(e) =>
                  setOfferings(offerings.map((item, i) => (i === idx ? { ...item, price: Number(e.target.value) } : item)))
                }
              />
              <button
                type="button"
                className="secondary-button"
                onClick={() => setOfferings(offerings.filter((_, i) => i !== idx))}
              >
                <X size={13} />
              </button>
            </div>
          ))}
          <button type="button" className="add-offering" onClick={addOffering}>
            <Plus size={15} /> Add another service
          </button>
        </div>
      </div>

      <label className="checkbox-row">
        <input type="checkbox" checked={seedDemo} onChange={(e) => setSeedDemo(e.target.checked)} />
        <span>Seed starter demo members & bookings (leave unchecked to start fresh)</span>
      </label>

      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="primary-button wide"
          disabled={busy}
          onClick={() => void handleSubmit()}
        >
          <Building2 size={16} />
          {busy ? "Creating..." : "Create Business"}
        </button>
      </div>
    </ModalShell>
  );
}
