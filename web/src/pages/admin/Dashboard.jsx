import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  Activity,
  FileText,
  CircleCheck,
  CircleX,
  Clock,
  TriangleAlert,
  Wallet,
  Server,
  Database,
  ShieldCheck,
  Shield,
  FolderOpen,
} from "lucide-react";
import { api } from "../../api";
import "./Dashboard.css";

// System Administrator dashboard: high-level statistics from every office
// (thesis: Monitoring and Dashboard Module, "view and monitor administrative
// reports"). All numbers come from GET /api/admin/stats.

function StatCard({ label, value, icon: Icon, tone }) {
  return (
    <div className="adx-stat">
      <div>
        <p className="adx-stat-label">{label}</p>
        <p className="adx-stat-value">{value ?? "-"}</p>
      </div>
      <span className={`adx-stat-icon ${tone}`}>
        <Icon size={20} />
      </span>
    </div>
  );
}

function Row({ label, value, icon: Icon, tone }) {
  return (
    <div className="adx-row">
      <span className={`adx-row-label ${tone}`}>
        <Icon size={16} />
        <span>{label}</span>
      </span>
      <strong>{value ?? "-"}</strong>
    </div>
  );
}

function Panel({ title, sub, icon: Icon, children }) {
  return (
    <section className="adx-panel">
      <header className="adx-panel-head">
        <Icon size={18} />
        <div>
          <p className="adx-panel-title">{title}</p>
          <p className="adx-panel-sub">{sub}</p>
        </div>
      </header>
      <div className="adx-panel-body">{children}</div>
    </section>
  );
}

function StatusItem({ label, status, icon: Icon, tone = "green" }) {
  return (
    <div className="adx-status">
      <span className={`adx-status-icon ${tone}`}>
        <Icon size={18} />
      </span>
      <span className="adx-status-label">{label}</span>
      <span className={`adx-status-text ${tone}`}>{status}</span>
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/admin/stats")
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);

  const u = stats?.users || {};
  const f = stats?.franchises || {};
  const v = stats?.violations || {};

  return (
    <div className="adx">
      <p className="adx-crumb">
        Home <span>/</span> <strong>Admin Dashboard</strong>
      </p>

      <div className="adx-head">
        <div>
          <h1>System Administrator Dashboard</h1>
          <p>System-wide monitoring, user administration, and activity oversight.</p>
        </div>
        <Link to="/admin/users" className="adx-primary">
          <Users size={18} /> Manage Users
        </Link>
      </div>

      {error && <p className="adx-error">{error}</p>}

      <div className="adx-stats">
        <StatCard label="Total Users" value={u.total} icon={Users} tone="blue" />
        <StatCard label="Active Users" value={u.active} icon={UserCheck} tone="green" />
        <StatCard label="Inactive Users" value={u.inactive} icon={UserX} tone="red" />
        <StatCard label="System Activities" value={stats?.activities} icon={Activity} tone="green" />
      </div>

      <div className="adx-panels">
        <Panel title="Franchise Record Statistics" sub="Records managed by SP" icon={FileText}>
          <Row label="Total Franchise Records" value={f.total} icon={FileText} tone="blue" />
          <Row label="Registered" value={f.registered} icon={CircleCheck} tone="green" />
          <Row label="Expired" value={f.expired} icon={Clock} tone="orange" />
          <Row label="Dropped" value={f.dropped} icon={UserX} tone="red" />
        </Panel>

        <Panel title="Violation Statistics" sub="Reports from TOPS" icon={TriangleAlert}>
          <Row label="Total Violations" value={v.total} icon={TriangleAlert} tone="blue" />
          <Row label="Paid Fines" value={v.paid} icon={CircleCheck} tone="green" />
          <Row label="Unpaid Fines" value={v.unpaid} icon={Clock} tone="red" />
          <Row label="Partially Paid" value={v.partial} icon={Wallet} tone="orange" />
        </Panel>

        <Panel title="Payment / Settlement Monitoring" sub="Treasury settlement activity" icon={Wallet}>
          <Row label="Settled (Paid)" value={v.paid} icon={CircleCheck} tone="green" />
          <Row label="Outstanding (Unpaid)" value={v.unpaid} icon={CircleX} tone="red" />
          <Row label="Partially Paid" value={v.partial} icon={Wallet} tone="orange" />
          <Link to="/admin/audit-logs" className="adx-row adx-row-link">
            <span className="adx-row-label blue">
              <Activity size={16} />
              <span>View Audit Activity</span>
            </span>
            <small>{stats?.activities ?? 0} logs</small>
          </Link>
        </Panel>
      </div>

      <section className="adx-panel">
        <header className="adx-panel-head">
          <Server size={18} />
          <div>
            <p className="adx-panel-title">System Status</p>
            <p className="adx-panel-sub">Department and module status</p>
          </div>
        </header>
        <div className="adx-status-grid">
          <StatusItem label="SP Module" status="Operational" icon={FolderOpen} />
          <StatusItem label="Treasury Module" status="Operational" icon={Wallet} />
          <StatusItem label="TOPS Mobile" status="Mobile Web" icon={Shield} tone="blue" />
          <StatusItem
            label="Database"
            status={error ? "Unreachable" : stats ? stats.database : "Checking..."}
            icon={Database}
            tone={error ? "red" : "green"}
          />
          <StatusItem label="Authentication" status="Active" icon={ShieldCheck} />
          <StatusItem label="Audit Logging" status="Active" icon={Activity} />
        </div>
      </section>
    </div>
  );
}
