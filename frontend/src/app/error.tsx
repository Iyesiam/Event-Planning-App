"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { ErrorScreen } from "@/components/ui/ErrorScreen";

/** A public page (landing, sign-in) that crashed while showing. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ErrorScreen
      code="500"
      icon={TriangleAlert}
      title="Something went wrong"
      message="This page could not be shown. Try again; if it keeps happening, tell the Servia team and quote the reference below."
      onRetry={reset}
      detail={error.digest}
    />
  );
}
