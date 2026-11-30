import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export const metadata = { title: "Admin: Audit Log" };

export default async function AdminAudit() {
  const me = await getCurrentUser();
  if (!me || !hasPermission(me, "audit")) redirect("/admin");
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <div className="min-w-0">
      <h1 className="h-display text-3xl">Audit Log</h1>
      <p className="mt-2 text-sm text-neutral-600">Every administrative action, newest first (last 200). Edits show the old value and the new value for each changed field, one change per line. Failed sign in attempts are recorded too.</p>
      <div className="mt-6 space-y-3">
        {logs.map((l) => (
          <article key={l.id} className="border border-neutral-300 bg-white p-4 overflow-hidden">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="bg-scarlet text-paper font-display font-bold text-[11px] uppercase tracking-widest px-2 py-1 [overflow-wrap:anywhere]">{l.action}</span>
              <span className="text-sm font-semibold [overflow-wrap:anywhere]">{l.userEmail || "system"}</span>
              <span className="ml-auto text-right text-xs text-ash">
                {l.createdAt.toLocaleString()}
                {l.ip && <span className="block">IP {l.ip}</span>}
              </span>
            </div>
            <div className="mt-3 bg-bone border border-black/5 p-3 text-[13px] leading-relaxed text-neutral-700 [overflow-wrap:anywhere]">
              {l.details.split(/ · |; /).map((seg, i) => (
                <div key={i} className={i > 0 ? "mt-1" : undefined}>{seg}</div>
              ))}
            </div>
          </article>
        ))}
        {logs.length === 0 && <p className="border border-neutral-300 bg-white px-4 py-6 text-sm text-neutral-600">No activity recorded yet.</p>}
      </div>
    </div>
  );
}
