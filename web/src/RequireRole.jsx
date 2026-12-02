import { Navigate, useLocation } from "react-router-dom";
import { getUser, homeFor } from "./auth";

// Only lets the given role(s) open these pages. Not logged in -> Login page.
// Logged in with another role -> that role's own home page.
export default function RequireRole({ roles, children }) {
  const user = getUser();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!roles.includes(user.role)) {
    return <Navigate to={homeFor(user)} replace />;
  }
  return children;
}
