import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getI18n } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: { default: "GROW — Join. Complete. Earn.", template: "%s · GROW" },
  description: "GROW: منصة العضويات والمهام والمكافآت — Membership, tasks and rewards platform.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#064e3b", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir } = await getI18n();
  return (
    <html lang={locale} dir={dir}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
