import type { MetadataRoute } from "next";

// Makes Quetro installable on phones ("Add to Home Screen") and opens it full screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Quetro",
    short_name: "Quetro",
    description: "Money moves better together. Shared expenses for couples, friends and small groups.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3ebe2",
    theme_color: "#f3ebe2",
    categories: ["finance", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      {
        name: "Add expense",
        url: "/expenses/new",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      { name: "Activity", url: "/activity" },
    ],
  };
}
