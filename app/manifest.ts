import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Bilkent Comms", short_name: "Bilkent Comms",
    description: "Find your people on campus. Join Bilkent communities and keep up with events.",
    start_url: "/", scope: "/", display: "standalone",
    background_color: "#f7f8fc", theme_color: "#4f46e5", lang: "en",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
