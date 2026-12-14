"use client";

import { useEffect } from "react";
import { DM_Sans } from "next/font/google";
import { TriangleAlert } from "lucide-react";
import { ErrorScreen } from "@/components/ui/ErrorScreen";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap" });

/** The last resort: the root layout itself failed, so this brings its own <html>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en" className={dmSans.variable} data-theme="light" data-accent="orange">
      <body>
        <ErrorScreen
          code="500"
          icon={TriangleAlert}
          title="Servia could not start"
          message="Something went wrong while loading the site. Try again in a moment; if it keeps happening, tell the Servia team."
          onRetry={reset}
          detail={error.digest}
        />
      </body>
    </html>
  );
}
