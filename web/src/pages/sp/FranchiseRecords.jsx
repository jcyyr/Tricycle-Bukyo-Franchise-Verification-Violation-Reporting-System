import { useEffect, useState } from "react";
import {
  Search,
  Save,
  FilePlus,
  ArrowDownToLine,
  Wrench,
  Archive,
  ArchiveRestore,
  History,
  QrCode,
  X,
} from "lucide-react";
import { api, ZONES, formatDateTime } from "../../api";
import QrCodeModal from "./QrCodeModal";
import "./FranchiseRecords.css";

// Statuses SP can pick in the form. "Expired" is automatic (expiration
// date has passed) and "Archived" is set with the Archive button.
const STATUSES = ["Registered", "Dropped"];
const TABS = ["Registered", "Expired", "Dropped", "Archived"];

// Every box in the form. To add a field later, add one line here
// (and the matching column in the database and backend).
const formFields = [
  { name: "case_no", label: "Case No." },
  { name: "sticker_no", label: "Sticker No. (2023)" },
  { name: "operator_name", label: "Operator Name", required: true },
  { name: "new_mtop", label: "New MTOP" },
  { name: "make", label: "Make" },
  { name: "body_number", label: "Body Number" },
  { name: "mtc_number", label: "MTC Number" },
  { name: "motor_no", label: "Motor No." },
  { name: "chassis_no", label: "Chassis No." },
  { name: "plate_no", label: "Plate No." },
  { name: "or_number", label: "OR Number" },
  { name: "cr_number", label: "CR Number" },
  { name: "zone", label: "Zone", type: "select", options: ZONES },
  { name: "prev_operator_name", label: "Prev. Operator Name" },
  {
    name: "vehicle_status",
    label: "Vehicle Status",
    type: "select",
    options: STATUSES,
  },
  { name: "prev_motor_no", label: "Prev. Motor No." },
  { name: "prev_chassis_no", label: "Prev. Chassis No." },
  { name: "date_processed", label: "Date Processed", type: "date" },
  { name: "franchise_date", label: "Franchise Date", type: "date" },
  { name: "expiration_date", label: "Expiration Date", type: "date" },
  { name: "remarks", label: "Remarks", wide: true },
];

const emptyForm = Object.fromEntries(
  formFields.map((f) => [
    f.name,
    f.name === "vehicle_status" ? "Registered" : "",
  ]),
);

// Turns a database record into form values (empty values become "")
const toForm = (record) =>
  Object.fromEntries(formFields.map((f) => [f.name, record[f.name] ?? ""]));

// Status shown on the badge
const badgeStatus = (r) => (r.is_archived ? "Archived" : r.display_status);

export default function FranchiseRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [statusTab, setStatusTab] = useState("Registered");
  const [zoneFilter, setZoneFilter] = useState("");
  const [search, setSearch] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const [history, setHistory] = useState(null); // null = panel closed
  const [showQr, setShowQr] = useState(false);

  // Load the list from the database (waits 300ms after typing stops)
  useEffect(() => {
    let ignore = false;

    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      params.set("status", statusTab);
      if (zoneFilter) params.set("zone", zoneFilter);
      if (search.trim()) params.set("search", search.trim());

      api(`/api/franchises?${params.toString()}`)
        .then((data) => {
          if (!ignore) setRecords(data);
        })
        .catch((err) => {
          if (!ignore) setMessage({ type: "error", text: err.message });
        })
        .finally(() => {
          if (!ignore) setLoading(false);
        });
    }, 300);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [statusTab, zoneFilter, search, reloadKey]);

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const clearForm = () => {
    setForm(emptyForm);
    setSelected(null);
  };

  const selectRecord = (record) => {
    setSelected(record);
    setForm(toForm(record));
  };

  const reload = () => setReloadKey((k) => k + 1);

  const needsSelection = () => {
    if (selected) return false;
    showMessage("error", "Select a record from the list first.");
    return true;
  };

  // Save Record: creates a new record, or updates the selected one
  const saveRecord = async (overrides = {}) => {
    const payload = { ...form, ...overrides };

    if (!payload.operator_name.trim()) {
      showMessage("error", "Operator name is required.");
      return;
    }
    if (selected?.is_archived) {
      showMessage("error", "Restore this record before editing it.");
      return;
    }

    setSaving(true);
    try {
      const data = await api(
        selected ? `/api/franchises/${selected.id}` : "/api/franchises",
        {
          method: selected ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      showMessage("success", selected ? data.message + "." : "Record saved.");
      clearForm();
      reload();
    } catch (err) {
      showMessage("error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDropping = () => {
    if (needsSelection()) return;
    if (!window.confirm("Mark this franchise as Dropped?")) return;
    saveRecord({ vehicle_status: "Dropped" });
  };

  const handleChangeMotor = () => {
    if (needsSelection()) return;
    setForm({
      ...form,
      prev_motor_no: form.motor_no,
      prev_chassis_no: form.chassis_no,
      motor_no: "",
      chassis_no: "",
    });
    showMessage(
      "success",
      "Type the new motor and chassis numbers, then click Save Record.",
    );
  };

  // Archive (or restore) the selected record. Archived records are kept
  // for reference but hidden from the active lists.
  const handleArchive = async () => {
    if (needsSelection()) return;
    const archiving = !selected.is_archived;

    let reason = null;
    if (archiving) {
      reason = window.prompt(
        `Archive the record of ${selected.operator_name}?\nReason (optional):`,
      );
      if (reason === null) return; // clicked Cancel
    } else if (!window.confirm(`Restore the record of ${selected.operator_name}?`)) {
      return;
    }

    try {
      const data = await api(`/api/franchises/${selected.id}/archive`, {
        method: "PATCH",
        body: JSON.stringify({ archived: archiving, reason }),
      });
      showMessage("success", data.message + ".");
      clearForm();
      reload();
    } catch (err) {
      showMessage("error", err.message);
    }
  };

  const openHistory = async () => {
    if (needsSelection()) return;
    setHistory([]);
    try {
      setHistory(await api(`/api/franchises/${selected.id}/history`));
    } catch (err) {
      setHistory(null);
      showMessage("error", err.message);
    }
  };

  return (
    <div className="fr-page">
      {/* TOP: title and action buttons */}
      <div className="fr-top">
        <h1 className="fr-title">Franchise Records</h1>
        <div className="fr-buttons">
          <button
            className="fr-btn fr-btn-primary"
            onClick={() => saveRecord()}
            disabled={saving || Boolean(selected?.is_archived)}
          >
            <Save size={18} />
            {saving ? "Saving..." : "Save Record"}
          </button>
          <button className="fr-btn" onClick={clearForm}>
            <FilePlus size={18} />
            New Record
          </button>
          <button
            className="fr-btn fr-btn-danger"
            onClick={handleDropping}
            disabled={Boolean(selected?.is_archived)}
          >
            <ArrowDownToLine size={18} />
            Dropping
          </button>
          <button
            className="fr-btn"
            onClick={handleChangeMotor}
            disabled={Boolean(selected?.is_archived)}
          >
            <Wrench size={18} />
            Change Motor
          </button>
          <button className="fr-btn" onClick={handleArchive}>
            {selected?.is_archived ? (
              <ArchiveRestore size={18} />
            ) : (
              <Archive size={18} />
            )}
            {selected?.is_archived ? "Restore" : "Archive"}
          </button>
          <button className="fr-btn" onClick={openHistory}>
            <History size={18} />
            History
          </button>
          <button
            className="fr-btn"
            onClick={() => !needsSelection() && setShowQr(true)}
            disabled={Boolean(selected?.is_archived)}
          >
            <QrCode size={18} />
            QR Code
          </button>
        </div>
      </div>

      {/* MIDDLE: the information form */}
      <div className="fr-form-card">
        {selected && (
          <p className="fr-editing">
            Editing: <b>{selected.operator_name}</b>
            <span className={`fr-badge fr-badge-${badgeStatus(selected).toLowerCase()}`}>
              {badgeStatus(selected)}
            </span>
          </p>
        )}
        <div className="fr-form-grid">
          {formFields.map((f) => (
            <div key={f.name} className={`fr-field ${f.wide ? "fr-wide" : ""}`}>
              <label htmlFor={f.name}>
                {f.label}
                {f.required && <span className="fr-req"> *</span>}
              </label>

              {f.type === "select" ? (
                <select
                  id={f.name}
                  name={f.name}
                  value={form[f.name]}
                  onChange={handleChange}
                >
                  {f.name === "zone" && <option value="">Select zone</option>}
                  {f.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={f.name}
                  name={f.name}
                  type={f.type || "text"}
                  value={form[f.name]}
                  onChange={handleChange}
                  autoComplete="off"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* BOTTOM: the results (only the table scrolls) */}
      <div className="fr-results">
        <div className="fr-results-bar">
          <div className="fr-tabs">
            {TABS.map((s) => (
              <button
                key={s}
                className={`fr-tab ${statusTab === s ? "active" : ""}`}
                onClick={() => {
                  setStatusTab(s);
                  clearForm();
                }}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="fr-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search masterlist..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="fr-select"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
          >
            <option value="">All zones</option>
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>

          {message && (
            <span className={`fr-msg fr-msg-${message.type}`}>
              {message.text}
            </span>
          )}

          <span className="fr-count">{records.length} record(s)</span>
        </div>

        <div className="fr-scroll">
          <table className="fr-table">
            <thead>
              <tr>
                <th>Sticker No.</th>
                <th>Operator Name</th>
                <th>New MTOP</th>
                <th>Plate No.</th>
                <th>Motor No.</th>
                <th>Chassis No.</th>
                <th>Zone</th>
                <th>Status</th>
                <th>Expiration</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" className="fr-empty">
                    Loading...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="9" className="fr-empty">
                    No records found.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr
                    key={r.id}
                    className={r.id === selected?.id ? "fr-row-selected" : ""}
                    onClick={() => selectRecord(r)}
                  >
                    <td>{r.sticker_no || "-"}</td>
                    <td className="fr-strong">{r.operator_name}</td>
                    <td>{r.new_mtop || "-"}</td>
                    <td>{r.plate_no || "-"}</td>
                    <td>{r.motor_no || "-"}</td>
                    <td>{r.chassis_no || "-"}</td>
                    <td>{r.zone || "-"}</td>
                    <td>
                      <span
                        className={`fr-badge fr-badge-${badgeStatus(r).toLowerCase()}`}
                      >
                        {badgeStatus(r)}
                      </span>
                    </td>
                    <td>{r.expiration_date || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showQr && selected && (
        <QrCodeModal record={selected} onClose={() => setShowQr(false)} />
      )}

      {/* EDIT HISTORY PANEL */}
      {history && (
        <div className="fr-overlay" onClick={() => setHistory(null)}>
          <div className="fr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fr-modal-head">
              <h2>Edit History: {selected?.operator_name}</h2>
              <button className="fr-icon-btn" onClick={() => setHistory(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="fr-modal-body">
              {history.length === 0 ? (
                <p className="fr-empty">No history yet.</p>
              ) : (
                <ul className="fr-history">
                  {history.map((h) => (
                    <li key={h.id}>
                      <div className="fr-history-top">
                        <span className={`fr-action fr-action-${h.action.split(" ")[0].toLowerCase()}`}>
                          {h.action}
                        </span>
                        <span className="fr-history-when">
                          {formatDateTime(h.created_at)}
                          {h.performed_by && ` · ${h.performed_by}`}
                        </span>
                      </div>
                      {h.details && <pre className="fr-history-details">{h.details}</pre>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
