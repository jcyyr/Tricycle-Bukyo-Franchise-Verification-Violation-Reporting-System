import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FolderOpen,
  CircleCheck,
  CalendarClock,
  CircleX,
  Archive,
  CalendarX,
} from "lucide-react";
import { api, formatDateTime } from "../../api";
import "./SPPages.css";

const cards = [
  { key: "active", label: "Active Records", icon: FolderOpen, tone: "blue" },
  { key: "registered", label: "Registered", icon: CircleCheck, tone: "green" },
  { key: "expiring_soon", label: "Expiring in 30 days", icon: CalendarClock, tone: "purple" },
  { key: "expired", label: "Expired", icon: CalendarX, tone: "amber" },
  { key: "dropped", label: "Dropped", icon: CircleX, tone: "red" },
  { key: "archived", label: "Archived", icon: Archive, tone: "gray" },
];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/franchises/stats")
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="spx-page">
      <div className="spx-head">
        <div>
          <h1 className="spx-title">Dashboard</h1>
          <p className="spx-sub">Overview of tricycle and bukyo franchise records</p>
        </div>
      </div>

      {error && <p className="spx-msg">{error}</p>}

      <div className="spx-stats">
        {cards.map(({ key, label, icon: Icon, tone }) => (
          <div key={key} className="spx-stat">
            <div className={`spx-stat-icon spx-tone-${tone}`}>
              <Icon size={20} />
            </div>
            <div>
              <p className="spx-stat-label">{label}</p>
              <p className="spx-stat-value">{stats ? stats.totals[key] : "–"}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="spx-card">
        <h2 className="spx-card-title">Franchises per Zone</h2>
        <div className="spx-table-wrap">
          <table className="spx-table">
            <thead>
              <tr>
                <th>Zone</th>
                <th className="spx-num">Registered</th>
                <th className="spx-num">Expired</th>
                <th className="spx-num">Dropped</th>
                <th className="spx-num">Total</th>
              </tr>
            </thead>
            <tbody>
              {!stats || stats.byZone.length === 0 ? (
                <tr>
                  <td colSpan="5" className="spx-empty">
                    {stats ? "No records yet." : "Loading..."}
                  </td>
                </tr>
              ) : (
                stats.byZone.map((z) => (
                  <tr key={z.zone}>
                    <td>{z.zone}</td>
                    <td className="spx-num">{z.registered}</td>
                    <td className="spx-num">{z.expired}</td>
                    <td className="spx-num">{z.dropped}</td>
                    <td className="spx-num"><b>{z.total}</b></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="spx-two">
        <div className="spx-card">
          <h2 className="spx-card-title">Expiring in the Next 30 Days</h2>
          {stats?.expiring.length ? (
            <ul className="spx-list">
              {stats.expiring.map((f) => (
                <li key={f.id}>
                  <div>
                    <b>{f.operator_name}</b>
                    <div className="spx-muted">
                      {f.plate_no || "No plate"} · {f.zone || "No zone"}
                    </div>
                  </div>
                  <span className="spx-badge spx-tone-purple">{f.expiration_date}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="spx-empty">{stats ? "Nothing expiring soon." : "Loading..."}</p>
          )}
        </div>

        <div className="spx-card">
          <h2 className="spx-card-title">Recent Activity</h2>
          {stats?.recent.length ? (
            <ul className="spx-list">
              {stats.recent.map((h) => (
                <li key={h.id}>
                  <div>
                    <b>{h.action}</b>: {h.operator_name}
                    <div className="spx-muted">
                      {formatDateTime(h.created_at)}
                      {h.performed_by && ` · ${h.performed_by}`}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="spx-empty">{stats ? "No activity yet." : "Loading..."}</p>
          )}
          <Link to="/sp/franchises" className="spx-muted">
            Go to Franchise Records →
          </Link>
        </div>
      </div>
    </div>
  );
}
