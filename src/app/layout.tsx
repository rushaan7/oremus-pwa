import type { Metadata, Viewport } from "next";
import {
  Atkinson_Hyperlegible,
  EB_Garamond,
  Inter,
} from "next/font/google";
import type { ReactNode } from "react";
import { APP_CONFIG } from "@/config/app";
import { THEME_INIT_SCRIPT } from "@/lib/theme/init-script";
import { AppShell } from "@/components/layout/AppShell";
import { CommandPalette } from "@/components/search/CommandPalette";
import { InstallPrompt, ServiceWorkerUpdateToast } from "@/components/pwa/PwaPrompts";
import "./globals.css";

const ebGaramond = EB_Garamond({
  subsets: ["latin", "latin-ext"],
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

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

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
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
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
        <AppShell>{children}</AppShell>
        <CommandPalette />
        <InstallPrompt />
        <ServiceWorkerUpdateToast />
      </body>
    </html>
  );
}
