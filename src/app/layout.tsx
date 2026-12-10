import type { Metadata, Viewport } from "next";
import { Amiri, Inter, Noto_Nastaliq_Urdu, Syne, IBM_Plex_Mono } from "next/font/google";
import { InputModality } from "@/components/layout/InputModality";
import { PwaBootstrap } from "@/components/pwa/PwaBootstrap";
import { THEME_BOOT_SCRIPT, ThemeProvider } from "@/components/theme/ThemeProvider";
import { APP_NAME, THEME_COLORS } from "@/lib/pwa";
import { AppQueryProvider } from "@/providers/AppQueryProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-ui",
});

const syne = Syne({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
});

const nastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-nastaliq",
});

const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-arabic",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase:
    typeof process.env.NEXT_PUBLIC_SITE_URL === "string" &&
    process.env.NEXT_PUBLIC_SITE_URL
      ? new URL(process.env.NEXT_PUBLIC_SITE_URL)
      : undefined,
  title: {
    default: "Al-Habl | Quranic circle platform",
    template: "%s | Al-Habl",
  },
  description:
    "Hold firmly together to the rope of Allah through a disciplined Quranic circle.",
  // installed as an app (see app/manifest.ts, public/sw.js): the name under the icon, and iPhone's home-screen version
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black" },
  icons: { apple: "/icons/apple-touch-icon.png?v=3" },
};

// A phone shows the app edge to edge: `cover` lets the page use the whole screen (the tab bar and the screens add the notch
// and home-indicator padding themselves, env(safe-area-inset-*)), and `resizes-content` makes Android's on-screen keyboard
// shrink the page instead of covering the message box. Zooming stays allowed. The theme colour stays a <meta> in <head>
// because it follows the theme switch.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${syne.variable} ${nastaliq.variable} ${amiri.variable} ${ibmPlexMono.variable} h-full antialiased dark`}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <head>
        {/* the status bar / title bar colour of the installed app: the boot script and the theme switch keep it equal to the page */}
        <meta name="theme-color" content={THEME_COLORS.dark} suppressHydrationWarning />
        {/* applies the stored theme before first paint (no flash, no hydration mismatch) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[var(--ink)] text-[var(--text)]">
        <InputModality />
        <PwaBootstrap />
        <ThemeProvider>
          <AppQueryProvider>{children}</AppQueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}