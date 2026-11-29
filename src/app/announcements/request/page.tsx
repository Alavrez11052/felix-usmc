import Link from "next/link";
import { submitAnnouncementRequest } from "@/lib/actions";

export const metadata = { title: "Request an Announcement" };

export default function RequestAnnouncement({ searchParams }: { searchParams: { sent?: string; error?: string } }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14">
      <h1 className="h-display text-4xl border-l-8 border-scarlet pl-4">Request an Announcement</h1>
      <p className="mt-4 text-neutral-700 leading-relaxed">
        Want something announced on the site? Send it in here. An admin reviews every request, and approved
        requests get published on the Announcements page.
      </p>
      {searchParams.sent ? (
        <div className="card mt-8 p-6">
          <h2 className="font-display font-bold uppercase tracking-wide">Request Sent</h2>
          <p className="mt-2 text-neutral-700">
            Your announcement request is in. An admin will review it, and if it is approved it will show up on
            the Announcements page.
          </p>
          <Link href="/announcements" className="btn-black mt-5">Back to Announcements</Link>
        </div>
      ) : (
        <>
          {searchParams.error && (
            <p className="mt-6 border border-ink bg-bone px-4 py-3 text-sm font-semibold">Fill in every field before sending.</p>
          )}
          <form action={submitAnnouncementRequest} className="card mt-8 p-6 space-y-4">
            <div>
              <label className="label" htmlFor="requesterName">Your name or username</label>
              <input className="field" id="requesterName" name="requesterName" required maxLength={80} placeholder="Your Roblox or Discord name" />
            </div>
            <div>
              <label className="label" htmlFor="title">Announcement title</label>
              <input className="field" id="title" name="title" required maxLength={120} />
            </div>
            <div>
              <label className="label" htmlFor="body">Announcement text</label>
              <textarea className="field" id="body" name="body" rows={6} required maxLength={2000} />
            </div>
            {/* Honeypot: hidden from people; bots that fill it in are dropped quietly. */}
            <div className="hidden" aria-hidden="true">
              <label>Leave this empty<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <button className="btn-black" type="submit">Send Request</button>
          </form>
        </>
      )}
    </div>
  );
}
