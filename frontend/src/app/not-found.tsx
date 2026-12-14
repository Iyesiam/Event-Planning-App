"use client";

import { MapPinOff } from "lucide-react";
import { ErrorScreen } from "@/components/ui/ErrorScreen";

/** Any address that does not exist, signed in or not. */
export default function NotFound() {
  return (
    <ErrorScreen
      code="404"
      icon={MapPinOff}
      title="This page took a wrong turn"
      message="The address may be mistyped, or the page has moved. Check the link, or start again from the home page."
    />
  );
}
