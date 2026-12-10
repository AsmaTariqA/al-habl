import type { MetadataRoute } from "next"
import { APP_NAME, SPLASH_COLOR, THEME_COLORS } from "@/lib/pwa"

/**
 * The web app manifest (served at /manifest.webmanifest, and linked from every page automatically): what the app is
 * called, how it opens once installed and which icons it uses. The icons (public/icons/) are the logo on a paper
 * background; the "maskable" ones are full-bleed, so Android can crop them to its own shape.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Al-Habl: daily Quran circles",
    short_name: APP_NAME,
    description: "One ayah a day, studied with a small circle through five lenses, and the reflections you share.",
    lang: "en",
    dir: "ltr",
    // the account hub: signed-in people land on their circles, anyone else is sent on to sign in
    start_url: "/profile",
    scope: "/",
    display: "standalone",
    background_color: SPLASH_COLOR,
    theme_color: THEME_COLORS.dark,
    categories: ["education", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Today's circle",
        short_name: "Circle",
        description: "Open today's ayah with your circle",
        url: "/circle",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  }
}
