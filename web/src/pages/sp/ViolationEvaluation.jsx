import { useEffect, useState } from "react";
import { MapPin, X, RotateCcw } from "lucide-react";
import {
  api,
  API_URL,
  ZONES,
  VIOLATION_STATUSES,
  formatDateTime,
} from "../../api";
import "./SPPages.css";

const statusTone = {
  Submitted: "blue",
  Forwarded: "amber",
  Assessed: "green",
};

const emptyFilters = {
  from: "",
  to: "",
  violation: "",
  status: "",
  zone: "",
  search: "",
};

// Google Maps link for the place the violation was recorded
const mapLink = (v) =>
  v.latitude && v.longitude
    ? `https://www.google.com/maps?q=${v.latitude},${v.longitude}`
    : null;

export default function ViolationEvaluation() {
  const [filters, setFilters] = useState(emptyFilters);
  const [types, setTypes] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null); // report shown in the panel

  useEffect(() => {
    api("/api/violations/types")
      .then(setTypes)
      .catch(() => setTypes([]));
  }, []);

  // Reload the list when a filter changes (waits 300ms after typing stops)
  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value.trim()) params.set(key, value.trim());
      });

      api(`/api/violations?${params.toString()}`)
        .then((data) => {
          if (!ignore) {
            setRows(data);
            setError("");
          }
        })
        .catch((err) => {
          if (!ignore) setError(err.message);
        })
        .finally(() => {
          if (!ignore) setLoading(false);
        });
    }, 300);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [filters]);

  const setFilter = (e) =>
    setFilters({ ...filters, [e.target.name]: e.target.value });

  return (
    <div className="spx-page">
      <div className="spx-head">
        <div>
          <h1 className="spx-title">Violation Evaluation</h1>
          <p className="spx-sub">
            Review and filter violation reports submitted by TOPS Officers
          </p>
        </div>
      </div>

      <div className="spx-card spx-filters">
        <div className="spx-field spx-grow">
          <label htmlFor="ve-search">Search</label>
          <input
            id="ve-search"
            name="search"
            placeholder="Plate, body no., MTC, operator, location..."
            value={filters.search}
            onChange={setFilter}
          />
        </div>
        <div className="spx-field">
          <label htmlFor="ve-from">From</label>
          <input id="ve-from" name="from" type="date" value={filters.from} onChange={setFilter} />
        </div>
        <div className="spx-field">
          <label htmlFor="ve-to">To</label>
          <input id="ve-to" name="to" type="date" value={filters.to} onChange={setFilter} />
        </div>
        <div className="spx-field">
          <label htmlFor="ve-violation">Violation</label>
          <select id="ve-violation" name="violation" value={filters.violation} onChange={setFilter}>
            <option value="">All violations</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="spx-field">
          <label htmlFor="ve-status">Status</label>
          <select id="ve-status" name="status" value={filters.status} onChange={setFilter}>
            <option value="">All</option>
            {VIOLATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="spx-field">
          <label htmlFor="ve-zone">Zone</label>
          <select id="ve-zone" name="zone" value={filters.zone} onChange={setFilter}>
            <option value="">All zones</option>
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
        <button className="spx-btn" onClick={() => setFilters(emptyFilters)}>
          <RotateCcw size={16} />
          Clear
        </button>
      </div>

      {error && <p className="spx-msg">{error}</p>}

      <div className="spx-card">
        <p className="spx-muted" style={{ margin: "0 0 10px" }}>
          {rows.length} report(s). Click a row to see the details.
        </p>
        <div className="spx-table-wrap">
          <table className="spx-table">
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>Plate / Body No.</th>
                <th>Operator</th>
                <th>Violation</th>
                <th>Location</th>
                <th>Officer</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading || rows.length === 0 ? (
                <tr>
                  <td colSpan="7" className="spx-empty">
                    {loading
                      ? "Loading..."
                      : "No violation reports yet. They appear here once TOPS Officers submit them."}
                  </td>
                </tr>
              ) : (
                rows.map((v) => (
                  <tr key={v.id} className="spx-click" onClick={() => setOpen(v)}>
                    <td>{formatDateTime(v.occurred_at)}</td>
                    <td>{[v.plate_no, v.body_number].filter(Boolean).join(" / ") || "-"}</td>
                    <td>{v.operator_name || <i>Unregistered</i>}</td>
                    <td>{v.violation}</td>
                    <td>{v.location_text || (mapLink(v) ? "GPS recorded" : "-")}</td>
                    <td>{v.officer_name || "-"}</td>
                    <td>
                      <span className={`spx-badge spx-tone-${statusTone[v.status] || "gray"}`}>
                        {v.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <div className="spx-overlay" onClick={() => setOpen(null)}>
          <div className="spx-modal" onClick={(e) => e.stopPropagation()}>
            <div className="spx-modal-head">
              <h2>Violation Report #{open.id}</h2>
              <button className="spx-btn" onClick={() => setOpen(null)}>
                <X size={16} />
              </button>
            </div>
            <dl className="spx-details">
              <dt>Violation</dt>
              <dd>{open.violation}</dd>
              <dt>Status</dt>
              <dd>{open.status}</dd>
              <dt>Date &amp; Time</dt>
              <dd>{formatDateTime(open.occurred_at)}</dd>
              <dt>Operator</dt>
              <dd>{open.operator_name || "Unregistered unit"}</dd>
              <dt>Zone</dt>
              <dd>{open.zone || "-"}</dd>
              <dt>Plate No.</dt>
              <dd>{open.plate_no || "-"}</dd>
              <dt>Body No.</dt>
              <dd>{open.body_number || "-"}</dd>
              <dt>MTC No.</dt>
              <dd>{open.mtc_number || "-"}</dd>
              <dt>Officer</dt>
              <dd>{open.officer_name || "-"}</dd>
              <dt>Location</dt>
              <dd>
                {open.location_text || "-"}
                {mapLink(open) && (
                  <>
                    <br />
                    <a href={mapLink(open)} target="_blank" rel="noreferrer">
                      <MapPin size={14} /> View on map ({open.latitude}, {open.longitude})
                    </a>
                  </>
                )}
              </dd>
              <dt>Notes</dt>
              <dd>{open.notes || "-"}</dd>
            </dl>
            {open.photo_path && (
              <img
                className="spx-photo"
                src={`${API_URL}/${open.photo_path}`}
                alt="Photo evidence"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
