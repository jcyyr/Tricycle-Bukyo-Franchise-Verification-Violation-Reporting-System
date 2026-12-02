import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { getUser, endSession, initials } from "../auth";
import {
  Car,
  Info,
  ChevronDown,
  Menu,
  ShieldCheck,
  LayoutGrid,
  Users,
  UserPlus,
  Activity,
  History,
  Server,
  TriangleAlert,
  Settings,
  CircleUser,
  Lock,
  LogOut,
} from "lucide-react";
import "./AdminLayout.css";

const sections = [
  { items: [{ to: "/admin/dashboard", label: "Dashboard", icon: LayoutGrid }] },
  {
    title: "Administration",
    items: [
      { to: "/admin/users", label: "User Management", icon: Users },
      { to: "/admin/accounts", label: "Account Management", icon: UserPlus },
    ],
  },
  {
    title: "Monitoring",
    items: [
      { to: "/admin/activity", label: "Activity / History", icon: Activity },
      { to: "/admin/audit-logs", label: "Audit Logs", icon: History },
      { to: "/admin/system", label: "System Monitoring", icon: Server },
      { to: "/admin/violations", label: "Violation Monitoring", icon: TriangleAlert },
    ],
  },
  {
    title: "System",
    items: [
      { to: "/admin/security", label: "Security / Configuration", icon: Settings },
    ],
  },
];

const bottomItems = [
  { to: "/admin/account", label: "Account / Profile", icon: CircleUser },
  { to: "/admin/password", label: "Change Password", icon: Lock },
  { to: "/admin/about", label: "About", icon: Info },
];

function Link({ to, label, icon: Icon, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) => `ad-link ${isActive ? "active" : ""}`}
    >
      <Icon size={18} />
      {label}
    </NavLink>
  );
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const user = getUser();
  const close = () => setOpen(false);

  const handleLogout = () => {
    endSession();
    navigate("/login", { replace: true });
  };

  return (
    <div className="ad-layout">
      <header className="ad-topbar">
        <div className="ad-topbar-left">
          <button className="ad-menu-btn" onClick={() => setOpen(!open)}>
            <Menu size={22} />
          </button>
          <div className="ad-brand-icon">
            <Car size={20} />
          </div>
          <div>
            <p className="ad-brand-name">Tagaytay City</p>
            <p className="ad-brand-sub">System Administration</p>
          </div>
        </div>

        <div className="ad-topbar-right">
          <NavLink to="/admin/about" className="ad-about">
            <Info size={16} /> About
          </NavLink>
          <div className="ad-user-wrap">
            <button className="ad-user" onClick={() => setMenu(!menu)}>
              <span className="ad-avatar">{initials(user?.full_name)}</span>
              <span className="ad-user-text">
                <span className="ad-user-name">{user?.full_name}</span>
                <span className="ad-user-role">System Admin</span>
              </span>
              <ChevronDown size={16} />
            </button>
            {menu && (
              <div className="ad-user-menu" onMouseLeave={() => setMenu(false)}>
                <button onClick={handleLogout}>
                  <LogOut size={16} /> Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="ad-body">
        <aside className={`ad-sidebar ${open ? "open" : ""}`}>
          <div className="ad-role">
            <ShieldCheck size={18} />
            <div>
              <p className="ad-role-name">System Administrator</p>
              <p className="ad-role-sub">Monitoring &amp; Administration</p>
            </div>
          </div>

          <nav className="ad-nav">
            {sections.map((s, i) => (
              <div key={i} className="ad-section">
                {s.title && <p className="ad-section-title">{s.title}</p>}
                {s.items.map((item) => (
                  <Link key={item.to} {...item} onClick={close} />
                ))}
              </div>
            ))}
          </nav>

          <div className="ad-bottom">
            {bottomItems.map((item) => (
              <Link key={item.to} {...item} onClick={close} />
            ))}
            <button className="ad-link ad-logout" onClick={handleLogout}>
              <LogOut size={18} /> Log out
            </button>
          </div>
        </aside>

        <main className="ad-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
