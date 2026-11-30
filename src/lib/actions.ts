"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { audit } from "./audit";
import { createSession, destroySession, getCurrentUser, hashPassword, requireOwner, requirePermission, requireUser, verifyPassword } from "./auth";
import { permissionsFromForm } from "./permissions";

const OWNER_EMAIL = "braydenkennedy061@gmail.com";

function str(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}

/** Audit detail formatting: quotes a value, marks blanks, truncates long text. */
function fmtVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "(empty)";
  const s = String(v);
  return s.length > 80 ? `"${s.slice(0, 77)}..."` : `"${s}"`;
}

/** Builds "Label: "old" → "new"" segments for every field that actually
 *  changed, so update entries in the audit log show exactly what was edited. */
function diffFields(before: Record<string, unknown>, after: Record<string, unknown>, fields: [string, string][]): string {
  const parts: string[] = [];
  for (const [key, label] of fields) {
    const b = before[key] == null ? "" : String(before[key]);
    const a = after[key] == null ? "" : String(after[key]);
    if (b !== a) parts.push(`${label}: ${fmtVal(b)} → ${fmtVal(a)}`);
  }
  return parts.join("; ");
}
function revalidateSite() {
  revalidatePath("/", "layout");
}

/* ---------------- Auth ---------------- */

export async function setupOwner(fd: FormData) {
  const count = await db.user.count();
  if (count > 0) throw new Error("Setup already complete");
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name");
  const password = str(fd, "password");
  if (email !== OWNER_EMAIL) throw new Error("The owner account must use the site owner's email address");
  if (!email || !name || password.length < 8) throw new Error("Name, email, and an 8+ character password are required");
  const user = await db.user.create({ data: { email, name, passwordHash: await hashPassword(password), role: "OWNER" } });
  await audit({ id: user.id, email }, "OWNER_SETUP", email);
  await createSession({ id: user.id, email, name, role: "OWNER", permissions: [] });
  redirect("/admin");
}

export async function login(fd: FormData) {
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await audit(user ? { id: user.id, email } : null, "LOGIN_FAILED", user ? "Wrong password" : "No account with that email");
    redirect("/login?error=1");
  }
  if (user.suspended) {
    await audit({ id: user.id, email }, "LOGIN_BLOCKED", "Sign in blocked: account is suspended");
    redirect("/login?suspended=1");
  }
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit({ id: user.id, email }, "LOGIN", "Signed in");
  await createSession({ id: user.id, email: user.email, name: user.name, role: user.role, permissions: user.permissions });
  redirect("/admin");
}

export async function logout() {
  const user = await getCurrentUser().catch(() => null);
  if (user) await audit(user, "LOGOUT", "Signed out");
  destroySession();
  redirect("/");
}

export async function acceptInvite(fd: FormData) {
  const token = str(fd, "token");
  const name = str(fd, "name");
  const password = str(fd, "password");
  if (!name || password.length < 8) throw new Error("Name and an 8+ character password are required");
  const invite = await db.adminInvite.findUnique({ where: { token } });
  if (!invite || invite.claimedAt) throw new Error("This invite is invalid or has already been used");
  const user = await db.user.create({ data: { email: invite.email, name, passwordHash: await hashPassword(password), role: "ADMIN" } });
  await db.adminInvite.update({ where: { id: invite.id }, data: { claimedAt: new Date() } });
  await audit({ id: user.id, email: user.email }, "ADMIN_INVITE_CLAIMED", `${invite.email} (${name})`);
  await createSession({ id: user.id, email: user.email, name, role: "ADMIN", permissions: [] });
  redirect("/admin");
}

/* ---------------- Admins (owner only) ---------------- */

export type CreateAdminState = { email?: string; password?: string; error?: string } | null;

const PW_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
function generatePassword(length = 14) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => PW_ALPHABET[b % PW_ALPHABET.length]).join("");
}

/** Owner adds an administrator by email. The account is created immediately with a
 *  generated temporary password, returned once so the owner can hand it over.
 *  The new admin signs in with it and can change it under My Account. */
export async function createAdminAccount(_prev: CreateAdminState, fd: FormData): Promise<CreateAdminState> {
  const owner = await requirePermission("admins");
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name") || email.split("@")[0];
  if (!email.includes("@")) return { error: "A valid email is required" };
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: "That email already has an account" };
  const password = generatePassword();
  const permissions = permissionsFromForm(fd);
  await db.user.create({ data: { email, name, passwordHash: await hashPassword(password), role: "ADMIN", permissions } });
  await audit(owner, "ADMIN_CREATED", `${email} [${permissions.join(", ") || "no permissions"}]`);
  revalidateSite();
  return { email, password };
}

export async function changePassword(fd: FormData) {
  const session = await requireUser();
  const current = str(fd, "currentPassword");
  const next = str(fd, "newPassword");
  if (next.length < 8) throw new Error("New password must be at least 8 characters");
  const user = await db.user.findUnique({ where: { id: session.id } });
  if (!user || !(await verifyPassword(current, user.passwordHash))) {
    redirect("/admin/account?error=1");
  }
  await db.user.update({ where: { id: session.id }, data: { passwordHash: await hashPassword(next) } });
  await audit(session, "PASSWORD_CHANGED", "Changed own password");
  redirect("/admin/account?done=1");
}

export async function removeAdmin(fd: FormData) {
  const owner = await requirePermission("admins");
  const id = str(fd, "id");
  const target = await db.user.findUnique({ where: { id } });
  if (!target || target.role === "OWNER") throw new Error("Cannot remove that account");
  if (target.id === owner.id) throw new Error("You cannot remove your own account");
  await db.user.delete({ where: { id } });
  await audit(owner, "ADMIN_REMOVED", `${target.email} (${target.name}, role ${target.role}, permissions: ${target.permissions.join(", ") || "none"})`);
  revalidateSite();
}

export async function setAdminPermissions(fd: FormData) {
  const actor = await requirePermission("admins");
  const id = str(fd, "id");
  const target = await db.user.findUnique({ where: { id } });
  if (!target || target.role === "OWNER") throw new Error("Cannot change that account");
  const permissions = permissionsFromForm(fd);
  await db.user.update({ where: { id }, data: { permissions } });
  await audit(actor, "ADMIN_PERMISSIONS_UPDATED", `${target.email}: [${target.permissions.join(", ") || "none"}] → [${permissions.join(", ") || "none"}]`);
  revalidateSite();
}

/* ---------------- Owner Panel ---------------- */

/** Owner only: suspend or unsuspend an administrator. A suspended admin is
 *  signed out everywhere (sessions stop resolving) and cannot sign back in
 *  until the owner lifts it. The owner account can never be suspended. */
export async function setAdminSuspended(fd: FormData) {
  const owner = await requireOwner();
  const id = str(fd, "id");
  const suspend = str(fd, "suspend") === "1";
  const target = await db.user.findUnique({ where: { id } });
  if (!target || target.role === "OWNER") throw new Error("Cannot suspend that account");
  if (target.id === owner.id) throw new Error("You cannot suspend your own account");
  await db.user.update({ where: { id }, data: { suspended: suspend } });
  await audit(owner, suspend ? "ADMIN_SUSPENDED" : "ADMIN_UNSUSPENDED", `${target.email} (${target.name})`);
  revalidateSite();
}

/** Owner only: maintenance mode. While on, visitors see a maintenance page;
 *  anyone signed in (and the sign-in page itself) still works normally. */
export async function updateMaintenance(fd: FormData) {
  const owner = await requireOwner();
  const on = fd.get("maintenanceMode") === "on";
  const message = str(fd, "maintenanceMessage");
  await db.siteConfig.upsert({
    where: { id: 1 },
    update: { maintenanceMode: on, maintenanceMessage: message || null },
    create: { id: 1, maintenanceMode: on, maintenanceMessage: message || null },
  });
  await audit(owner, on ? "MAINTENANCE_ON" : "MAINTENANCE_OFF", on ? (message ? `Enabled, visitor message: "${message}"` : "Enabled, no custom message") : "Disabled");
  revalidateSite();
}

export async function revokeInvite(fd: FormData) {
  const owner = await requirePermission("admins");
  const id = str(fd, "id");
  const invite = await db.adminInvite.findUnique({ where: { id } });
  if (invite) {
    await db.adminInvite.delete({ where: { id } });
    await audit(owner, "ADMIN_INVITE_REVOKED", invite.email);
  }
  revalidateSite();
}

/* ---------------- Config ---------------- */

export async function updateConfig(fd: FormData) {
  const user = await requirePermission("config");
  const banner = str(fd, "bannerText");
  const after = { discordUrl: str(fd, "discordUrl"), robloxGroupUrl: str(fd, "robloxGroupUrl"), xUrl: str(fd, "xUrl"), bannerText: banner || null };
  const before = await db.siteConfig.findUnique({ where: { id: 1 } });
  await db.siteConfig.upsert({
    where: { id: 1 },
    update: after,
    create: { id: 1, ...after },
  });
  const d = before
    ? diffFields(before, after, [["discordUrl", "Discord URL"], ["robloxGroupUrl", "Roblox group URL"], ["xUrl", "X URL"], ["bannerText", "Banner text"]])
    : "Initial configuration saved";
  await audit(user, "CONFIG_UPDATED", d || "Saved with no changes");
  revalidateSite();
}

/* ---------------- Commands ---------------- */

export async function createCommand(fd: FormData) {
  const user = await requirePermission("commands");
  const name = str(fd, "name");
  const slug = str(fd, "slug").toLowerCase().replace(/[^a-z0-9-]/g, "-") || name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const max = await db.command.aggregate({ _max: { sortOrder: true } });
  const cmd = await db.command.create({
    data: { name, slug, abbr: str(fd, "abbr"), tagline: str(fd, "tagline"), description: str(fd, "description"), discordUrl: str(fd, "discordUrl") || null, image: str(fd, "image"), sortOrder: (max._max.sortOrder ?? 0) + 1 },
  });
  await audit(user, "COMMAND_CREATED", `${name} (${str(fd, "abbr")}, /commands/${slug})`);
  revalidateSite();
  redirect(`/admin/commands/${cmd.id}`);
}

export async function updateCommand(fd: FormData) {
  const user = await requirePermission("commands");
  const id = str(fd, "id");
  const before = await db.command.findUnique({ where: { id } });
  const data = { name: str(fd, "name"), abbr: str(fd, "abbr"), tagline: str(fd, "tagline"), description: str(fd, "description"), discordUrl: str(fd, "discordUrl") || null, image: str(fd, "image"), sortOrder: parseInt(str(fd, "sortOrder") || "0", 10) };
  await db.command.update({ where: { id }, data });
  const d = before ? diffFields(before, data, [["name", "Name"], ["abbr", "Abbreviation"], ["tagline", "Tagline"], ["description", "Description"], ["discordUrl", "Discord URL"], ["image", "Image"], ["sortOrder", "Sort order"]]) : "";
  await audit(user, "COMMAND_UPDATED", before ? `${before.name}: ${d || "no field changes"}` : str(fd, "name"));
  revalidateSite();
}

export async function deleteCommand(fd: FormData) {
  const user = await requirePermission("commands");
  const id = str(fd, "id");
  const cmd = await db.command.findUnique({ where: { id } });
  await db.command.delete({ where: { id } });
  await audit(user, "COMMAND_DELETED", cmd ? `${cmd.name} (${cmd.abbr}, /commands/${cmd.slug})` : id);
  revalidateSite();
  redirect("/admin/commands");
}

export async function addUnit(fd: FormData) {
  const user = await requirePermission("commands");
  const commandId = str(fd, "commandId");
  const max = await db.unit.aggregate({ where: { commandId }, _max: { sortOrder: true } });
  await db.unit.create({ data: { commandId, name: str(fd, "name"), description: str(fd, "description"), discordNote: str(fd, "discordNote") || "WIP", sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  const parentCmd = await db.command.findUnique({ where: { id: commandId }, select: { name: true } });
  await audit(user, "UNIT_ADDED", `${str(fd, "name")} (division of ${parentCmd?.name ?? commandId})`);
  revalidateSite();
}

export async function updateUnit(fd: FormData) {
  const user = await requirePermission("commands");
  const id = str(fd, "id");
  const before = await db.unit.findUnique({ where: { id } });
  const data = { name: str(fd, "name"), description: str(fd, "description"), discordNote: str(fd, "discordNote"), sortOrder: parseInt(str(fd, "sortOrder") || "0", 10) };
  await db.unit.update({ where: { id }, data });
  const d = before ? diffFields(before, data, [["name", "Name"], ["description", "Description"], ["discordNote", "Discord note"], ["sortOrder", "Sort order"]]) : "";
  await audit(user, "UNIT_UPDATED", before ? `${before.name}: ${d || "no field changes"}` : str(fd, "name"));
  revalidateSite();
}

export async function deleteUnit(fd: FormData) {
  const user = await requirePermission("commands");
  const before = await db.unit.findUnique({ where: { id: str(fd, "id") } });
  await db.unit.delete({ where: { id: str(fd, "id") } });
  await audit(user, "UNIT_DELETED", before?.name ?? str(fd, "name"));
  revalidateSite();
}

export async function addStaff(fd: FormData) {
  const user = await requirePermission("commands");
  const commandId = str(fd, "commandId");
  const max = await db.commandStaff.aggregate({ where: { commandId }, _max: { sortOrder: true } });
  await db.commandStaff.create({ data: { commandId, roleTitle: str(fd, "roleTitle"), rankLabel: str(fd, "rankLabel"), name: str(fd, "name"), sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  const parentCmd2 = await db.command.findUnique({ where: { id: commandId }, select: { name: true } });
  await audit(user, "STAFF_ADDED", `${str(fd, "roleTitle")}: ${str(fd, "name")} (${parentCmd2?.name ?? commandId})`);
  revalidateSite();
}

export async function updateStaff(fd: FormData) {
  const user = await requirePermission("commands");
  const id = str(fd, "id");
  const before = await db.commandStaff.findUnique({ where: { id } });
  const data = { roleTitle: str(fd, "roleTitle"), rankLabel: str(fd, "rankLabel"), name: str(fd, "name"), sortOrder: parseInt(str(fd, "sortOrder") || "0", 10) };
  await db.commandStaff.update({ where: { id }, data });
  const d = before ? diffFields(before, data, [["roleTitle", "Role"], ["rankLabel", "Rank"], ["name", "Name"], ["sortOrder", "Sort order"]]) : "";
  await audit(user, "STAFF_UPDATED", before ? `${before.roleTitle}: ${before.name}: ${d || "no field changes"}` : `${str(fd, "roleTitle")}: ${str(fd, "name")}`);
  revalidateSite();
}

export async function deleteStaff(fd: FormData) {
  const user = await requirePermission("commands");
  const before = await db.commandStaff.findUnique({ where: { id: str(fd, "id") } });
  await db.commandStaff.delete({ where: { id: str(fd, "id") } });
  await audit(user, "STAFF_DELETED", before ? `${before.roleTitle}: ${before.name}` : str(fd, "roleTitle"));
  revalidateSite();
}

/* ---------------- Leadership ---------------- */

export async function addLeadership(fd: FormData) {
  const user = await requirePermission("leadership");
  const max = await db.leadership.aggregate({ _max: { sortOrder: true } });
  await db.leadership.create({ data: { abbr: str(fd, "abbr"), title: str(fd, "title"), rankTitle: str(fd, "rankTitle"), name: str(fd, "name"), sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  await audit(user, "LEADERSHIP_ADDED", `${str(fd, "abbr")} (${str(fd, "title")}, ${str(fd, "rankTitle")}): ${str(fd, "name")}`);
  revalidateSite();
}

export async function updateLeadership(fd: FormData) {
  const user = await requirePermission("leadership");
  const id = str(fd, "id");
  const before = await db.leadership.findUnique({ where: { id } });
  const data = { abbr: str(fd, "abbr"), title: str(fd, "title"), rankTitle: str(fd, "rankTitle"), name: str(fd, "name"), sortOrder: parseInt(str(fd, "sortOrder") || "0", 10) };
  await db.leadership.update({ where: { id }, data });
  const d = before ? diffFields(before, data, [["abbr", "Abbreviation"], ["title", "Position"], ["rankTitle", "Rank"], ["name", "Name"], ["sortOrder", "Sort order"]]) : "";
  await audit(user, "LEADERSHIP_UPDATED", before ? `${before.abbr} (${before.title}): ${d || "no field changes"}` : `${str(fd, "abbr")}: ${str(fd, "name")}`);
  revalidateSite();
}

export async function deleteLeadership(fd: FormData) {
  const user = await requirePermission("leadership");
  const before = await db.leadership.findUnique({ where: { id: str(fd, "id") } });
  await db.leadership.delete({ where: { id: str(fd, "id") } });
  await audit(user, "LEADERSHIP_DELETED", before ? `${before.abbr} (${before.title}): ${before.name}` : str(fd, "abbr"));
  revalidateSite();
}

/* ---------------- Ranks ---------------- */

export async function updateRank(fd: FormData) {
  const user = await requirePermission("ranks");
  const id = str(fd, "id");
  const before = await db.rank.findUnique({ where: { id } });
  const data = { code: str(fd, "code"), name: str(fd, "name"), sortOrder: parseInt(str(fd, "sortOrder") || "0", 10) };
  await db.rank.update({ where: { id }, data });
  const d = before ? diffFields(before, data, [["code", "Grade"], ["name", "Rank"], ["sortOrder", "Sort order"]]) : "";
  await audit(user, "RANK_UPDATED", before ? `${before.code} ${before.name}: ${d || "no field changes"}` : `${str(fd, "code")}: ${str(fd, "name")}`);
  revalidateSite();
}

/* ---------------- Announcements ---------------- */

export async function createAnnouncement(fd: FormData) {
  const user = await requirePermission("announcements");
  await db.announcement.create({ data: { title: str(fd, "title"), body: str(fd, "body"), featured: fd.get("featured") === "on" } });
  await audit(user, "ANNOUNCEMENT_CREATED", `${str(fd, "title")}${fd.get("featured") === "on" ? " (featured)" : ""}`);
  revalidateSite();
}

export async function updateAnnouncement(fd: FormData) {
  const user = await requirePermission("announcements");
  const id = str(fd, "id");
  const before = await db.announcement.findUnique({ where: { id } });
  const data = { title: str(fd, "title"), body: str(fd, "body"), featured: fd.get("featured") === "on" };
  await db.announcement.update({ where: { id }, data });
  const d = before ? diffFields(before, data, [["title", "Title"], ["body", "Body"], ["featured", "Featured"]]) : "";
  await audit(user, "ANNOUNCEMENT_UPDATED", before ? `${before.title}: ${d || "no field changes"}` : str(fd, "title"));
  revalidateSite();
}

export async function deleteAnnouncement(fd: FormData) {
  const user = await requirePermission("announcements");
  const before = await db.announcement.findUnique({ where: { id: str(fd, "id") } });
  await db.announcement.delete({ where: { id: str(fd, "id") } });
  await audit(user, "ANNOUNCEMENT_DELETED", before?.title ?? str(fd, "title"));
  revalidateSite();
}

/** Public: anyone can request an announcement. Requests sit in a pending
 *  queue and are never public until an admin approves one. The hidden
  *  "website" field is a honeypot: real visitors never see or fill it. */
export async function submitAnnouncementRequest(fd: FormData) {
    if (str(fd, "website")) redirect("/announcements/request?sent=1");
    const requesterName = str(fd, "requesterName").slice(0, 80);
    const title = str(fd, "title").slice(0, 120);
    const body = str(fd, "body").slice(0, 2000);
    if (!requesterName || !title || !body) redirect("/announcements/request?error=1");
    await db.announcementRequest.create({ data: { requesterName, title, body } });
    await audit(null, "ANNOUNCEMENT_REQUESTED", `${requesterName}: "${title}"`);
    revalidateSite();
    redirect("/announcements/request?sent=1");
}

/** Admin: publish a pending request as a live announcement. The title and
 *  text can be edited in the review form before approving. */
export async function approveAnnouncementRequest(fd: FormData) {
    const user = await requirePermission("announcements");
    const id = str(fd, "id");
    const req = await db.announcementRequest.findUnique({ where: { id } });
    if (!req) throw new Error("That request no longer exists");
    const title = str(fd, "title") || req.title;
    const body = str(fd, "body") || req.body;
    await db.announcement.create({ data: { title, body, featured: false } });
    await db.announcementRequest.delete({ where: { id } });
    await audit(user, "ANNOUNCEMENT_REQUEST_APPROVED", `"${title}" (requested by ${req.requesterName})`);
    revalidateSite();
}

export async function denyAnnouncementRequest(fd: FormData) {
    const user = await requirePermission("announcements");
    const id = str(fd, "id");
    const req = await db.announcementRequest.findUnique({ where: { id } });
    if (req) {
          await db.announcementRequest.delete({ where: { id } });
          await audit(user, "ANNOUNCEMENT_REQUEST_DENIED", `"${req.title}" (requested by ${req.requesterName})`);
    }
    revalidateSite();
}

/* ---------------- Affiliates ---------------- */

export async function addAffiliate(fd: FormData) {
  const user = await requirePermission("affiliates");
  const max = await db.affiliate.aggregate({ _max: { sortOrder: true } });
  await db.affiliate.create({ data: { name: str(fd, "name"), url: str(fd, "url"), description: str(fd, "description"), sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  await audit(user, "AFFILIATE_ADDED", `${str(fd, "name")} (${str(fd, "url") || "no link"})`);
  revalidateSite();
}

export async function deleteAffiliate(fd: FormData) {
  const user = await requirePermission("affiliates");
  const before = await db.affiliate.findUnique({ where: { id: str(fd, "id") } });
  await db.affiliate.delete({ where: { id: str(fd, "id") } });
  await audit(user, "AFFILIATE_DELETED", before ? `${before.name} (${before.url || "no link"})` : str(fd, "name"));
  revalidateSite();
}

export async function currentUserEmail() {
  const u = await getCurrentUser();
  return u?.email ?? "";
}


/* ---------------- Hall of Honor ---------------- */

/** Public: anyone can nominate someone for the Hall of Honor. The "website"
 *  field is a honeypot: real visitors never see it, bots fill it in and the
 *  submission is dropped while pretending it worked. */
export async function submitHallOfHonorRequest(fd: FormData) {
    if (str(fd, "website")) redirect("/hall-of-honor/request?sent=1");
    const nomineeName = str(fd, "nomineeName").slice(0, 80);
    const nomineeRank = str(fd, "nomineeRank").slice(0, 60);
    const citation = str(fd, "citation").slice(0, 1000);
    const requesterName = str(fd, "requesterName").slice(0, 80);
    if (!nomineeName || !citation || !requesterName) redirect("/hall-of-honor/request?error=1");
    await db.hallOfHonorRequest.create({ data: { nomineeName, nomineeRank, citation, requesterName } });
    await audit(null, "HALL_OF_HONOR_REQUESTED", `${requesterName} nominated ${nomineeName}`);
    revalidateSite();
    redirect("/hall-of-honor/request?sent=1");
}

/** Admin: approve a nomination and publish it to the Hall of Honor. The
 *  name, rank and citation can be edited in the review form first. */
export async function approveHallOfHonorRequest(fd: FormData) {
    const user = await requirePermission("hall");
    const id = str(fd, "id");
    const req = await db.hallOfHonorRequest.findUnique({ where: { id } });
    if (!req) throw new Error("That request no longer exists");
    const name = str(fd, "nomineeName") || req.nomineeName;
    const rank = str(fd, "nomineeRank");
    const citation = str(fd, "citation") || req.citation;
    await db.hallOfHonorEntry.create({ data: { name, rank, citation } });
    await db.hallOfHonorRequest.delete({ where: { id } });
    await audit(user, "HALL_OF_HONOR_REQUEST_APPROVED", `${name} inducted (nominated by ${req.requesterName})`);
    revalidateSite();
}

export async function denyHallOfHonorRequest(fd: FormData) {
    const user = await requirePermission("hall");
    const id = str(fd, "id");
    const req = await db.hallOfHonorRequest.findUnique({ where: { id } });
    if (req) {
          await db.hallOfHonorRequest.delete({ where: { id } });
          await audit(user, "HALL_OF_HONOR_REQUEST_DENIED", `${req.nomineeName} (nominated by ${req.requesterName})`);
    }
    revalidateSite();
}

export async function createHallOfHonorEntry(fd: FormData) {
    const user = await requirePermission("hall");
    const name = str(fd, "name");
    if (!name) return;
    await db.hallOfHonorEntry.create({ data: { name, rank: str(fd, "rank"), citation: str(fd, "citation") } });
    await audit(user, "HALL_OF_HONOR_ADDED", name);
    revalidateSite();
}

export async function updateHallOfHonorEntry(fd: FormData) {
    const user = await requirePermission("hall");
    const id = str(fd, "id");
    const before = await db.hallOfHonorEntry.findUnique({ where: { id } });
    if (!before) throw new Error("That entry no longer exists");
    const after = { name: str(fd, "name"), rank: str(fd, "rank"), citation: str(fd, "citation") };
    await db.hallOfHonorEntry.update({ where: { id }, data: after });
    const d = diffFields(before, after, [["name", "Name"], ["rank", "Rank"], ["citation", "Citation"]]);
    await audit(user, "HALL_OF_HONOR_UPDATED", `${after.name || before.name}: ${d || "no field changes"}`);
    revalidateSite();
}

export async function deleteHallOfHonorEntry(fd: FormData) {
    const user = await requirePermission("hall");
    const id = str(fd, "id");
    const before = await db.hallOfHonorEntry.findUnique({ where: { id } });
    await db.hallOfHonorEntry.delete({ where: { id } });
    await audit(user, "HALL_OF_HONOR_DELETED", before ? before.name : id);
    revalidateSite();
}
