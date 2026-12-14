import type { MetadataRoute } from "next";

/** Added to a phone's home screen, Servia opens on the branches, full screen, like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Servia",
    short_name: "Servia",
    description: "Order at your table, for pick-up or delivery",
    start_url: "/order",
    display: "standalone",
    background_color: "#f6f1ea",
    theme_color: "#e5480f",
    icons: [{ src: "/app-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
