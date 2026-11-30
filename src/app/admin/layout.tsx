import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { logout } from "@/lib/actions";

const NAV: { href: string; label: string; perm?: string; ownerOnly?: boolean }[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/commands", label: "Commands", perm: "commands" },
  { href: "/admin/leadership", label: "Chain of Command", perm: "leadership" },
  { href: "/admin/ranks", label: "Ranks", perm: "ranks" },
  { href: "/admin/announcements", label: "Announcements", perm: "announcements" },
  { href: "/admin/requests", label: "Requests", perm: "announcements" },
  { href: "/admin/hall-of-honor", label: "Hall of Honor", perm: "hall" },
  { href: "/admin/affiliates", label: "Affiliates", perm: "affiliates" },
  { href: "/admin/admins", label: "Administrators", perm: "admins" },
  { href: "/admin/owner", label: "Owner Panel", ownerOnly: true },
  { href: "/admin/config", label: "Configuration", perm: "config" },
  { href: "/admin/audit", label: "Audit Log", perm: "audit" },
  { href: "/admin/account", label: "My Account" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const count = await db.user.count();
  if (count === 0) redirect("/setup");
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const pendingRequests = await db.announcementRequest.count().catch(() => 0);
  const pendingHall = await db.hallOfHonorRequest.count().catch(() => 0);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 grid lg:grid-cols-[220px_1fr] gap-8">
      <aside>
        <div className="bg-ink text-paper p-4">
          <div className="font-display font-black uppercase tracking-wide">Admin</div>
          <div className="text-xs text-paper/60 mt-1">{user.name}</div>
          <div className="text-xs text-paper/60">{user.email}</div>
          <div className="mt-2 inline-block bg-paper text-ink text-[10px] font-display font-bold uppercase tracking-widest px-2 py-1">{user.role}</div>
        </div>
        <nav className="mt-4 border border-neutral-300 divide-y divide-neutral-200 bg-white">
          {NAV.filter((n) => (!n.perm || hasPermission(user, n.perm)) && (!n.ownerOnly || user.role === "OWNER")).map((n) => (
            <Link key={n.href} href={n.href} className="flex items-center gap-2 px-4 py-3 text-sm font-display font-bold uppercase tracking-widest hover:bg-bone">
              <span className="flex-1">{n.label}</span>
              {n.href === "/admin/requests" && pendingRequests > 0 && (
                <span className="bg-scarlet text-paper text-[10px] font-display font-bold px-1.5 py-0.5 rounded-full">{pendingRequests}</span>
              )}
              {n.href === "/admin/hall-of-honor" && pendingHall > 0 && (
                <span className="bg-scarlet text-paper text-[10px] font-display font-bold px-1.5 py-0.5 rounded-full">{pendingHall}</span>
              )}
            </Link>
          ))}
          <form action={logout}>
            <button className="block w-full text-left px-4 py-3 text-sm font-display font-bold uppercase tracking-widest hover:bg-bone" type="submit">Sign Out</button>
          </form>
        </nav>
        <Link href="/" className="block mt-4 text-xs font-display font-bold uppercase tracking-widest text-ash hover:text-ink">← View Public Site</Link>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
