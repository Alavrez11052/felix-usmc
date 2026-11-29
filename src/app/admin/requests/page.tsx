import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { approveAnnouncementRequest, denyAnnouncementRequest } from "@/lib/actions";

export const metadata = { title: "Admin: Announcement Requests" };

export default async function AdminRequests() {
  const me = await getCurrentUser();
  if (!me || !hasPermission(me, "announcements")) redirect("/admin");
  const requests = await db.announcementRequest.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <div>
      <h1 className="h-display text-3xl">Announcement Requests</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Requests sent in from the public site, oldest first. Nothing here is public until you approve it.
        You can fix the wording before approving.
      </p>
      {requests.length === 0 ? (
        <p className="mt-6 text-sm text-neutral-600">No requests waiting.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {requests.map((r) => (
            <section key={r.id} className="admin-card">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ash">
                <span>Requested by <span className="font-semibold text-ink">{r.requesterName}</span></span>
                <span>{r.createdAt.toLocaleString()}</span>
              </div>
              <form action={approveAnnouncementRequest} className="mt-3 space-y-3">
                <input type="hidden" name="id" value={r.id} />
                <div>
                  <label className="label" htmlFor={`title-${r.id}`}>Title</label>
                  <input className="field" id={`title-${r.id}`} name="title" defaultValue={r.title} maxLength={120} />
                </div>
                <div>
                  <label className="label" htmlFor={`body-${r.id}`}>Text</label>
                  <textarea className="field" id={`body-${r.id}`} name="body" rows={4} defaultValue={r.body} maxLength={2000} />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button className="btn-black !px-4 !py-2 text-xs" type="submit">Approve &amp; Publish</button>
                  <button className="btn-outline-b !px-4 !py-2 text-xs" type="submit" formAction={denyAnnouncementRequest}>Deny</button>
                </div>
              </form>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
