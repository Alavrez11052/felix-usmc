import type { Metadata } from "next";
import Image from "next/image";
import { headers } from "next/headers";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getConfig } from "@/lib/data";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  icons: { icon: "/icon.png", apple: "/apple-icon.png" },
  title: { default: "Felix's United States Marine Corps", template: "%s | Felix's USMC" },
  description: "Felix's United States Marine Corps, a Roblox military simulation community. Honor, Courage, Commitment.",
};
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cfg = await getConfig().catch(() => null);
  const user = await getCurrentUser().catch(() => null);
  const pathname = headers().get("x-pathname") ?? "";
  const staffPath =
    pathname.startsWith("/admin") || pathname === "/login" ||
    pathname.startsWith("/setup") || pathname.startsWith("/accept-invite");
  if (cfg?.maintenanceMode && !user && !staffPath) {
    return (
      <html lang="en">
        <head>
          <script dangerouslySetInnerHTML={{ __html: `(function(){try{if(localStorage.getItem("usmc-theme")==="dark"){document.documentElement.classList.add("dark")}}catch(e){}})();` }} />
        </head>
        <body className="min-h-screen flex flex-col bg-ink text-paper">
          <main className="flex-1 flex items-center justify-center px-4">
            <div className="text-center max-w-xl py-20">
              <Image src="/images/ega-white.png" alt="Eagle, Globe, and Anchor" width={90} height={94} className="mx-auto h-24 w-auto" />
              <h1 className="mt-6 font-display font-black uppercase tracking-wide text-3xl sm:text-4xl">Down for Maintenance</h1>
              <p className="mt-4 text-paper/75 leading-relaxed whitespace-pre-line">
                {cfg.maintenanceMessage || "The site is down for maintenance. Check back soon."}
              </p>
              <p className="mt-6 italic text-paper/60">&ldquo;Honor, Courage, Commitment.&rdquo;</p>
              <a href="/login" className="btn-outline-w mt-8 inline-block">Staff Sign In</a>
            </div>
          </main>
        </body>
      </html>
    );
  }
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{if(localStorage.getItem("usmc-theme")==="dark"){document.documentElement.classList.add("dark")}}catch(e){}})();` }} />
      </head>
      <body className="min-h-screen flex flex-col">
        <Header bannerText={cfg?.bannerText} loggedIn={!!user} />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
