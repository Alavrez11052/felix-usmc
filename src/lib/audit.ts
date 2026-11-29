import { headers } from "next/headers";
import { db } from "./db";

/** Writes one audit log entry. Every entry records who did it (account id and
 *  email), what happened (action), the specifics (details, including old and
 *  new values for edits), the IP address the request came from, and the time.
 *  Never throws: logging must never break the action itself. Passwords and
 *  password hashes are never written to the log. */
export async function audit(user: { id: string; email: string } | null, action: string, details = "") {
  let ip = "";
  try {
    const h = headers();
    ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
  } catch {
    // No request scope (should not happen from a server action); log without an IP.
  }
  try {
    await db.auditLog.create({ data: { userId: user?.id ?? null, userEmail: user?.email ?? "", action, details, ip } });
  } catch {
    // Audit logging must never break the action itself.
  }
}
