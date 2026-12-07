/**
 * Reminders door for DALOR PLANNER (the planning app).
 *
 * The planner keeps a future schedule in its own database; every 15 minutes
 * (inside the allowed hours — never Shabbat/night) it POSTs the reminders that
 * are due here. Each one is delivered to BOTH owners — in-app row, phone push
 * and WhatsApp (owner_update template) — worded for each of them.
 *
 *   • Guarded by PLANNER_SHARED_SECRET (separate from CRON_SECRET; fails closed).
 *   • Only known kinds are accepted, every text is length-capped, and the
 *     recipients are fixed to the owners in OWNER_WHATSAPP — a caller cannot
 *     choose anyone else, and it never touches customers.
 *   • Idempotent: a reminder id is delivered once per owner (activity log), so
 *     a retry after a slow response does not send twice.
 *   • Returns 5xx if any delivery failed, so the planner retries (done ones
 *     are skipped by the idempotency check).
 */
import { timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { activityLogs, users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { listOwners } from "@/lib/integrations/owners";
import { logActivity } from "@/lib/services/activity";
import { notify } from "@/lib/services/notifications";

export const dynamic = "force-dynamic";

const PLANNER_URL = "https://dalor-planner.pazatiya.workers.dev";

// How each owner is addressed (Hebrew gender). Unknown owner → masculine, by first name.
const ADDRESS: Record<string, { name: string; form: "m" | "f" }> = {
  "yair@dalor.co.il": { name: "יאיר", form: "m" },
  "pazyairat@gmail.com": { name: "פז", form: "f" },
};

function authorized(req: Request): boolean {
  const expected = env.plannerSecret;
  if (!expected) return false; // fail closed
  const provided = req.headers.get("x-cron-secret") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const when = (left: number) => (left <= 0 ? "זה קורה עכשיו" : left === 1 ? "זה מחר" : `נותרו ${left} ימים`);

interface Item {
  id: string;
  kind: "readiness" | "event" | "custom";
  payload: { to?: unknown; hot?: unknown; idea?: unknown; title?: unknown; left?: unknown; eventKey?: unknown };
}

function render(item: Item, who: { name: string; form: "m" | "f" }): { title: string; body: string } | null {
  const p = item.payload ?? {};
  const left = Number.isFinite(Number(p.left)) ? Math.max(0, Math.min(400, Number(p.left))) : 0;
  if (item.kind === "readiness") {
    const to = str(p.to, 60);
    const hot = str(p.hot, 200);
    if (!to || !hot) return null;
    const idea = str(p.idea, 200);
    return {
      title: `${who.name}, ${who.form === "f" ? "את מוכנה" : "אתה מוכן"} ל${to}?`,
      body: `${when(left)}. מה שחזק בתקופה: ${hot}.${idea ? ` כדאי ${idea}.` : ""}\n\nלפתיחת המתכנן: ${PLANNER_URL}`,
    };
  }
  const title = str(p.title, 100);
  if (!title) return null;
  return {
    title: left <= 0 ? `${who.name}, היום: ${title}` : `${who.name}, ${title} — ${left === 1 ? "מחר" : `בעוד ${left} ימים`}`,
    body: `${when(left)} — ${title}.\n\nלפתיחת המתכנן: ${PLANNER_URL}`,
  };
}

export async function POST(req: Request) {
  if (!authorized(req)) return new Response("unauthorized", { status: 401 });

  let items: Item[] = [];
  try {
    const json = (await req.json()) as { items?: unknown };
    if (Array.isArray(json.items)) items = json.items as Item[];
  } catch {
    return new Response("bad json", { status: 400 });
  }
  items = items.slice(0, 40);

  const owners = listOwners();
  let failed = 0;
  let sent = 0;

  for (const item of items) {
    const id = str(item?.id, 120);
    if (!id || !["readiness", "event", "custom"].includes(item.kind)) continue;
    for (const o of owners) {
      const user = await db.query.users.findFirst({ where: eq(users.email, o.email) });
      if (!user) continue;
      const target = `planner:${id}`;
      const already = await db.query.activityLogs.findFirst({
        where: and(eq(activityLogs.userId, user.id), eq(activityLogs.action, "planner_reminder"), eq(activityLogs.target, target)),
      });
      if (already) continue;
      const who = ADDRESS[o.email] ?? { name: (user.fullName ?? "").trim().split(/\s+/)[0] || "שלום", form: "m" as const };
      const msg = render({ ...item, id }, who);
      if (!msg) continue;
      try {
        await notify({ userId: user.id, workspaceId: null, kind: "reminder", title: msg.title.slice(0, 120), body: msg.body, href: "/", priority: "normal" });
        await logActivity({ userId: user.id, agent: "planner", action: "planner_reminder", tool: "planner", target, result: "success" });
        sent++;
      } catch (e) {
        failed++;
        console.error("[planner-reminders] delivery failed", id, o.email, e);
      }
    }
  }
  return Response.json({ ok: failed === 0, sent, failed }, { status: failed ? 502 : 200 });
}
