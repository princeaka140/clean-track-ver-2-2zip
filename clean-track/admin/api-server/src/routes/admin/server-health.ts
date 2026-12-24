import { Router } from "express";
import { db } from "@workspace/db";
import { adminAuditLog, auditLog, errorLog } from "@workspace/db/schema";
import { and, count, desc, gte, sql } from "drizzle-orm";
import os from "os";
import { getRequestMetrics } from "../../lib/request-metrics.js";

export const adminServerHealthRouter = Router();

const ACTIVITY_WINDOW_HOURS = 24;
const ACTIVITY_LIMIT = 50;

interface ActivityEntry {
  id: string;
  source: "business-api" | "admin-api";
  type: "error" | "warning" | "user_action" | "admin_action";
  message: string;
  createdAt: string;
  endpoint?: string | null;
  method?: string | null;
  statusCode?: number | null;
  severity?: string;
}

async function probeBusinessApi() {
  const configuredUrl =
    process.env.BUSINESS_API_URL?.trim() ||
    (process.env.NODE_ENV === "production" ? "" : "http://127.0.0.1:3001");

  if (!configuredUrl) {
    return {
      status: "not_configured" as const,
      configured: false,
      error: "Set BUSINESS_API_URL to the Business API origin to monitor this service.",
    };
  }

  const startedAt = Date.now();
  try {
    const base = new URL(configuredUrl);
    const basePath = base.pathname.replace(/\/+$/, "");
    base.pathname = basePath.endsWith("/api")
      ? `${basePath}/healthz`
      : `${basePath}/api/healthz`;
    base.search = "";
    base.hash = "";

    const response = await fetch(base, { signal: AbortSignal.timeout(4_000) });
    const payload = await response.json() as {
      status?: string;
      uptimeSeconds?: number;
      database?: { status?: string; latencyMs?: number };
      requests?: {
        windowSeconds?: number;
        requests?: number;
        failedRequests?: number;
        averageLatencyMs?: number;
        lastRequestAt?: string | null;
      };
    };

    return {
      status: response.ok && payload.status === "ok"
        ? "healthy" as const
        : "degraded" as const,
      configured: true,
      latencyMs: Date.now() - startedAt,
      httpStatus: response.status,
      uptimeSeconds: payload.uptimeSeconds ?? null,
      database: payload.database ?? null,
      requests: payload.requests ?? null,
      error: response.ok ? null : "Business API health check reported a degraded service.",
    };
  } catch {
    return {
      status: "offline" as const,
      configured: true,
      latencyMs: Date.now() - startedAt,
      error: "Business API health check failed. Verify the service URL and availability.",
    };
  }
}

async function readActivity(since: Date) {
  const [errors, adminActions, businessActions, [errorCount], [warningCount], [adminActionCount], [businessActionCount]] =
    await Promise.all([
      db.select({
        id: errorLog.id,
        severity: errorLog.severity,
        message: errorLog.message,
        endpoint: errorLog.endpoint,
        method: errorLog.method,
        statusCode: errorLog.statusCode,
        createdAt: errorLog.createdAt,
      })
        .from(errorLog)
        .where(gte(errorLog.createdAt, since))
        .orderBy(desc(errorLog.createdAt))
        .limit(ACTIVITY_LIMIT),
      db.select({
        id: adminAuditLog.id,
        adminName: adminAuditLog.adminName,
        action: adminAuditLog.action,
        targetLaundryName: adminAuditLog.targetLaundryName,
        createdAt: adminAuditLog.createdAt,
      })
        .from(adminAuditLog)
        .where(gte(adminAuditLog.createdAt, since))
        .orderBy(desc(adminAuditLog.createdAt))
        .limit(ACTIVITY_LIMIT),
      db.select({
        id: auditLog.id,
        actorName: auditLog.actorName,
        actorType: auditLog.actorType,
        action: auditLog.action,
        createdAt: auditLog.createdAt,
      })
        .from(auditLog)
        .where(gte(auditLog.createdAt, since))
        .orderBy(desc(auditLog.createdAt))
        .limit(ACTIVITY_LIMIT),
      db.select({ total: count() }).from(errorLog)
        .where(and(gte(errorLog.createdAt, since), sql`${errorLog.severity} = 'error'`)),
      db.select({ total: count() }).from(errorLog)
        .where(and(gte(errorLog.createdAt, since), sql`${errorLog.severity} = 'warning'`)),
      db.select({ total: count() }).from(adminAuditLog)
        .where(gte(adminAuditLog.createdAt, since)),
      db.select({ total: count() }).from(auditLog)
        .where(gte(auditLog.createdAt, since)),
    ]);

  const entries: ActivityEntry[] = [
    ...errors.map((entry) => ({
      id: `error-${entry.id}`,
      source: "business-api" as const,
      type: entry.severity,
      message: entry.message.slice(0, 300),
      createdAt: entry.createdAt.toISOString(),
      endpoint: entry.endpoint,
      method: entry.method,
      statusCode: entry.statusCode,
      severity: entry.severity,
    })),
    ...adminActions.map((entry) => ({
      id: `admin-${entry.id}`,
      source: "admin-api" as const,
      type: "admin_action" as const,
      message: `${entry.adminName}: ${entry.action}${entry.targetLaundryName ? ` · ${entry.targetLaundryName}` : ""}`,
      createdAt: entry.createdAt.toISOString(),
    })),
    ...businessActions.map((entry) => ({
      id: `business-${entry.id}`,
      source: "business-api" as const,
      type: "user_action" as const,
      message: `${entry.actorName} (${entry.actorType}): ${entry.action}`,
      createdAt: entry.createdAt.toISOString(),
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, ACTIVITY_LIMIT);

  return {
    available: true,
    windowHours: ACTIVITY_WINDOW_HOURS,
    counts: {
      errors: Number(errorCount.total),
      warnings: Number(warningCount.total),
      adminActions: Number(adminActionCount.total),
      businessActions: Number(businessActionCount.total),
    },
    entries,
  };
}

adminServerHealthRouter.get("/", async (_req, res) => {
  const now = new Date();
  const since = new Date(now.getTime() - ACTIVITY_WINDOW_HOURS * 60 * 60 * 1000);
  const databaseStartedAt = Date.now();

  const [databaseResult, businessApi, activityResult] = await Promise.all([
    (async () => {
      try {
        const [ping, size] = await Promise.all([
          db.execute(sql`SELECT 1 AS ok`),
          db.execute(sql`SELECT pg_database_size(current_database())::bigint AS bytes, pg_size_pretty(pg_database_size(current_database())) AS pretty`),
        ]);
        const sizeRow = size.rows[0] as { bytes: string; pretty: string };
        const latencyMs = Date.now() - databaseStartedAt;
        return {
          status: ping.rows.length && latencyMs < 2_000 ? "healthy" as const : "degraded" as const,
          latencyMs,
          sizeBytes: Number(sizeRow.bytes),
          sizePretty: sizeRow.pretty,
          error: null,
        };
      } catch {
        return {
          status: "unreachable" as const,
          latencyMs: Date.now() - databaseStartedAt,
          sizeBytes: null,
          sizePretty: null,
          error: "Database health check failed. Verify the database connection and TLS configuration.",
        };
      }
    })(),
    probeBusinessApi(),
    (async () => {
      try {
        return await readActivity(since);
      } catch {
        return {
          available: false,
          windowHours: ACTIVITY_WINDOW_HOURS,
          counts: null,
          entries: [] as ActivityEntry[],
          error: "Activity history is unavailable because its database query failed.",
        };
      }
    })(),
  ]);

  const overallStatus =
    databaseResult.status === "unreachable" || businessApi.status === "offline"
      ? "critical"
      : databaseResult.status !== "healthy" ||
        businessApi.status !== "healthy" ||
        !activityResult.available
      ? "warning"
      : "healthy";

  const memory = process.memoryUsage();
  res.json({
    generatedAt: now.toISOString(),
    overallStatus,
    services: {
      adminApi: {
        status: "healthy",
        uptimeSeconds: Math.round(process.uptime()),
        nodeVersion: process.version,
        platform: process.platform,
        loadAverage: os.loadavg(),
        memory: {
          residentBytes: memory.rss,
          heapUsedBytes: memory.heapUsed,
          heapTotalBytes: memory.heapTotal,
        },
        requests: getRequestMetrics(),
      },
      businessApi,
      database: databaseResult,
    },
    activity: activityResult,
  });
});
