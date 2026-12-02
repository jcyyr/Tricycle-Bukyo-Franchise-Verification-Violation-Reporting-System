// Who is logged in, saved in the browser after a successful login.
// The token proves the login to the backend; it is sent with every request
// by api.js. The backend checks it, so editing this data in the browser
// does not give anyone extra access.

const KEY = "user";

export const ROLE_INFO = {
  admin: { home: "/admin/dashboard", label: "System Administrator" },
  sp_personnel: { home: "/sp/dashboard", label: "SP Personnel" },
  tops_officer: { home: "/tops/home", label: "TOPS Officer" },
  treasury: { home: "/treasury/dashboard", label: "Treasury Personnel" },
};

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function getUser() {
  const saved = read();
  return saved?.token && ROLE_INFO[saved.user?.role] ? saved.user : null;
}

export const getToken = () => read()?.token || null;

export function saveLogin(token, user) {
  localStorage.setItem(KEY, JSON.stringify({ token, user }));
}

// Forget the login in this browser. The Log out buttons also tell the
// backend to end the session (see endSession).
export function logout() {
  localStorage.removeItem(KEY);
}

// Ends the session on the server, then forgets it here
export async function endSession() {
  const token = getToken();
  logout();
  if (!token) return;
  try {
    await fetch(`${import.meta.env.VITE_API_URL || ""}/api/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Offline: the session still expires on its own
  }
}

// The first page each role sees after logging in
export const homeFor = (user) => ROLE_INFO[user?.role]?.home || "/login";

// "Jeffrey Y. Marasigan" -> "JM"
export const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((c) => /[A-Za-z]/.test(c))
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";
