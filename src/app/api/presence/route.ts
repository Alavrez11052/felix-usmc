import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// A visitor counts as "on the site" if their browser pinged within the
// last 60 seconds. Pings arrive every ~25 seconds from the footer widget.
const ACTIVE_WINDOW_MS = 60_000;
const PRUNE_AFTER_MS = 10 * 60_000;

export async function POST(request: Request) {
  let id = "";
  try {
    const body = await request.json();
    id = String(body?.id ?? "").slice(0, 64);
  } catch {
    // No usable body; fall through to counting only.
  }
  const now = new Date();
  try {
    if (id) {
      await db.visitorPing.upsert({
        where: { id },
        update: { lastSeen: now },
        create: { id, lastSeen: now },
      });
    }
    await db.visitorPing.deleteMany({ where: { lastSeen: { lt: new Date(now.getTime() - PRUNE_AFTER_MS) } } });
    const count = await db.visitorPing.count({
      where: { lastSeen: { gte: new Date(now.getTime() - ACTIVE_WINDOW_MS) } },
    });
    return NextResponse.json({ count });
  } catch {
    return NextResponse.json({ count: 0 });
  }
}
