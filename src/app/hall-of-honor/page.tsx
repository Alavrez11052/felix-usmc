import Link from "next/link";
import { getHallOfHonorEntries } from "@/lib/data";

export const metadata = { title: "Hall of Honor" };

export default async function HallOfHonor() {
  const entries = await getHallOfHonorEntries();
  return (
    <div className="mx-auto max-w-5xl px-4 py-14">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="h-display text-4xl border-l-8 border-scarlet pl-4 flex-1">Hall of Honor</h1>
        <Link href="/hall-of-honor/request" className="btn-black">Nominate Someone</Link>
      </div>
      <p className="mt-4 text-neutral-700 leading-relaxed max-w-3xl">
        The Hall of Honor recognizes Marines who went above and beyond for the community or a specific command. Inductees are nominated by
        fellow members and approved by the staff.
      </p>
      {entries.length === 0 ? (
        <p className="mt-6 text-neutral-600">No one has been inducted yet. Nominations are open.</p>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {entries.map((e) => (
            <article key={e.id} className="card p-6 border-t-4 border-t-gold">
              <div className="text-[11px] font-display font-bold uppercase tracking-widest text-ash">
                Inducted {e.createdAt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
              </div>
              <h2 className="mt-2 font-display font-bold uppercase tracking-wide text-xl">{e.name}</h2>
              {e.rank && <div className="mt-0.5 text-sm font-display font-bold uppercase tracking-widest text-scarlet">{e.rank}</div>}
              <p className="mt-3 text-neutral-700 leading-relaxed whitespace-pre-line">{e.citation}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
