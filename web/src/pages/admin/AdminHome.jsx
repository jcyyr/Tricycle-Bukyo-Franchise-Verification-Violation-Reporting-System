import { useNavigate } from "react-router-dom";
import { LogOut, ShieldCheck } from "lucide-react";
import { getUser, endSession } from "../../auth";

// Placeholder until the System Administrator module (user accounts,
// system settings, audit logs) is built.
export default function AdminHome() {
  const navigate = useNavigate();
  const user = getUser();

  return (
    <div style={{ maxWidth: 640, margin: "60px auto", padding: "0 20px" }}>
      <p style={{ display: "flex", alignItems: "center", gap: 8, color: "#1d4ed8", fontWeight: 600 }}>
        <ShieldCheck size={20} /> System Administrator
      </p>
      <h1 style={{ margin: "4px 0 8px" }}>Welcome, {user?.full_name}</h1>
      <p style={{ color: "#64748b" }}>
        The administrator module (user accounts, roles, system settings and
        activity logs) is coming soon.
      </p>
      <button
        onClick={() => {
          endSession();
          navigate("/login", { replace: true });
        }}
        style={{
          display: "flex", alignItems: "center", gap: 8, marginTop: 20,
          padding: "10px 16px", border: "1px solid #e2e8f0", borderRadius: 10,
          background: "#fff", fontWeight: 600, cursor: "pointer",
        }}
      >
        <LogOut size={18} /> Log out
      </button>
    </div>
  );
}
