/**
 * Constants the installed app (PWA) needs. A web manifest and a <meta name="theme-color"> cannot read CSS variables, so
 * the few palette values they use are written out once, here. Keep them equal to --ds-paper, --ds-black and --ds-ink in
 * globals.css. Safe to import from the server and the browser.
 */
export const APP_NAME = "Al-Habl"

/** The page colour of each theme: tints the phone's status bar / the window's title bar to match the app. */
export const THEME_COLORS = { light: "#f5f2f2", dark: "#0c0b0b" } as const

/** Behind the maskable icons and the launch splash screen: --ds-ink, so the icon sits on it without a seam. */
export const SPLASH_COLOR = "#1b1a1a"

export const SERVICE_WORKER_URL = "/sw.js"
