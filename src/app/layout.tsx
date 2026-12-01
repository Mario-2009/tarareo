import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";
import { brandStyle, getSite } from "@/lib/site";
import { getUser } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteAnnouncement } from "@/components/SiteAnnouncement";
import { NavProgress } from "@/components/ui/NavProgress";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return { title: { default: site.brand.name, template: `%s · ${site.brand.name}` }, description: site.home.heroText };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [site, { user }] = await Promise.all([getSite(), getUser()]);
  return (
    <html lang="es">
      <body style={brandStyle(site)} className="flex min-h-dvh flex-col antialiased">
        <Suspense fallback={null}><NavProgress /></Suspense>
        {site.announcement.enabled && site.announcement.text && <SiteAnnouncement text={site.announcement.text} />}
        <SiteHeader name={site.brand.name} signedIn={Boolean(user)} />
        <main className="flex-1">{children}</main>
        <SiteFooter name={site.brand.name} />
      </body>
    </html>
  );
}
