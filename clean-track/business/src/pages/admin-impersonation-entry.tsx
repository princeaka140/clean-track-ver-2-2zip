import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, type AuthUser } from "@/context/auth-context";
import { apiUrl } from "@/lib/api";

const TOKEN_KEY = "ct_token";
const USER_KEY = "ct_user";
const IMPERSONATION_BACKUP_KEY = "ct_admin_impersonation_backup";

interface OwnerIdentity extends AuthUser {
  type: "owner";
  id: number;
  name: string;
}

export default function AdminImpersonationEntry() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const started = useRef(false);
  const [error, setError] = useState("");
  const [token] = useState(() =>
    new URLSearchParams(window.location.hash.slice(1)).get("token")
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    if (!token) {
      setError("The support session link is missing or expired.");
      return;
    }

    fetch(apiUrl("/auth/me"), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("The support session is invalid or expired.");
        const identity = (await response.json()) as OwnerIdentity;
        if (identity.type !== "owner") throw new Error("This support session is not an owner account.");

        localStorage.setItem(
          IMPERSONATION_BACKUP_KEY,
          JSON.stringify({
            token: localStorage.getItem(TOKEN_KEY),
            user: localStorage.getItem(USER_KEY),
          })
        );
        login(token, identity);
        navigate("/dashboard", { replace: true });
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Could not start the support session.");
      });
  }, [login, navigate, token]);

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md text-center space-y-3">
        {error ? (
          <>
            <h1 className="text-lg font-semibold">Unable to start support session</h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <a href="/login" className="text-primary underline">Return to business login</a>
          </>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">Verifying support session…</p>
        )}
      </div>
    </main>
  );
}
