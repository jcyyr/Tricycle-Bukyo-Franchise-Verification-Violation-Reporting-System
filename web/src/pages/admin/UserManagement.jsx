import { useEffect, useState } from "react";
import { Search, UserPlus, Pencil, Power, X } from "lucide-react";
import { api } from "../../api";
import { getUser, ROLE_INFO } from "../../auth";
import "./UserManagement.css";

// User Management (thesis Figure 5): the System Administrator creates,
// views and updates accounts, assigns roles, and deactivates users.

const DEPARTMENTS = [
  "Sangguniang Panlungsod",
  "City Treasury",
  "Tagaytay Office of Public Safety",
  "Tricycle Franchise Office",
];

const EMPTY = {
  full_name: "",
  employee_id: "",
  email: "",
  role: "sp_personnel",
  department: "",
  password: "",
};

function UserForm({ initial, onClose, onSaved }) {
  const isNew = !initial.id;
  const isSelf = initial.id === getUser()?.id;
  const [form, setForm] = useState({ ...EMPTY, ...initial, password: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api(isNew ? "/api/users" : `/api/users/${initial.id}`, {
        method: isNew ? "POST" : "PUT",
        body: JSON.stringify(form),
      });
      onSaved(isNew ? "Account created." : "Account updated.");
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <div className="um-overlay" onMouseDown={onClose}>
      <form className="um-modal" onSubmit={submit} onMouseDown={(e) => e.stopPropagation()}>
        <header className="um-modal-head">
          <h2>{isNew ? "Add User" : "Edit User"}</h2>
          <button type="button" className="um-icon-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </header>

        <div className="um-modal-body">
          <label>
            Full name
            <input value={form.full_name} onChange={set("full_name")} required />
          </label>
          <label>
            Email
            <input type="email" value={form.email || ""} onChange={set("email")} required />
          </label>
          <label>
            Employee ID
            <input value={form.employee_id} onChange={set("employee_id")} required />
          </label>
          <label>
            Role
            <select value={form.role} onChange={set("role")} disabled={isSelf}>
              {Object.entries(ROLE_INFO).map(([value, info]) => (
                <option key={value} value={value}>
                  {info.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Department
            <select value={form.department || ""} onChange={set("department")}>
              <option value="">Based on role</option>
              {DEPARTMENTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            {isNew ? "Password" : "New password (leave blank to keep)"}
            <input
              type="password"
              value={form.password}
              onChange={set("password")}
              minLength={6}
              required={isNew}
              autoComplete="new-password"
            />
          </label>
          {error && <p className="um-error">{error}</p>}
        </div>

        <footer className="um-modal-foot">
          <button type="button" className="um-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="um-btn primary" disabled={saving}>
            {saving ? "Saving..." : isNew ? "Create Account" : "Save Changes"}
          </button>
        </footer>
      </form>
    </div>
  );
}

export default function UserManagement() {
  const me = getUser();
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = () =>
    api("/api/users")
      .then(setUsers)
      .catch((err) => setError(err.message));

  useEffect(() => {
    load();
  }, []);

  const flash = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(""), 3000);
  };

  const toggle = async (u) => {
    const verb = u.is_active ? "Deactivate" : "Activate";
    if (!window.confirm(`${verb} ${u.full_name}'s account?`)) return;
    try {
      const res = await api(`/api/users/${u.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      flash(res.message);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const q = query.trim().toLowerCase();
  const shown = users.filter((u) =>
    [u.full_name, u.email, u.employee_id, ROLE_INFO[u.role]?.label, u.department]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );

  return (
    <div className="um">
      <p className="adx-crumb">
        Home <span>/</span> <strong>User Management</strong>
      </p>

      <div className="adx-head">
        <div>
          <h1>User Management</h1>
          <p>Manage user accounts, roles, and access control.</p>
        </div>
        <button className="adx-primary" onClick={() => setEditing(EMPTY)}>
          <UserPlus size={18} /> Add User
        </button>
      </div>

      {message && <p className="um-success">{message}</p>}
      {error && <p className="um-error">{error}</p>}

      <div className="um-card um-search">
        <div className="um-search-box">
          <Search size={16} />
          <input
            placeholder="Search by name, email, or role..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="um-card um-table-wrap">
        <table className="um-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Department</th>
              <th>Status</th>
              <th className="um-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u.id}>
                <td className="um-name">{u.full_name}</td>
                <td className="um-muted">{u.email || "—"}</td>
                <td>{ROLE_INFO[u.role]?.label || u.role}</td>
                <td>{u.department || "—"}</td>
                <td>
                  <span className={`um-badge ${u.is_active ? "on" : "off"}`}>
                    {u.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="um-right">
                  <div className="um-actions">
                    <button className="um-icon-btn" title="Edit" onClick={() => setEditing(u)}>
                      <Pencil size={16} />
                    </button>
                    {u.id !== me?.id && (
                      <button
                        className={`um-icon-btn ${u.is_active ? "" : "off"}`}
                        title={u.is_active ? "Deactivate" : "Activate"}
                        onClick={() => toggle(u)}
                      >
                        <Power size={16} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={6} className="um-empty">
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <UserForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            flash(text);
            load();
          }}
        />
      )}
    </div>
  );
}
