"use client"

import { useState } from "react"
import type { ReactNode } from "react"
import {
  ArrowRightIcon,
  GlobeIcon,
  Avatar,
  Button,
  Card,
  ChatIcon,
  Chip,
  CloseIcon,
  Disclosure,
  HomeIcon,
  IconButton,
  Input,
  KebabIcon,
  LogInIcon,
  Modal,
  NavPill,
  NavPillLink,
  ProgressBar,
  SearchIcon,
  SunIcon,
  UserIcon,
  UsersIcon,
} from "@/components/ui"

/**
 * TEMPORARY page. Renders every primitive in the light and dark theme at once
 * (each theme is a scoped wrapper, so no toggle is needed).
 * Compositions at the bottom mirror the mockups to check fidelity.
 */
export function Showcase() {
  return (
    <main>
      <ThemeSection theme="light" />
      <ThemeSection theme="dark" />
    </main>
  )
}

function ThemeSection({ theme }: { theme: "light" | "dark" }) {
  return (
    <div className={`theme-${theme} bg-ds-page text-ds-text`}>
      <div className="mx-auto flex max-w-6xl flex-col gap-14 px-4 py-12 sm:px-8">
        <header>
          <p className="ds-eyebrow text-ds-text-muted">Design system · temporary</p>
          <h1 className="ds-display-lg">{theme === "light" ? "Light theme" : "Dark theme"}</h1>
        </header>

        <Block title="Color system">
          <div className="flex flex-col gap-6">
            <div>
              <p className="ds-small mb-2 font-semibold">Gold scale (500 is the brand gold; every step derives from it)</p>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                {[
                  ["50", "bg-ds-gold-50 text-ds-ink"],
                  ["100", "bg-ds-gold-100 text-ds-ink"],
                  ["200", "bg-ds-gold-200 text-ds-ink"],
                  ["300", "bg-ds-gold-300 text-ds-ink"],
                  ["400", "bg-ds-gold-400 text-ds-ink"],
                  ["500", "bg-ds-gold-500 text-ds-ink"],
                  ["600", "bg-ds-gold-600 text-ds-ink"],
                  ["700", "bg-ds-gold-700 text-ds-white"],
                  ["800", "bg-ds-gold-800 text-ds-white"],
                  ["900", "bg-ds-gold-900 text-ds-white"],
                ].map(([n, cls]) => (
                  <div key={n} className={`${cls} flex h-16 items-end rounded-lg border border-ds-border p-2 text-xs font-semibold`}>
                    {n}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="ds-small mb-2 font-semibold">Accent roles (the only gold tokens components may use)</p>
              <Card className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 shrink-0 rounded-lg bg-ds-accent" />
                  <p className="ds-small"><b>accent</b><br />fills: buttons, feature tiles. Text on it: <b>on-accent</b> (ink).</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 shrink-0 rounded-lg bg-ds-accent-hover" />
                  <p className="ds-small"><b>accent-hover</b><br />hover and pressed fills.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 shrink-0 rounded-lg bg-ds-accent-subtle ring-1 ring-ds-border" />
                  <p className="ds-small"><b>accent-subtle</b><br />soft backgrounds and tints.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="ds-display-sm w-10 shrink-0 text-center text-ds-accent-text">Aa</span>
                  <p className="ds-small"><b>accent-text</b><br />gold used as text. Contrast-safe in both themes.</p>
                </div>
                <div className="flex items-center gap-3">
                  <GlobeIcon size={32} className="shrink-0 text-ds-accent-icon" />
                  <p className="ds-small"><b>accent-icon</b><br />gold icons and rules on a surface.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 shrink-0 rounded-lg border-2 border-ds-border" />
                  <p className="ds-small"><b>border</b><br />hairlines and dividers.</p>
                </div>
              </Card>
            </div>
          </div>
        </Block>

        <Block title="Typography">
          <div className="flex flex-col gap-3">
            <p className="ds-display-xl">Al Habl</p>
            <p className="ds-display-lg">Hold firmly together</p>
            <p className="ds-display-md">My Circles</p>
            <p className="ds-display-sm">Joined circles</p>
            <p className="ds-title">Juz 3 Study (card title, Inter bold)</p>
            <p className="ds-body-lg">Body large: Circle of believers aligned on the same ayah.</p>
            <p className="ds-body">Body: Your study spaces and a place to discover new ones.</p>
            <p className="ds-small text-ds-text-muted">Small muted: Private circles are only accessible with an invitation.</p>
            <p className="ds-caption text-ds-text-muted">Caption: 8 members</p>
            <p className="ds-eyebrow">Circle members</p>
          </div>
        </Block>

        <Block title="Button: variants, sizes, states">
          <Card className="flex flex-wrap items-center gap-4 p-6">
            <Button size="sm">Join</Button>
            <Button size="md">Join</Button>
            <Button size="lg">+ Add goal</Button>
            <Button size="lg" icon={<LogInIcon size={22} />}>Log in</Button>
            <Button size="lg" icon={<ArrowRightIcon size={22} />}>Enter the circle</Button>
            <Button size="lg" iconPosition="end" icon={<LogInIcon size={22} />}>Sign in with Quran.Foundation</Button>
            <Button variant="outline" size="md">Invite Member</Button>
            <Button size="md" disabled>Disabled</Button>
            <Button size="md" href="#">As link</Button>
          </Card>
          <p className="ds-small text-ds-text-muted">Hover and Tab to see hover and the two-tone focus ring. Text on gold is always ink.</p>
        </Block>

        <Block title="IconButton">
          <div className="flex flex-wrap items-center gap-4">
            <IconButton label="Switch theme (on page)" variant="ink" size="lg"><SunIcon size={28} /></IconButton>
            <IconButton label="Switch theme (on page, disabled)" variant="ink" size="lg" disabled><SunIcon size={28} /></IconButton>
          </div>
          <Card className="flex flex-wrap items-center gap-4 p-6">
            <IconButton label="Switch theme" variant="paper" size="lg"><SunIcon size={28} /></IconButton>
            <IconButton label="Search" variant="gold" size="md"><SearchIcon size={20} /></IconButton>
            <IconButton label="Profile" variant="outline" size="lg"><UserIcon size={28} /></IconButton>
            <IconButton label="Close" variant="gold" size="md"><CloseIcon size={20} /></IconButton>
            <IconButton label="Member options" variant="ghost" size="sm"><KebabIcon size={18} /></IconButton>
          </Card>
        </Block>

        <Block title="Chip (static metadata, not a button)">
          <Card className="flex flex-wrap items-center gap-4 p-6">
            <Chip>Private</Chip>
            <Chip>Public</Chip>
            <Chip tone="paper" caps>Quranic World Lens</Chip>
            <Chip size="md">12 day streak</Chip>
          </Card>
        </Block>

        <Block title="Card: tones and radii">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-6">
              <p className="ds-title">Surface · lg</p>
              <p className="ds-small mt-1">Main page card, 40px radius.</p>
            </Card>
            <Card className="p-4">
              <Card tone="nested" radius="md" className="p-4">
                <p className="ds-title">Nested · md</p>
                <p className="ds-small mt-1">Tile inside a card, 24px radius.</p>
              </Card>
            </Card>
            <Card tone="gold" radius="md" className="p-6">
              <p className="ds-title">Gold · md</p>
              <p className="ds-small mt-1">Feature tile, ink text.</p>
            </Card>
          </div>
        </Block>

        <Block title="Card: notch (4 positions)">
          <div className="grid gap-6 sm:grid-cols-2">
            <Card className="min-h-44 p-6" notch={<Button size="lg" icon={<ArrowRightIcon size={22} />}>Enter the circle</Button>}>
              <p className="ds-display-md">bottom-right</p>
            </Card>
            <Card className="min-h-44 p-6" notchPosition="bottom-left" notch={<Button icon={<LogInIcon size={20} />}>Log out</Button>}>
              <p className="ds-display-md">bottom-left</p>
            </Card>
            <Card className="min-h-44 p-6 pt-24" notchPosition="top-left" notch={<h3 className="ds-display-md px-4 py-1 text-ds-text">How it works</h3>}>
              <p className="ds-display-md">top-left (title tab)</p>
            </Card>
            <Card tone="gold" className="min-h-44 p-6 pt-24" notchPosition="top-left" notchTone="surface" notch={<span className="ds-display-sm px-3 text-ds-text-on-card">2nd Place</span>}>
              <p className="ds-display-sm">top-left on gold, notch matches the parent card</p>
            </Card>
            <Card className="min-h-44 p-6" notchPosition="top-right" notch={<Button size="sm">Top right</Button>}>
              <p className="ds-display-md">top-right</p>
            </Card>
          </div>
        </Block>

        <Block title="Input">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="flex flex-col gap-4 p-6">
              <Input aria-label="Ask here" placeholder="Ask here" />
              <Input aria-label="Paste invite" placeholder="Paste invite link or code…" />
            </Card>
            <Card tone="nested" className="flex flex-col gap-4 p-6">
              <Input tone="gold" aria-label="Search gold" placeholder="Gold tone (modal search)" />
              <Input
                tone="dark"
                aria-label="Search circles"
                placeholder="Search circles by name…"
                action={<IconButton label="Search" variant="paper" size="md"><SearchIcon size={20} className="text-ds-gold-text" /></IconButton>}
              />
            </Card>
          </div>
        </Block>

        <Block title="Avatar and ProgressBar">
          <Card className="flex flex-wrap items-center gap-8 p-6">
            <Avatar name="Asma" size="lg" />
            <Avatar name="Sarah" ringed />
            <Avatar name="Omar" tone="gold" ringed />
            <div className="flex w-64 flex-col gap-3">
              <ProgressBar value={40} label="Reflect daily" />
              <ProgressBar value={15} label="Finish Juz 3" />
            </div>
          </Card>
        </Block>

        <Block title="Disclosure">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="flex flex-col gap-4 p-4">
              <Disclosure size="lg" title="What is Al Habl?">A daily Quran study circle.</Disclosure>
              <Disclosure size="lg" tone="gold" title="Why is it called Al Habl?">The rope of Allah.</Disclosure>
            </Card>
            <Card className="flex flex-col gap-3 p-4">
              <Disclosure title="Sub-question one (md)">Collapsed by default.</Disclosure>
              <Disclosure title="Sub-question two (md)" defaultOpen>Open by default.</Disclosure>
            </Card>
          </div>
        </Block>

        <Block title="NavPill">
          <div className="flex flex-col gap-4">
            <NavPill label="Circle sections" size="md" className="w-fit">
              <NavPillLink href="#" active icon={<HomeIcon size={22} />}>Circle</NavPillLink>
              <NavPillLink href="#" icon={<ChatIcon size={22} />}>Chat</NavPillLink>
              <NavPillLink href="#" icon={<UsersIcon size={22} />}>Members</NavPillLink>
            </NavPill>
            <NavPill label="Site" size="lg" className="justify-between">
              <NavPillLink href="#">Create circle</NavPillLink>
              <NavPillLink href="#">AI Librarian</NavPillLink>
              <NavPillLink href="#">Our vision</NavPillLink>
              <NavPillLink href="#">How it works</NavPillLink>
              <div className="flex items-center gap-4">
                <Button size="lg" icon={<LogInIcon size={22} />}>Log in</Button>
                <IconButton label="Switch theme" variant="paper" size="lg"><SunIcon size={28} /></IconButton>
              </div>
            </NavPill>
          </div>
        </Block>

        <Block title="Compositions (mockup check, not components)">
          <ProfileLikeComposition />
        </Block>
      </div>
    </div>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="ds-display-sm">{title}</h2>
      {children}
    </section>
  )
}

function ProfileLikeComposition() {
  const [open, setOpen] = useState(false)
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Goals card: Card + ProgressBar + bottom-right notch */}
      <Card className="flex min-h-72 flex-col gap-5 p-8" notch={<Button size="lg">+ Add goal</Button>}>
        <h3 className="ds-display-md">Your Goals</h3>
        <div>
          <p className="ds-small mb-2 font-semibold">Reflect daily</p>
          <ProgressBar value={40} label="Reflect daily" />
        </div>
        <div>
          <p className="ds-small mb-2 font-semibold">Finish Juz 3</p>
          <ProgressBar value={15} label="Finish Juz 3" />
        </div>
      </Card>

      {/* Circle list: nested panel with notched rows */}
      <Card tone="nested" className="flex flex-col gap-4 p-6">
        <div className="text-center">
          <h3 className="ds-display-sm">Joined circles</h3>
          <p className="ds-small text-ds-text-muted">Circles you are already part of.</p>
        </div>
        {[
          { name: "Juz 3 Study", kind: "Private" },
          { name: "Morning Tadabbur", kind: "Public" },
        ].map((c) => (
          <Card
            key={c.name}
            radius="md"
            notchTone="nested"
            className="flex min-h-24 flex-col items-start gap-2 p-5"
            notch={<Button size="sm">Enter</Button>}
          >
            <p className="ds-title">{c.name}</p>
            <Chip>{c.kind}</Chip>
            <p className="ds-caption text-ds-muted-on-card">8 members</p>
          </Card>
        ))}
        <Button className="self-center" onClick={() => setOpen(true)}>Open join modal</Button>
      </Card>

      {/* Members list */}
      <Card className="flex flex-col gap-4 p-6">
        <div className="border-b border-ds-paper pb-3">
          <p className="ds-eyebrow">Circle members</p>
          <p className="ds-caption text-ds-muted-on-card">5 of 12 reflected today</p>
        </div>
        {[
          { n: "Sarah M.", s: "reflected today", off: false },
          { n: "Omar T.", s: "offline", off: true },
          { n: "Lina R.", s: "reflected today", off: false },
        ].map((m) => (
          <div key={m.n} className="flex items-center gap-3">
            <Avatar name={m.n} tone={m.off ? "gold" : "paper"} ringed />
            <div className="flex-1">
              <p className="ds-small font-semibold">{m.n}</p>
              <p className="ds-caption text-ds-muted-on-card">{m.s}</p>
            </div>
            <IconButton label={`Options for ${m.n}`} variant="ghost" size="sm"><KebabIcon size={18} /></IconButton>
          </div>
        ))}
        <Button variant="outline" className="mt-2 w-full">Invite Member</Button>
      </Card>

      {/* Librarian panel */}
      <Card className="flex flex-col gap-5 p-6">
        <Chip tone="paper" caps>Quranic world lens</Chip>
        <h3 className="ds-display-md">Ask the Librarian</h3>
        <p className="ds-body">The Librarian surfaces verified scholarship from classical scholars. The reflection is yours to write.</p>
        <Input aria-label="Ask here" placeholder="Ask here" />
        <Button>Search the Sources</Button>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Join a study circle" description="Find a public circle or join one privately.">
        <Card className="flex flex-col gap-4 p-6">
          <div className="text-center">
            <h3 className="ds-display-sm">Find a circle</h3>
            <p className="ds-small text-ds-muted-on-card">Search public circles by name.</p>
          </div>
          <Input tone="gold" aria-label="Search circles" placeholder="Search circles by name…" action={<IconButton label="Search" variant="paper" size="md"><SearchIcon size={20} className="text-ds-gold-text" /></IconButton>} />
          <Card tone="nested" className="p-4">
            <Card radius="md" notchTone="nested" className="flex min-h-24 flex-col items-start gap-2 p-5" notch={<Button size="sm">Join</Button>}>
              <p className="ds-title">Surah rehmaan</p>
              <Chip>Public</Chip>
              <p className="ds-caption text-ds-muted-on-card">4 members</p>
            </Card>
          </Card>
        </Card>
        <div className="mt-4 flex gap-3">
          <Input aria-label="Invite link or code" placeholder="Paste invite link or code…" className="flex-1" />
          <Button size="md">Join</Button>
        </div>
        <p className="ds-small mt-2 text-ds-text-muted">Private circles are only accessible with an invitation.</p>
      </Modal>
    </div>
  )
}
