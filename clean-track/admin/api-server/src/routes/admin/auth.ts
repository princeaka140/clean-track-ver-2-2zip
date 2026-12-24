import { Router } from "express";
import { db } from "@workspace/db";
import { platformAdmins } from "@workspace/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { OAuth2Client } from "google-auth-library";
import { signAdminToken, requireAdmin, AdminRequest } from "../../middleware/admin-auth.js";
import { logAdminAction } from "../../lib/admin-audit.js";
import { ADMIN_ACTIONS } from "@workspace/db/schema";

export const adminAuthRouter = Router();

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
});

const loginSchema = z.object({
  credential: z.string().min(1),
});

adminAuthRouter.post("/google", adminLoginLimiter, async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    if (!googleClientId) {
      return res.status(503).json({ error: "Google Admin sign-in is not configured" });
    }

    let email: string | undefined;
    let googleSub: string | undefined;
    let emailVerified = false;
    try {
      const ticket = await new OAuth2Client(googleClientId).verifyIdToken({
        idToken: data.credential,
        audience: googleClientId,
      });
      const payload = ticket.getPayload();
      email = payload?.email?.toLowerCase();
      googleSub = payload?.sub;
      emailVerified = payload?.email_verified === true;
    } catch {
      return res.status(401).json({ error: "Invalid Google identity token" });
    }

    if (!email || !googleSub || !emailVerified) {
      return res.status(401).json({ error: "Google did not provide a verified email address" });
    }

    let [admin] = await db.select().from(platformAdmins)
      .where(and(eq(platformAdmins.email, email), eq(platformAdmins.isActive, true)));

    if (!admin) {
      return res.status(403).json({ error: "This Google account is not authorized for CleanTrack Admin" });
    }

    if (admin.googleSub && admin.googleSub !== googleSub) {
      return res.status(403).json({ error: "This Google account is not authorized for CleanTrack Admin" });
    }

    if (!admin.googleSub) {
      const [claimedAdmin] = await db.update(platformAdmins)
        .set({ googleSub })
        .where(and(
          eq(platformAdmins.id, admin.id),
          eq(platformAdmins.isActive, true),
          isNull(platformAdmins.googleSub)
        ))
        .returning();

      if (claimedAdmin) {
        admin = claimedAdmin;
      } else {
        [admin] = await db.select().from(platformAdmins)
          .where(and(eq(platformAdmins.id, admin.id), eq(platformAdmins.isActive, true)));
        if (!admin || admin.googleSub !== googleSub) {
          return res.status(403).json({ error: "This Google account is not authorized for CleanTrack Admin" });
        }
      }
    }

    const role = (admin.role ?? "super_admin") as "super_admin" | "support_admin" | "finance_admin";

    const token = signAdminToken({
      type: "admin",
      adminId: admin.id,
      email: admin.email,
      name: admin.name,
      role,
    });

    // Audit: log this login
    void logAdminAction({
      admin: { type: "admin", adminId: admin.id, email: admin.email, name: admin.name, role },
      action: ADMIN_ACTIONS.LOGIN,
      metadata: { userAgent: req.headers["user-agent"] ?? null },
      req,
    }).catch((err) => console.error("[admin-auth] Login audit failed:", err));

    res.json({
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role,
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors[0].message });
    console.error("[admin-auth] Google login failed:", err);
    res.status(500).json({ error: "Login failed" });
  }
});

adminAuthRouter.get("/me", requireAdmin, (req: AdminRequest, res) => {
  res.json({ admin: req.admin });
});
