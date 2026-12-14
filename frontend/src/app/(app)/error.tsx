"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { ErrorScreen } from "@/components/ui/ErrorScreen";

/** A console page that crashed: the sidebar and top bar stay, so staff can go elsewhere. */
export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ErrorScreen
      inShell
      code="500"
      icon={TriangleAlert}
      title="This page hit a problem"
      message="Your data is safe. Try again, or open another page from the menu. If it keeps happening, tell the tech team and quote the reference below."
      onRetry={reset}
      homeHref="/dashboard"
      homeLabel="Control center"
      detail={error.digest}
    />
  );
}
