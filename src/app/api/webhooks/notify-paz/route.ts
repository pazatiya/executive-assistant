/**
 * Private "door" for Paz's own scheduled helpers (e.g. the twice-weekly Xplace
 * job scan). A trusted caller POSTs a title + body and it lands on PAZ ONLY —
 * in-app notification, phone push and WhatsApp (owner_update template).
 *
 * The recipient is hard-coded to Paz's account: the request cannot choose
 * another user, and it never touches customers, Yair, or any DALOR workspace.
 * Guarded by CRON_SECRET (fails closed if unset).
 */
import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { bad, ok, readJson } from "@/lib/api";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { notify } from "@/lib/services/notifications";

export const dynamic = "force-dynamic";

const PAZ_EMAIL = "pazyairat@gmail.com";

function authorized(req: Request): boolean {
  const expected = env.cronSecret;
  if (!expected) return false; // fail closed
  const provided =
    req.headers.get("x-cron-secret") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!authorized(req)) return new Response("unauthorized", { status: 401 });

  const body = await readJson<{ title?: string; body?: string }>(req);
  const title = body.title?.trim();
  if (!title) return bad("חסרה כותרת");

  const paz = await db.query.users.findFirst({ where: eq(users.email, PAZ_EMAIL) });
  if (!paz) return bad("המשתמשת לא נמצאה", 404);

  await notify({
    userId: paz.id,
    workspaceId: null, // personal — not tied to the DALOR workspace
    kind: "proactive",
    title: title.slice(0, 120),
    body: (body.body ?? "").slice(0, 3000),
    href: "/",
    priority: "normal",
  });
  return ok({ ok: true });
}
