"use client"

import { useState } from "react"
import type { ReactNode } from "react"
import { Button, Card, DownloadIcon, IconButton, Modal } from "@/components/ui"
import { installHelp, promptInstall, useInstallState, type InstallHelp } from "@/lib/pwa-install"

/**
 * "Install the app", in the navbar, the menu sheet and the footer. The button is always there (it is hidden only once
 * the app is installed, or when this window already is the installed app): where the browser can install the app
 * (Chrome, Edge, Samsung Internet) it opens the browser's own dialog; everywhere else (iPhone and iPad, Safari,
 * Firefox, a development build, which registers no service worker) it opens a short card that says how that browser
 * installs a site. A button that vanishes when the browser stays silent just looks broken.
 *
 * Every trigger carries `data-install`, which globals.css hides inside an installed app before anything paints.
 */
type Variant = "nav" | "menu" | "footer"

type HelpCopy = { title: string; description: string; steps?: ReactNode[]; note?: string }

// no apostrophes or entities in the step text: a text node that starts with a space after an element and holds an
// entity loses that space (see CLAUDE.md)
const HELP: Record<InstallHelp, HelpCopy> = {
  ios: {
    title: "Add Al-Habl to your Home Screen",
    description: "It opens full screen, like any other app.",
    steps: [
      <>
        Tap the <strong>Share</strong> button in your browser toolbar (the square with an arrow pointing up).
      </>,
      <>
        Scroll down and tap <strong>Add to Home Screen</strong>.
      </>,
      <>
        Tap <strong>Add</strong>. Al-Habl now sits with your other apps.
      </>,
    ],
  },
  android: {
    title: "Install Al-Habl on your phone",
    description: "It opens full screen, like any other app.",
    steps: [
      <>Open your browser menu (the three dots).</>,
      <>
        Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
      </>,
      <>
        Tap <strong>Install</strong>. Al-Habl now sits with your other apps.
      </>,
    ],
  },
  chromium: {
    title: "Install Al-Habl on this computer",
    description: "It opens in its own window, like any other app.",
    steps: [
      <>Click the install icon at the right end of the address bar (a small screen with a down arrow).</>,
      <>
        No icon? Open the browser menu and choose <strong>Install Al-Habl</strong>. It is under <strong>Cast, save and share</strong> in
        Chrome and under <strong>Apps</strong> in Edge.
      </>,
      <>
        Confirm with <strong>Install</strong>.
      </>,
    ],
  },
  safari: {
    title: "Add Al-Habl to your Dock",
    description: "It opens in its own window, like any other app (Safari 17 or newer).",
    steps: [
      <>
        In the menu bar, choose <strong>File</strong>, then <strong>Add to Dock</strong>.
      </>,
      <>
        Click <strong>Add</strong>.
      </>,
    ],
  },
  other: {
    title: "Install Al-Habl",
    description: "This browser does not offer to install sites as apps.",
    note: "Open Al-Habl in Chrome, Edge or Safari to install it, or bookmark this page to come back to it.",
  },
}

export function InstallApp({ variant = "footer" }: { variant?: Variant }) {
  const state = useInstallState()
  const [open, setOpen] = useState(false)
  // kept apart from `open`, so the card keeps its words while it closes
  const [kind, setKind] = useState<InstallHelp>("other")

  if (state === "installed") return null

  // read at the press, never while rendering: the server cannot know the browser
  async function install() {
    // the browser's own dialog where it offers one; if it shows none, the steps do the job
    if (state === "prompt" && (await promptInstall()) !== "unavailable") return
    setKind(installHelp())
    setOpen(true)
  }

  const help = HELP[kind]

  return (
    <>
      {variant === "nav" ? (
        <>
          {/* a labelled pill where there is room; on a phone an icon, so it never crowds the logo */}
          <span data-install className="hidden md:block">
            <Button variant="outline" size="md" icon={<DownloadIcon size={18} />} onClick={install}>
              Install
            </Button>
          </span>
          <IconButton data-install label="Install the app" variant="ghost" size="md" className="md:hidden" onClick={install}>
            <DownloadIcon size={24} />
          </IconButton>
        </>
      ) : variant === "menu" ? (
        // a menu item with its own mask (the sheet's items rise from behind it); hidden whole in an installed app
        <div data-install className="mt-3 overflow-hidden">
          <div data-menu-item>
            <Button variant="outline" size="lg" block icon={<DownloadIcon size={22} />} onClick={install}>
              Install the app
            </Button>
          </div>
        </div>
      ) : (
        <Button data-install variant="outline" size="sm" icon={<DownloadIcon size={14} />} className="text-ds-accent-text" onClick={install}>
          Install the app
        </Button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={help.title} description={help.description}>
        <Card radius="lg" notchTone="modal" className="flex flex-col gap-5 p-5 sm:p-6 [.theme-dark_&]:[--card-bg:var(--ds-card-nested)]">
          {help.steps ? (
            <ol className="ds-body flex list-decimal flex-col gap-3 pl-5">
              {help.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          ) : (
            <p className="ds-body">{help.note}</p>
          )}
          <div className="flex justify-center">
            <Button size="md" onClick={() => setOpen(false)}>
              Got it
            </Button>
          </div>
        </Card>
      </Modal>
    </>
  )
}
