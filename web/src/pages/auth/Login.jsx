import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  Car,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Info,
  Building2,
  Wallet,
} from "lucide-react";
import { api } from "../../api";
import { getUser, saveLogin, homeFor } from "../../auth";
import "./Login.css";

// Shown under the form for demos. Hidden in the real (built) system unless
// VITE_SHOW_DEMO_ACCOUNTS=true is set in web/.env
const SHOW_DEMO =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === "true";
const DEMO_PASSWORD = "0000";
const DEMO_ACCOUNTS = [
  "systemadmin@tagaytayfranchise.demo",
  "sp.personnel@tagaytayfranchise.demo",
  "tops@tagaytayfranchise.demo",
  "treasury@tagaytayfranchise.demo",
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  // Already logged in: go straight to your module
  const current = getUser();
  if (current) return <Navigate to={homeFor(current)} replace />;

  // After login, go back to the page the user was trying to open (e.g. a
  // scanned QR link) if it belongs to their module; otherwise their home page.
  const nextPage = (user) => {
    const home = homeFor(user);
    const from = location.state?.from;
    const area = `/${home.split("/")[1]}/`;
    return from && from.startsWith(area) ? from : home;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { token, user } = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      saveLogin(token, user);
      navigate(nextPage(user), { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setError("");
  };

  return (
    <div className="lg-page">
      {/* LEFT: system name and offices */}
      <aside className="lg-hero">
        <div className="lg-brand">
          <div className="lg-brand-icon">
            <Car size={24} />
          </div>
          <div>
            <p className="lg-brand-name">City Government of Tagaytay</p>
            <p className="lg-brand-sub">Sangguniang Panlungsod</p>
          </div>
        </div>

        <div className="lg-hero-body">
          <h1>
            Web-Based Real-Time Tricycle and Bukyo Franchise Verification and
            Violation Reporting System
          </h1>
          <p>
            A centralized platform for the Sangguniang Panlungsod to manage
            franchise records and verify tricycle and bukyo units, with a
            Treasury module for violation assessment and fine settlement.
          </p>

          <div className="lg-offices">
            <div className="lg-office">
              <Building2 size={22} />
              <b>Sangguniang Panlungsod</b>
              <small>Franchise Records &amp; Verification</small>
            </div>
            <div className="lg-office">
              <Wallet size={22} />
              <b>Treasury</b>
              <small>Violation Assessment &amp; Settlement</small>
            </div>
          </div>
        </div>

        <p className="lg-copy">
          © {new Date().getFullYear()} City Government of Tagaytay. All rights
          reserved.
        </p>
      </aside>

      {/* RIGHT: the sign-in form */}
      <main className="lg-main">
        <div className="lg-mobile-brand">
          <div className="lg-brand-icon">
            <Car size={22} />
          </div>
          <div>
            <p className="lg-brand-name">City Government of Tagaytay</p>
            <p className="lg-brand-sub">Tricycle &amp; Bukyo Franchise System</p>
          </div>
        </div>

        <form className="lg-form" onSubmit={handleSubmit}>
          <h2>Sign in to your account</h2>
          <p className="lg-sub">Enter your credentials to access the system.</p>

          <label htmlFor="lg-email">Email Address</label>
          <div className="lg-input">
            <Mail size={18} />
            <input
              id="lg-email"
              type="email"
              placeholder="you@tagaytayfranchise.demo"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              autoFocus
              required
            />
          </div>

          <div className="lg-label-row">
            <label htmlFor="lg-password">Password</label>
            <button
              type="button"
              className="lg-link"
              onClick={() => setShowForgot(!showForgot)}
            >
              Forgot password?
            </button>
          </div>
          <div className="lg-input">
            <Lock size={18} />
            <input
              id="lg-password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="lg-eye"
              onClick={() => setShowPassword(!showPassword)}
              title={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {showForgot && (
            <p className="lg-note">
              Please contact the System Administrator to reset your password.
            </p>
          )}
          {error && <p className="lg-error">{error}</p>}

          <button type="submit" className="lg-submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>

          {SHOW_DEMO && (
            <div className="lg-demo">
              <p className="lg-demo-title">
                <Info size={16} /> Demo Accounts
              </p>
              <p className="lg-demo-text">
                Use the following to preview each department (password:{" "}
                <code>{DEMO_PASSWORD}</code>). Click one to fill it in.
              </p>
              <ul>
                {DEMO_ACCOUNTS.map((a) => (
                  <li key={a}>
                    <button type="button" onClick={() => fillDemo(a)}>
                      {a}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="lg-foot">
            Authorized personnel only. Access is restricted to verified accounts
            of the Sangguniang Panlungsod and Treasury offices.
          </p>
        </form>
      </main>
    </div>
  );
}
