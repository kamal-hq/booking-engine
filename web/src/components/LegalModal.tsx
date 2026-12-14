import { ShieldCheck, Trash2 } from "lucide-react";
import { ModalShell } from "./Modals";

export type LegalTab = "privacy" | "terms";

const LOCAL_KEYS = [
  "booking_engine_state_v1",
  "booking_engine_custom_businesses_v1",
  "booking_engine_workspaces_v1",
];

export function LegalModal({
  tab,
  onSwitchTab,
  onClearLocalData,
  onClose,
}: {
  tab: LegalTab;
  onSwitchTab: (next: LegalTab) => void;
  onClearLocalData: () => void;
  onClose: () => void;
}) {
  const handleClear = () => {
    try {
      for (const k of LOCAL_KEYS) window.localStorage.removeItem(k);
    } catch {
      // Ignore storage access errors
    }
    onClearLocalData();
  };

  return (
    <ModalShell
      title={tab === "privacy" ? "Privacy Policy & Data" : "Terms of Service"}
      subtitle="Booking Engine · Effective December 14, 2026"
      close={onClose}
    >
      <div className="legal-tabs">
        <button
          type="button"
          className={tab === "privacy" ? "active" : ""}
          onClick={() => onSwitchTab("privacy")}
        >
          Privacy Policy
        </button>
        <button
          type="button"
          className={tab === "terms" ? "active" : ""}
          onClick={() => onSwitchTab("terms")}
        >
          Terms of Service
        </button>
      </div>

      {tab === "privacy" ? (
        <div className="legal-copy">
          <p className="legal-note">
            <ShieldCheck size={15} /> This deployment operates as a client-side workspace with optional local storage.
          </p>
          <h4>1. Information Stored Locally</h4>
          <p>
            Sample or user-entered workspace settings, custom business profiles, member records, bookings, and feedback
            remain inside your own browser&apos;s <code>localStorage</code> (or your local Java server&apos;s{" "}
            <code>data/state.json</code> file when self-hosted). No user login is required, and no form submissions are
            transmitted to external analytics or third-party databases by the hosted static app.
          </p>
          <h4>2. Third-Party Services</h4>
          <p>
            Stylesheets request web fonts from Google Fonts (<code>fonts.googleapis.com</code> /{" "}
            <code>fonts.gstatic.com</code>). No advertising cookies or third-party tracking scripts are used.
          </p>
          <h4>3. Retention, Children &amp; Deletion</h4>
          <p>
            Browser data persists only until cleared below or via browser settings. This tool is not directed at children
            under 13. For privacy questions or removal inquiries, contact <code>muhammad.kamal.hq@gmail.com</code>.
          </p>
          <div className="legal-actions">
            <button type="button" className="btn-danger-outline" onClick={handleClear}>
              <Trash2 size={14} /> Clear All Local Data &amp; Reset Demo
            </button>
          </div>
        </div>
      ) : (
        <div className="legal-copy">
          <h4>1. Acceptable Use</h4>
          <p>
            Booking Engine is provided for scheduling evaluation, demonstration, and studio capacity planning. You agree
            not to submit real sensitive payment card numbers, government IDs, or regulated health records into demo
            deployments.
          </p>
          <h4>2. Disclaimers &amp; Limitation of Liability</h4>
          <p>
            This software is provided &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo; without warranties of any kind.
            Because browser storage can be cleared by your device, do not rely on hosted demo state as a system of
            record. To the maximum extent permitted by law, the author is not liable for lost demo data or indirect
            damages.
          </p>
          <h4>3. Attribution &amp; Contact</h4>
          <p>
            Built with React, TypeScript, Lucide icons, and Java 17. Contact: <code>muhammad.kamal.hq@gmail.com</code>.
          </p>
        </div>
      )}
    </ModalShell>
  );
}
