import type { NextFunction, Request, Response } from "express";

/**
 * Phase D — Structured Logger
 *
 * Provides INFO / WARN / ERROR levels with timestamps, request IDs,
 * and optional user/laundry context. Outputs JSON in production,
 * human-readable in development.
 */

export type LogLevel = "INFO" | "WARN" | "ERROR";

export interface LogContext {
  requestId?: string;
  laundryId?: number;
  userId?: number;
  userType?: string;
  endpoint?: string;
  method?: string;
  durationMs?: number;
  statusCode?: number;
  [key: string]: unknown;
}

interface RecentRequest {
  completedAt: number;
  durationMs: number;
  statusCode: number;
}

const IS_PRODUCTION = process.env.NODE_ENV === "production";
const REQUEST_WINDOW_MS = 60_000;
const MAX_RECENT_REQUESTS = 2_000;
const recentRequests: RecentRequest[] = [];

function formatLog(level: LogLevel, message: string, context?: LogContext): string {
  const ts = new Date().toISOString();
  if (IS_PRODUCTION) {
    return JSON.stringify({ ts, level, message, ...context });
  }
  const ctx = context
    ? " " + Object.entries(context)
        .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
        .join(" ")
    : "";
  return `[${ts}] ${level.padEnd(5)} ${message}${ctx}`;
}

export function log(message: string, context?: LogContext): void {
  console.log(formatLog("INFO", message, context));
}

export function warn(message: string, context?: LogContext): void {
  console.warn(formatLog("WARN", message, context));
}

export function logError(message: string, error?: unknown, context?: LogContext): void {
  const extra: LogContext = { ...context };
  if (error instanceof Error) {
    extra.errorMessage = error.message;
    extra.stack = error.stack;
  } else if (error !== undefined) {
    extra.error = String(error);
  }
  console.error(formatLog("ERROR", message, extra));
}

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

export function makeRequestLogger() {
  return function requestLogger(
    req: Request & { requestId?: string; auth?: { laundryId?: number; type?: string; ownerId?: number; workerId?: number } },
    res: Response,
    next: NextFunction
  ) {
    const start = Date.now();
    res.on("finish", () => {
      const durationMs = Date.now() - start;
      recentRequests.push({
        completedAt: Date.now(),
        durationMs,
        statusCode: res.statusCode,
      });
      if (recentRequests.length > MAX_RECENT_REQUESTS) recentRequests.shift();

      const ctx: LogContext = {
        requestId: req.requestId,
        method: req.method,
        endpoint: req.path,
        statusCode: res.statusCode,
        durationMs,
      };
      if (req.auth) {
        ctx.laundryId = req.auth.laundryId;
        ctx.userType = req.auth.type;
      }
      const level: LogLevel = res.statusCode >= 500 ? "ERROR" : res.statusCode >= 400 ? "WARN" : "INFO";
      const msg = `${req.method} ${req.path} ${res.statusCode} ${durationMs}ms`;
      if (level === "ERROR") console.error(formatLog(level, msg, ctx));
      else if (level === "WARN") console.warn(formatLog(level, msg, ctx));
      else console.log(formatLog(level, msg, ctx));
    });
    next();
  };
}
