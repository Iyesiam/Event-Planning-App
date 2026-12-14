import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { APPEARANCE_SCRIPT } from "@/lib/appearance";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Servia", template: "%s · Servia" },
  description: "Order at your table, for pick-up or delivery, from your phone",
  applicationName: "Servia",
  // added to a phone's home screen, it opens full screen like an app
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Servia", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // pages reach under the notch and home bar; they keep their content clear with env(safe-area-inset-*)
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1ea" },
    { media: "(prefers-color-scheme: dark)", color: "#100f0e" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script below sets data-theme and data-accent before React hydrates
    <html lang="en" className={dmSans.variable} data-theme="light" data-accent="orange" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
