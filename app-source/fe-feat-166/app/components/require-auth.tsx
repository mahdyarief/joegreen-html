import type { JSX } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth } from "~/providers/auth-provider";

function RequireAuth({ children }: { children: JSX.Element }) {
  let auth = useAuth();
  let location = useLocation();

  if (!auth.user) {
    return (
      <Navigate
        to="/auth/login"
        state={{ from: auth.isSignOut ? "" : location }}
        replace
      />
    );
  }
  return children;
}

export default RequireAuth;
