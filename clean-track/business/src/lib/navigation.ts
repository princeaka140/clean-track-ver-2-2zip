import type { NavigateFunction } from "react-router-dom";

export function navigateBack(
  navigate: NavigateFunction,
  fallback: string,
  preferredPath?: string,
): void {
  const currentPath = `${window.location.pathname}${window.location.search}`;

  if (preferredPath && preferredPath.startsWith("/") && !preferredPath.startsWith("//") && preferredPath !== currentPath) {
    navigate(preferredPath);
    return;
  }

  const historyIndex = window.history.state?.idx;
  if (typeof historyIndex === "number" && historyIndex > 0) {
    navigate(-1);
    return;
  }

  navigate(fallback, { replace: true });
}
