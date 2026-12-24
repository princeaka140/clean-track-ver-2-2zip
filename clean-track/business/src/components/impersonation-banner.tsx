import { useNavigate } from "react-router-dom";
import { ShieldAlert, X } from "lucide-react";

const APP_TOKEN_KEY = "ct_token";
const APP_USER_KEY = "ct_user";
const IMPERSONATION_BACKUP_KEY = "ct_admin_impersonation_backup";

function parseJwt(token: string): Record<string, any> | null {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function useImpersonation() {
  const token = localStorage.getItem(APP_TOKEN_KEY);
  if (!token) return { isImpersonating: false, impersonatedBy: null, businessName: null };

  const payload = parseJwt(token);
  if (!payload?.impersonatedBy) return { isImpersonating: false, impersonatedBy: null, businessName: null };

  return {
    isImpersonating: true,
    impersonatedBy: payload.impersonatedBy as { adminId: number; adminName: string; adminEmail: string },
    businessName: payload.name as string | null,
  };
}

export function exitImpersonation(): void {
  const backup = localStorage.getItem(IMPERSONATION_BACKUP_KEY);
  localStorage.removeItem(APP_TOKEN_KEY);
  if (backup) {
    try {
      const saved = JSON.parse(backup) as { token?: string; user?: string | null };
      if (saved.token) localStorage.setItem(APP_TOKEN_KEY, saved.token);
      if (saved.user) localStorage.setItem(APP_USER_KEY, saved.user);
      else localStorage.removeItem(APP_USER_KEY);
    } catch {
      localStorage.removeItem(APP_USER_KEY);
    } finally {
      localStorage.removeItem(IMPERSONATION_BACKUP_KEY);
    }
  }
  const adminAppUrl = import.meta.env.VITE_ADMIN_APP_URL;
  window.location.href = adminAppUrl ? `${adminAppUrl.replace(/\/$/, "")}/admin` : "/";
}

export function ImpersonationBanner() {
  const { isImpersonating, impersonatedBy, businessName } = useImpersonation();

  if (!isImpersonating || !impersonatedBy) return null;

  return (
    <div className="w-full bg-amber-500 text-amber-950 px-4 py-2 flex items-center justify-between text-sm font-medium z-50">
      <div className="flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>
          You are viewing as{" "}
          <strong>{businessName ?? "a customer workspace"}</strong>.
          Admin: <strong>{impersonatedBy.adminName}</strong> — this session is fully audited.
        </span>
      </div>
      <button
        onClick={exitImpersonation}
        className="flex items-center gap-1 bg-amber-700/20 hover:bg-amber-700/40 border border-amber-700/40 rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ml-4"
      >
        <X className="w-3 h-3" />
        Exit Impersonation
      </button>
    </div>
  );
}
