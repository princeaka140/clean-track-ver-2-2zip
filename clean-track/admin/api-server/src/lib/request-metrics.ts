import type { Request, Response, NextFunction } from "express";

interface RecentRequest {
  completedAt: number;
  durationMs: number;
  statusCode: number;
}

const REQUEST_WINDOW_MS = 60_000;
const MAX_RECENT_REQUESTS = 2_000;
const recentRequests: RecentRequest[] = [];

export function getRequestMetrics() {
  const cutoff = Date.now() - REQUEST_WINDOW_MS;
  while (recentRequests.length > 0 && recentRequests[0].completedAt < cutoff) {
    recentRequests.shift();
  }

  const failedRequests = recentRequests.filter((request) => request.statusCode >= 500).length;
  const totalLatency = recentRequests.reduce((sum, request) => sum + request.durationMs, 0);

  return {
    windowSeconds: REQUEST_WINDOW_MS / 1000,
    requests: recentRequests.length,
    failedRequests,
    averageLatencyMs: recentRequests.length
      ? Math.round(totalLatency / recentRequests.length)
      : 0,
    lastRequestAt: recentRequests.length
      ? new Date(recentRequests[recentRequests.length - 1].completedAt).toISOString()
      : null,
  };
}

export function requestMetricsMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  const startedAt = Date.now();
  res.on("finish", () => {
    recentRequests.push({
      completedAt: Date.now(),
      durationMs: Date.now() - startedAt,
      statusCode: res.statusCode,
    });
    if (recentRequests.length > MAX_RECENT_REQUESTS) recentRequests.shift();
  });
  next();
}
