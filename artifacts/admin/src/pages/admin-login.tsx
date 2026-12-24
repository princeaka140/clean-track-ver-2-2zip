import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GoogleLogin, GoogleOAuthProvider, type CredentialResponse } from "@react-oauth/google";
import { Shield, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/context/admin-context";

const API_BASE = (import.meta.env.VITE_ADMIN_API_URL || "/api").replace(/\/$/, "");
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const USER_APP_URL = import.meta.env.VITE_USER_APP_URL;

export default function AdminLogin() {
  const navigate = useNavigate();
  const { login } = useAdmin();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogleCredential = async (response: CredentialResponse) => {
    if (!response.credential) {
      setError("Google did not return an identity token. Try again.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const result = await fetch(`${API_BASE}/admin/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential }),
      });
      const data = await result.json();
      if (!result.ok) {
        setError(data.error ?? "Google sign-in failed");
        return;
      }

      login(data.token, data.admin);
      toast.success(`Welcome, ${data.admin.name}`);
      navigate("/admin", { replace: true });
    } catch {
      setError("Cannot reach the Admin server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-violet-600 mb-2">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">CleanTrack Admin</h1>
          <p className="text-slate-400 text-sm">Platform Command Center — Internal Access Only</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-5">
          <div>
            <h2 className="text-white text-lg font-semibold">Administrator Sign In</h2>
            <p className="text-slate-400 text-sm mt-1">
              Sign in with a Google account explicitly enabled for platform administration.
            </p>
          </div>

          {error && (
            <div role="alert" className="flex items-center gap-2 text-red-400 text-sm bg-red-950/40 border border-red-800/40 rounded-md px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {loading ? (
            <p role="status" className="text-center text-sm text-slate-300">Verifying your Google account…</p>
          ) : GOOGLE_CLIENT_ID ? (
            <div className="flex justify-center">
              <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
                <GoogleLogin
                  onSuccess={handleGoogleCredential}
                  onError={() => setError("Google sign-in was cancelled or could not be completed.")}
                  useOneTap={false}
                  theme="filled_black"
                  shape="rectangular"
                  text="continue_with"
                />
              </GoogleOAuthProvider>
            </div>
          ) : (
            <p role="alert" className="text-sm text-amber-300">
              Admin sign-in is not configured. Set VITE_GOOGLE_CLIENT_ID for this Admin frontend.
            </p>
          )}
        </div>

        {USER_APP_URL && (
          <p className="text-center text-slate-600 text-xs">
            Not a CleanTrack administrator?{" "}
            <a href={`${USER_APP_URL.replace(/\/$/, "")}/login`} className="text-slate-400 hover:text-slate-200 underline">
              Go to business login
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
