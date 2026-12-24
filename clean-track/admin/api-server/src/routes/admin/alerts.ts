import { Router } from "express";
import { db } from "@workspace/db";
import { alerts, laundries } from "@workspace/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

export const adminAlertsRouter = Router();

const alertQuerySchema = z.object({
  status: z.enum(["open", "acknowledged", "resolved", "all"]).default("open"),
  severity: z.enum(["info", "warning", "critical"]).optional(),
  laundryId: z.coerce.number().int().positive().optional(),
});

adminAlertsRouter.get("/", async (req, res) => {
  try {
    const query = alertQuerySchema.parse(req.query);
    const conditions = [];

    if (query.status !== "all") conditions.push(eq(alerts.status, query.status));
    if (query.severity) conditions.push(eq(alerts.severity, query.severity));
    if (query.laundryId) conditions.push(eq(alerts.laundryId, query.laundryId));

    const rows = await db
      .select({
        id: alerts.id,
        laundryId: alerts.laundryId,
        businessName: laundries.businessName,
        ownerEmail: laundries.ownerEmail,
        severity: alerts.severity,
        category: alerts.category,
        title: alerts.title,
        message: alerts.message,
        status: alerts.status,
        createdAt: alerts.createdAt,
        metadata: alerts.metadata,
      })
      .from(alerts)
      .leftJoin(laundries, eq(alerts.laundryId, laundries.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(alerts.createdAt))
      .limit(200);

    res.json({ alerts: rows, truncated: rows.length === 200 });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors[0].message });
    console.error("Admin alerts error:", err);
    res.status(500).json({ error: "Failed to fetch platform alerts" });
  }
});
