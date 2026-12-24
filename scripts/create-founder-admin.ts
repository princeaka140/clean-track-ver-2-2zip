/**
 * Founder Admin Setup Script
 *
 * Allow-lists the founder's verified Google account and deactivates any generic seed account.
 * Run once after initial deployment.
 *
 * Usage:
 *   FOUNDER_EMAIL="you@yourdomain.com" FOUNDER_NAME="Your Name" \
 *     npx tsx scripts/create-founder-admin.ts
 */

import { db } from "../lib/db/src/index.js";
import { platformAdmins } from "../lib/db/src/schema/index.js";
import { eq } from "drizzle-orm";
import { z } from "zod";

const GENERIC_SEED_EMAIL = "admin@cleantrack.internal";

const FOUNDER_EMAIL    = process.env.FOUNDER_EMAIL    ?? "";
const FOUNDER_NAME     = process.env.FOUNDER_NAME     ?? "";

async function main() {
  if (!FOUNDER_EMAIL || !FOUNDER_NAME) {
    console.error(`
╔══════════════════════════════════════════════════════════╗
║  ERROR: Missing required environment variables           ║
╚══════════════════════════════════════════════════════════╝

Set these before running:

  FOUNDER_EMAIL="you@yourdomain.com"
  FOUNDER_NAME="Your Full Name"

Then run:
  FOUNDER_EMAIL="..." FOUNDER_NAME="..." npx tsx scripts/create-founder-admin.ts
`);
    process.exit(1);
  }

  const email = FOUNDER_EMAIL.trim().toLowerCase();
  const name = FOUNDER_NAME.trim();
  if (!z.string().email().safeParse(email).success || !name) {
    console.error("FOUNDER_EMAIL must be a valid email and FOUNDER_NAME must not be empty.");
    process.exit(1);
  }
  if (email === GENERIC_SEED_EMAIL) {
    console.error("The generic seed admin cannot be provisioned as the founder account.");
    process.exit(1);
  }

  const founder = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(platformAdmins)
      .where(eq(platformAdmins.email, email));
    if (existing && !existing.isActive) {
      throw new Error(`Admin account ${email} is inactive; re-enable it explicitly before provisioning.`);
    }
    const [admin] = existing
      ? [existing]
      : await tx.insert(platformAdmins).values({
          name,
          email,
          role: "super_admin",
          isActive: true,
        }).returning();

    await tx.update(platformAdmins)
      .set({ isActive: false, passwordHash: null, updatedAt: new Date() })
      .where(eq(platformAdmins.email, GENERIC_SEED_EMAIL));

    return admin;
  });

  console.log(`✅ Admin allowlist entry ready:`);
  console.log(`   Name  : ${founder.name}`);
  console.log(`   Email : ${founder.email}`);
  console.log(`   Role  : ${founder.role}`);
  console.log(`   ID    : ${founder.id}`);

  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Admin Portal URL : ADMIN_APP_URL/admin/login
  Login Email      : ${founder.email}
  Login method     : Google account matching this email
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);

  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to create founder admin:", err);
  process.exit(1);
});
