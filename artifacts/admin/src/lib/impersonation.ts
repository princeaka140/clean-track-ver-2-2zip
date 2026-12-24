export function startImpersonation(token: string): void {
  const userAppUrl = import.meta.env.VITE_USER_APP_URL;
  if (!userAppUrl) {
    throw new Error("VITE_USER_APP_URL is required to open a tenant workspace.");
  }

  const destination = new URL("/admin-impersonate", userAppUrl);
  destination.hash = new URLSearchParams({ token }).toString();
  window.location.assign(destination.toString());
}
