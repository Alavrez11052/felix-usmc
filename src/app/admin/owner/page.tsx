import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getConfig } from "@/lib/data";
import { setAdminSuspended, updateMaintenance } from "@/lib/actions";

export const metadata = { title: "Admin: Owner Panel" };

function fmt(d: Date | null | undefined) {
  return d ? d.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Never";
}

export default async function OwnerPanel() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  if (me.role !== "OWNER") redirect("/admin");

  const [users, cfg] = await Promise.all([db.user.findMany({ orderBy: { createdAt: "asc" } }), getConfig()]);

  const activity = await Promise.all(
    users.map(async (u) => {
      const [total, recent, lastLoginEntry] = await Promise.all([
        db.auditLog.count({ where: { userId: u.id } }),
        db.auditLog.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 6 }),
        db.auditLog.findFirst({ where: { userId: u.id, action: "LOGIN" }, orderBy: { createdAt: "desc" } }),
      ]);
      return { user: u, total, recent, lastLogin: u.lastLoginAt ?? lastLoginEntry?.createdAt ?? null };
    })
  );

  return (
    <div>
      <h1 className="h-display text-3xl">Owner Panel</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Only the site owner can see this page. Admin activity, account suspension, and maintenance mode.
      </p>

      <section className="admin-card mt-6">
        <h2 className="font-display font-bold uppercase tracking-wide">Admin Activity</h2>
        <div className="mt-4 space-y-4">
          {activity.map(({ user: u, total, recent, lastLogin }) => (
            <div key={u.id} className="border border-neutral-200 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <span className="font-display font-bold">{u.name}</span>{" "}
                  <span className="text-ash text-sm">{u.email}</span>
                  {u.id === me.id && <span className="text-ash text-sm"> (you)</span>}
                </div>
                <span className="bg-ink text-paper text-[10px] font-display font-bold uppercase tracking-widest px-2 py-1">{u.role}</span>
                <span className={`text-[10px] font-display font-bold uppercase tracking-widest px-2 py-1 ${u.suspended ? "bg-scarlet text-paper" : "bg-bone text-ink border border-neutral-300"}`}>
                  {u.suspended ? "Suspended" : "Active"}
                </span>
                {u.role !== "OWNER" && (
                  <form action={setAdminSuspended}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="suspend" value={u.suspended ? "0" : "1"} />
                    <button className="btn-outline-b !px-3 !py-1.5 text-xs" type="submit">
                      {u.suspended ? "Unsuspend" : "Suspend"}
                    </button>
                  </form>
                )}
              </div>
              <div className="mt-2 text-xs text-ash">
                Last sign in: {fmt(lastLogin)} · {total} recorded {total === 1 ? "action" : "actions"} · Account created {fmt(u.createdAt)}
              </div>
              {recent.length > 0 ? (
                <div className="mt-3 border border-neutral-200 divide-y divide-neutral-100">
                  {recent.map((l) => (
                    <div key={l.id} className="px-3 py-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs bg-white">
                      <span className="font-display font-bold uppercase tracking-widest w-44 shrink-0">{l.action}</span>
                      <span className="flex-1 min-w-[140px]">{l.details}</span>
                      <span className="text-ash">{fmt(l.createdAt)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-ash">No recorded activity yet.</p>
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-ash">
          Suspending an admin signs them out everywhere and blocks sign in until you unsuspend them. Their account and permissions are kept.
        </p>
      </section>

      <section className="admin-card mt-6">
        <h2 className="font-display font-bold uppercase tracking-wide">Maintenance Mode</h2>
        <p className="mt-2 text-sm text-neutral-600">
          While maintenance mode is on, visitors see a maintenance page instead of the site. Anyone signed in
          still sees the site normally, and the sign in page keeps working, so you can always get back in.
        </p>
        <p className="mt-3 text-sm">
          Status:{" "}
          <span className={`font-display font-bold uppercase tracking-widest text-xs px-2 py-1 ${cfg.maintenanceMode ? "bg-scarlet text-paper" : "bg-bone border border-neutral-300"}`}>
            {cfg.maintenanceMode ? "On" : "Off"}
          </span>
        </p>
        <form action={updateMaintenance} className="mt-4 space-y-4">
          <label className="flex items-center gap-2 text-sm border border-neutral-200 px-3 py-2 max-w-md">
            <input type="checkbox" name="maintenanceMode" defaultChecked={cfg.maintenanceMode} />
            Turn maintenance mode on
          </label>
          <div>
            <label className="label" htmlFor="maintenanceMessage">Message shown to visitors (optional)</label>
            <textarea
              className="field"
              id="maintenanceMessage"
              name="maintenanceMessage"
              rows={3}
              defaultValue={cfg.maintenanceMessage ?? ""}
              placeholder="The site is down for maintenance. Check back soon."
            />
          </div>
          <button className="btn-black" type="submit">Save Maintenance Settings</button>
        </form>
      </section>
    </div>
  );
}
