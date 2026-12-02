import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { api, ZONES, VIOLATION_STATUSES, formatDateTime } from "../../api";
import "./SPPages.css";

const FRANCHISE_STATUSES = ["Registered", "Expired", "Dropped", "Archived"];

const REPORTS = {
  franchises: "Franchise Masterlist",
  violations: "Violation Reports",
};

export default function Reports() {
  const [type, setType] = useState("franchises");
  const [status, setStatus] = useState("");
  const [zone, setZone] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (zone) params.set("zone", zone);
    if (type === "violations") {
      if (from) params.set("from", from);
      if (to) params.set("to", to);
    }

    const timer = setTimeout(() => {
      setLoading(true);
      api(`/api/${type}?${params.toString()}`)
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
    }, 0);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [type, status, zone, from, to]);

  const changeType = (value) => {
    setType(value);
    setStatus("");
    setRows([]);
  };

  // The filters in words, printed under the report title
  const filterText = [
    status && `Status: ${status}`,
    zone && `Zone: ${zone}`,
    type === "violations" && from && `From: ${from}`,
    type === "violations" && to && `To: ${to}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const statuses = type === "franchises" ? FRANCHISE_STATUSES : VIOLATION_STATUSES;

  return (
    <div className="spx-page">
      <div className="spx-head spx-no-print">
        <div>
          <h1 className="spx-title">Reports</h1>
          <p className="spx-sub">Choose a report and filters, then print or save as PDF</p>
        </div>
        <button
          className="spx-btn spx-btn-primary"
          onClick={() => window.print()}
          disabled={loading || rows.length === 0}
        >
          <Printer size={18} />
          Print Report
        </button>
      </div>

      <div className="spx-card spx-filters spx-no-print">
        <div className="spx-field">
          <label htmlFor="rp-type">Report</label>
          <select id="rp-type" value={type} onChange={(e) => changeType(e.target.value)}>
            {Object.entries(REPORTS).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="spx-field">
          <label htmlFor="rp-status">Status</label>
          <select id="rp-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{type === "franchises" ? "All active" : "All"}</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="spx-field">
          <label htmlFor="rp-zone">Zone</label>
          <select id="rp-zone" value={zone} onChange={(e) => setZone(e.target.value)}>
            <option value="">All zones</option>
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
        {type === "violations" && (
          <>
            <div className="spx-field">
              <label htmlFor="rp-from">From</label>
              <input id="rp-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="spx-field">
              <label htmlFor="rp-to">To</label>
              <input id="rp-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </>
        )}
      </div>

      {error && <p className="spx-msg spx-no-print">{error}</p>}

      <div className="spx-card">
        <div className="spx-report-head">
          <h2>{REPORTS[type]}</h2>
          <p>Sangguniang Panlungsod of Tagaytay City</p>
          {filterText && <p>{filterText}</p>}
          <p>
            Generated {formatDateTime(new Date().toISOString())} · {rows.length} record(s)
          </p>
        </div>

        <div className="spx-table-wrap">
          {type === "franchises" ? (
            <FranchiseTable rows={rows} loading={loading} />
          ) : (
            <ViolationTable rows={rows} loading={loading} />
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyRow({ cols, loading }) {
  return (
    <tr>
      <td colSpan={cols} className="spx-empty">
        {loading ? "Loading..." : "No records match these filters."}
      </td>
    </tr>
  );
}

function FranchiseTable({ rows, loading }) {
  return (
    <table className="spx-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Operator Name</th>
          <th>MTOP</th>
          <th>Body No.</th>
          <th>Plate No.</th>
          <th>Motor No.</th>
          <th>Chassis No.</th>
          <th>Zone</th>
          <th>Status</th>
          <th>Expiration</th>
        </tr>
      </thead>
      <tbody>
        {loading || rows.length === 0 ? (
          <EmptyRow cols={10} loading={loading} />
        ) : (
          rows.map((r, i) => (
            <tr key={r.id}>
              <td>{i + 1}</td>
              <td>{r.operator_name}</td>
              <td>{r.new_mtop || "-"}</td>
              <td>{r.body_number || "-"}</td>
              <td>{r.plate_no || "-"}</td>
              <td>{r.motor_no || "-"}</td>
              <td>{r.chassis_no || "-"}</td>
              <td>{r.zone || "-"}</td>
              <td>{r.is_archived ? "Archived" : r.display_status}</td>
              <td>{r.expiration_date || "-"}</td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}

function ViolationTable({ rows, loading }) {
  return (
    <table className="spx-table">
      <thead>
        <tr>
          <th>#</th>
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
          <EmptyRow cols={8} loading={loading} />
        ) : (
          rows.map((v, i) => (
            <tr key={v.id}>
              <td>{i + 1}</td>
              <td>{formatDateTime(v.occurred_at)}</td>
              <td>{[v.plate_no, v.body_number].filter(Boolean).join(" / ") || "-"}</td>
              <td>{v.operator_name || "Unregistered"}</td>
              <td>{v.violation}</td>
              <td>{v.location_text || "-"}</td>
              <td>{v.officer_name || "-"}</td>
              <td>{v.status}</td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
