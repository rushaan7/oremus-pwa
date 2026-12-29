import type { Metadata, Viewport } from "next";
import { RouteFolio } from "@/components/ui/RouteFolio";
import { LaunchCurtain } from "@/components/ui/LaunchCurtain";
import { ReadingProgress } from "@/components/ui/ReadingProgress";
import { VesperAtmosphere } from "@/components/ui/VesperAtmosphere";
import {
  Atkinson_Hyperlegible,
  Crimson_Pro,
  Inter,
} from "next/font/google";
import type { ReactNode } from "react";
import { APP_CONFIG } from "@/config/app";
import { THEME_INIT_SCRIPT } from "@/lib/theme/init-script";
import { AppShell } from "@/components/layout/AppShell";
import { CommandPalette } from "@/components/search/CommandPalette";
import { InstallPrompt, ServiceWorkerUpdateToast } from "@/components/pwa/PwaPrompts";
import "./globals.css";

// Prayer serif: Crimson Pro. EB Garamond was replaced because iOS
// Safari/CoreText ignores font-language-override and often "locl" 0,
// rendering Latin lowercase u as v under lang="la" on real iPhones.
// Crimson Pro performs no u->v substitution; lang="la" stays intact.
const ebGaramond = Crimson_Pro({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-eb-garamond",
  display: "swap",
});

// UI sans: Inter (static weights). A 4-font painted-screenshot comparison
// showed the slight 11-14px uneven gaps come from Linux headless Chromium
// FreeType hinting, not the font; Inter's aesthetic is preferred.
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-atkinson",
  display: "swap",
});

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000")).replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: APP_CONFIG.fullName,
    template: `%s — ${APP_CONFIG.name}`,
  },
  openGraph: {
    title: APP_CONFIG.fullName,
    description: APP_CONFIG.description,
    siteName: APP_CONFIG.name,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: APP_CONFIG.fullName,
    description: APP_CONFIG.description,
  },
  description: APP_CONFIG.description,
  applicationName: APP_CONFIG.name,
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_CONFIG.name,
  },
  // Theme-matched icons: system-aware media links keep first paint aligned with
  // the OS, and ThemeSync rewrites them to the resolved in-app theme. iOS
  // snapshots a Home Screen icon when the shortcut is added, so an already
  // installed icon keeps its original light/dark artwork until it is removed
  // and added again.
  icons: {
    icon: [
      {
        url: "/favicon.ico",
        sizes: "any",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icons/favicon-dark.ico",
        sizes: "any",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/favicon.svg",
        type: "image/svg+xml",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icons/favicon-dark.svg",
        type: "image/svg+xml",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icons/favicon-16x16.png",
        sizes: "16x16",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icons/favicon-dark-16x16.png",
        sizes: "16x16",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icons/favicon-32x32.png",
        sizes: "32x32",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icons/favicon-dark-32x32.png",
        sizes: "32x32",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icons/icon-dark-192x192.png",
        sizes: "192x192",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icons/icon-dark-512x512.png",
        sizes: "512x512",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icons/apple-touch-icon-dark.png",
        sizes: "180x180",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    {
      media: "(prefers-color-scheme: light)",
      color: APP_CONFIG.themes.parchment.background,
    },
    {
      media: "(prefers-color-scheme: dark)",
      color: APP_CONFIG.themes.nocturne.background,
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme={APP_CONFIG.defaults.theme}
      data-font={APP_CONFIG.defaults.fontFamily}
      data-liturgical={APP_CONFIG.defaults.liturgicalColor}
      suppressHydrationWarning
      className={`${ebGaramond.variable} ${inter.variable} ${atkinson.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_INIT_SCRIPT,
          }}
        />
      </head>
      <body className="min-h-dvh bg-page font-sans text-ink antialiased">
        <VesperAtmosphere />
        <AppShell>{children}</AppShell>
        <LaunchCurtain />
        <RouteFolio />
        
        <ReadingProgress />
        <CommandPalette />
        <InstallPrompt />
        <ServiceWorkerUpdateToast />
      <span aria-hidden="true" style={{ position: "fixed", left: -9999, top: 0, width: 44, height: 44, opacity: 0.001 }}>
          <input type="checkbox" id="oremus-haptic-switch" tabIndex={-1} {...({ switch: "" } as Record<string, string>)} />
          <label htmlFor="oremus-haptic-switch" />
        </span>
      </body>
    </html>
  );
}
