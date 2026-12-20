import type { MetadataRoute } from "next";

// Makes Quetro installable on phones ("Add to Home Screen"). Full PWA polish is Phase 8.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Quetro",
    short_name: "Quetro",
    description: "Money moves better together.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3ebe2",
    theme_color: "#f3ebe2",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
