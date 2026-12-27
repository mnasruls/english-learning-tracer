import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "English Tracker",
    short_name: "English",
    description: "Practise English and see your progress",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f5f9",
    theme_color: "#2747b0",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
