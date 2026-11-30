import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  approveHallOfHonorRequest,
  denyHallOfHonorRequest,
  createHallOfHonorEntry,
  updateHallOfHonorEntry,
  deleteHallOfHonorEntry,
} from "@/lib/actions";

export const metadata = { title: "Admin: Hall of Honor" };

export default async function AdminHallOfHonor() {
  const me = await getCurrentUser();
  if (!me || !hasPermission(me, "hall")) redirect("/admin");
  const requests = await db.hallOfHonorRequest.findMany({ orderBy: { createdAt: "asc" } });
  const entries = await db.hallOfHonorEntry.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div>
      <h1 className="h-display text-3xl">Hall of Honor</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Nominations sent in from the public site, oldest first. Nothing is public until you approve it.
        You can fix the name, rank, and citation before approving.
      </p>

      <h2 className="mt-8 font-display font-bold uppercase tracking-widest text-sm">Pending Nominations ({requests.length})</h2>
      {requests.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-600">No nominations waiting.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {requests.map((r) => (
            <section key={r.id} className="admin-card">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ash">
                <span>Nominated by <span className="font-semibold text-ink">{r.requesterName}</span></span>
                <span>{r.createdAt.toLocaleString()}</span>
              </div>
              <form action={approveHallOfHonorRequest} className="mt-3 space-y-3">
                <input type="hidden" name="id" value={r.id} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor={`nomineeName-${r.id}`}>Nominee name</label>
                    <input className="field" id={`nomineeName-${r.id}`} name="nomineeName" defaultValue={r.nomineeName} maxLength={80} />
                  </div>
                  <div>
                    <label className="label" htmlFor={`nomineeRank-${r.id}`}>Rank</label>
                    <input className="field" id={`nomineeRank-${r.id}`} name="nomineeRank" defaultValue={r.nomineeRank} maxLength={60} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor={`citation-${r.id}`}>Citation</label>
                  <textarea className="field" id={`citation-${r.id}`} name="citation" rows={4} defaultValue={r.citation} maxLength={1000} />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button className="btn-black !px-4 !py-2 text-xs" type="submit">Approve &amp; Induct</button>
                  <button className="btn-outline-b !px-4 !py-2 text-xs" type="submit" formAction={denyHallOfHonorRequest}>Deny</button>
                </div>
              </form>
            </section>
          ))}
        </div>
      )}

      <h2 className="mt-10 font-display font-bold uppercase tracking-widest text-sm">Inductees ({entries.length})</h2>
      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-600">No inductees yet.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {entries.map((e) => (
            <section key={e.id} className="admin-card">
              <div className="text-xs text-ash">Inducted {e.createdAt.toLocaleString()}</div>
              <form action={updateHallOfHonorEntry} className="mt-3 space-y-3">
                <input type="hidden" name="id" value={e.id} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor={`name-${e.id}`}>Name</label>
                    <input className="field" id={`name-${e.id}`} name="name" defaultValue={e.name} maxLength={80} />
                  </div>
                  <div>
                    <label className="label" htmlFor={`rank-${e.id}`}>Rank</label>
                    <input className="field" id={`rank-${e.id}`} name="rank" defaultValue={e.rank} maxLength={60} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor={`citation-${e.id}`}>Citation</label>
                  <textarea className="field" id={`citation-${e.id}`} name="citation" rows={4} defaultValue={e.citation} maxLength={1000} />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button className="btn-black !px-4 !py-2 text-xs" type="submit">Save Changes</button>
                  <button className="btn-outline-b !px-4 !py-2 text-xs" type="submit" formAction={deleteHallOfHonorEntry}>Remove</button>
                </div>
              </form>
            </section>
          ))}
        </div>
      )}

      <h2 className="mt-10 font-display font-bold uppercase tracking-widest text-sm">Add an Inductee Manually</h2>
      <section className="admin-card mt-4">
        <form action={createHallOfHonorEntry} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="new-name">Name</label>
              <input className="field" id="new-name" name="name" required maxLength={80} />
            </div>
            <div>
              <label className="label" htmlFor="new-rank">Rank</label>
              <input className="field" id="new-rank" name="rank" maxLength={60} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="new-citation">Citation</label>
            <textarea className="field" id="new-citation" name="citation" rows={4} maxLength={1000} />
          </div>
          <button className="btn-black !px-4 !py-2 text-xs" type="submit">Add Inductee</button>
        </form>
      </section>
    </div>
  );
}
