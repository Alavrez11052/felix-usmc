"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("usmc-theme", next ? "dark" : "light");
    } catch {
      // Storage unavailable; the toggle still applies for this visit.
    }
  }
  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className="text-paper/70 hover:text-paper transition-colors p-1"
    >
      {dark ? (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
        </svg>
      ) : (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
    </button>
  );
}

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/announcements", label: "Announcements" },
  { href: "/commands", label: "Commands" },
];

const ABOUT_LINKS = [
  { href: "/about", label: "About Us" },
  { href: "/chain-of-command", label: "Chain of Command" },
  { href: "/ranks", label: "Rank Structure" },
  { href: "/hall-of-honor", label: "Hall of Honor" },
  { href: "/affiliates", label: "Affiliates" },
];

const ALL_LINKS = [...LINKS, ...ABOUT_LINKS];

export default function Header({ bannerText, loggedIn }: { bannerText?: string | null; loggedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50">
      {bannerText ? (
        <div className="bg-scarlet text-white text-center text-xs font-display font-bold uppercase tracking-widest2 py-2 px-4">
          {bannerText}
        </div>
      ) : null}
      <div className="bg-gradient-to-r from-scarletdeep via-ink to-scarletdeep text-paper border-b-2 border-gold shadow-lg">
        <div className="mx-auto max-w-7xl px-4 flex items-center gap-4 min-h-16 py-2">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <Image src="/images/ega.png" alt="Eagle, Globe, and Anchor" width={40} height={42} className="h-10 w-auto" />
            <span className="font-display font-black uppercase leading-tight tracking-wide text-sm sm:text-base whitespace-nowrap">
              Felix&rsquo;s <span className="hidden sm:inline">U.S.</span> Marine Corps
            </span>
          </Link>
          <nav className="hidden lg:flex items-center gap-7 ml-auto text-sm font-display font-bold uppercase tracking-wide">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="nav-link whitespace-nowrap py-2 hover:text-goldsoft text-paper/85 transition-colors">{l.label}</Link>
            ))}
            <div className="relative group">
              <button type="button" className="nav-link whitespace-nowrap py-2 hover:text-goldsoft text-paper/85 transition-colors flex items-center gap-1.5 uppercase font-display font-bold tracking-wide text-sm">
                About
                <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" /></svg>
              </button>
              <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2 opacity-0 invisible translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 transition-all duration-200 z-50">
                <div className="bg-ink border border-white/15 shadow-2xl py-2 min-w-60">
                  {ABOUT_LINKS.map((l) => (
                    <Link key={l.href} href={l.href} className="block px-5 py-2.5 whitespace-nowrap text-paper/80 hover:text-paper hover:bg-white/5 border-l-2 border-transparent hover:border-gold transition-colors">{l.label}</Link>
                  ))}
                </div>
              </div>
            </div>
          </nav>
          <div className="flex items-center gap-3 ml-auto lg:ml-0">
            <ThemeToggle />
            <Link href="/enlist" className="hidden sm:inline-block whitespace-nowrap bg-scarlet text-white font-display font-bold uppercase tracking-widest text-xs px-4 py-2.5 rounded-md shadow border-2 border-scarlet hover:bg-scarletdeep hover:border-scarletdeep transition-all">
              Enlist Now
            </Link>
            {loggedIn && (
              <Link href="/admin" className="hidden sm:inline-block whitespace-nowrap text-paper/70 hover:text-paper text-xs font-display font-bold uppercase tracking-widest">
                Site Management Panel
              </Link>
            )}
            <button onClick={() => setOpen(!open)} aria-label="Menu" className="lg:hidden text-paper text-2xl leading-none px-2">
              {open ? "✕" : "☰"}
            </button>
          </div>
        </div>
        {open && (
          <nav className="anim-menu lg:hidden border-t border-white/15 px-4 py-2 flex flex-col text-sm font-display font-bold uppercase tracking-widest">
            {ALL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="py-2.5 border-b border-white/5">{l.label}</Link>
            ))}
            <Link href="/enlist" onClick={() => setOpen(false)} className="py-2.5 border-b border-white/5">Enlist Now</Link>
            <Link href={loggedIn ? "/admin" : "/login"} onClick={() => setOpen(false)} className="py-2.5">Site Management Panel</Link>
          </nav>
        )}
      </div>
    </header>
  );
}
