// Empty = same address as this page. During development Vite passes /api
// calls on to the backend (see vite.config.js), so this also works when a
// phone opens the system using the computer's IP. Set VITE_API_URL only if
// the backend is hosted somewhere else once deployed.
export const API_URL = import.meta.env.VITE_API_URL || "";

// The address phones use to open the system. QR codes link here, so it
// must NOT be "localhost" when TOPS scans with a phone. Set it in web/.env:
//   VITE_PUBLIC_URL=http://192.168.1.10:5173   (your computer's IP on Wi-Fi)
// or the real website address once the system is deployed.
export const PUBLIC_URL =
  import.meta.env.VITE_PUBLIC_URL || window.location.origin;

// The link inside a franchise QR. TOPS scans it and lands on the driver's file.
export const verifyLink = (token) => `${PUBLIC_URL}/tops/verify/${token}`;

export const ZONES = ["Zone I-A", "Zone I-B", "Zone II", "Zone III", "Zone IV"];

import { getToken, logout } from "./auth";

// Submitted by TOPS -> Forwarded to Treasury -> Assessed by Treasury
export const VIOLATION_STATUSES = ["Submitted", "Forwarded", "Assessed"];

// Calls the backend and returns the JSON. Throws an Error with the
// server's message when something goes wrong. Sends the login token so the
// backend knows who is asking (see backend/middleware/auth.js).
export async function api(path, options = {}) {
  const token = getToken();

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Could not reach the server. Check the backend and MySQL.");
  }

  const data = await res.json().catch(() => ({}));

  // Session ended (expired, logged out elsewhere, or account deactivated):
  // go back to the login page. The login request itself is left alone so it
  // can show "Incorrect email or password."
  if (res.status === 401 && token) {
    logout();
    window.location.assign("/login");
  }

  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data;
}

// "2026-12-03 14:05:00" -> "Dec 3, 2026, 2:05 PM"
export function formatDateTime(value) {
  if (!value) return "-";
  const d = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
