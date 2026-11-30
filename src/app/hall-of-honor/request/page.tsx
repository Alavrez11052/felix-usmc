import Link from "next/link";
import { submitHallOfHonorRequest } from "@/lib/actions";

export const metadata = { title: "Nominate for the Hall of Honor" };

export default function RequestHallOfHonor({ searchParams }: { searchParams: { sent?: string; error?: string } }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14">
      <h1 className="h-display text-4xl border-l-8 border-scarlet pl-4">Nominate for the Hall of Honor</h1>
      <p className="mt-4 text-neutral-700 leading-relaxed">
        Know a Marine who went above and beyond? Nominate them here. An admin reviews every nomination, and
        approved Marines get inducted into the Hall of Honor.
      </p>
      {searchParams.sent ? (
        <div className="card mt-8 p-6">
          <h2 className="font-display font-bold uppercase tracking-wide">Nomination Sent</h2>
          <p className="mt-2 text-neutral-700">
            Your nomination is in. An admin will review it, and if it is approved, the Marine will appear on the
            Hall of Honor page.
          </p>
          <Link href="/hall-of-honor" className="btn-black mt-5">Back to Hall of Honor</Link>
        </div>
      ) : (
        <>
          {searchParams.error && (
            <p className="mt-6 border border-ink bg-bone px-4 py-3 text-sm font-semibold">Fill in the nominee, the citation, and your name before sending.</p>
          )}
          <form action={submitHallOfHonorRequest} className="card mt-8 p-6 space-y-4">
            <div>
              <label className="label" htmlFor="nomineeName">Nominee name</label>
              <input className="field" id="nomineeName" name="nomineeName" required maxLength={80} placeholder="Their Roblox or Discord name" />
            </div>
            <div>
              <label className="label" htmlFor="nomineeRank">Nominee rank (optional)</label>
              <input className="field" id="nomineeRank" name="nomineeRank" maxLength={60} placeholder="e.g. Sergeant" />
            </div>
            <div>
              <label className="label" htmlFor="citation">Why they deserve it</label>
              <textarea className="field" id="citation" name="citation" rows={6} required maxLength={1000} placeholder="What they did for the community or command" />
            </div>
            <div>
              <label className="label" htmlFor="requesterName">Your name or username</label>
              <input className="field" id="requesterName" name="requesterName" required maxLength={80} placeholder="Your Roblox or Discord name" />
            </div>
            {/* Honeypot: hidden from people; bots that fill it in are dropped quietly. */}
            <div className="hidden" aria-hidden="true">
              <label>Leave this empty<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <button className="btn-black" type="submit">Send Nomination</button>
          </form>
        </>
      )}
    </div>
  );
}
