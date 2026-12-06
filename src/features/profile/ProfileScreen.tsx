"use client"

import { useState } from "react"
import { Avatar, Button, Card, Chip, CloseIcon, LogInIcon, ArrowRightIcon, Modal, ProgressBar } from "@/components/ui"
import { LEGAL_COLUMN, SiteFooter, type FooterColumnData } from "@/components/layout/SiteFooter"
import type { ActivityMetrics } from "@/lib/activity-metrics"
import type { Goal, Room } from "@/types/circle"
import type { ArchiveTab } from "./modals/ArchiveModal"
import { ActivitySummary } from "./ActivityPanel"
import { FindCircles } from "./FindCircles"
import { ProfileHeader } from "./ProfileHeader"
import type { CustomGoal } from "@/lib/custom-goals"
import { goalPercent, goalSummary, goalTitle } from "@/lib/goals"
import { CircleRow, Skeleton, countLabel } from "./parts"

/**
 * The Profile hub (docs/app-flow.md, step 2), laid out like the mockup: identity + goals, My Circles,
 * archive summary + account. Purely presentational: the data and every action come in as props, so the
 * same screen renders from Quran.Foundation data (ProfileView) and from fixtures (design preview).
 */
export type ModalKey = "create" | "join" | "goal" | "goal-edit" | "archive" | "settings" | "edit" | "invite" | "activity"

export type ProfileScreenProps = {
  loading: boolean
  loadFailed: boolean
  name: string
  accountTag: string
  avatar?: string
  bio?: string
  /** streaks and reading activity (QF streaks + activity-days APIs); null while unavailable */
  metrics: ActivityMetrics | null
  activityLoading: boolean
  goals: Goal[]
  /** the user's own goals (not tracked; kept on this device) */
  customGoals?: CustomGoal[]
  onRemoveCustomGoal?: (id: string) => void
  rooms: Room[]
  currentRoomId: string | null
  userId: string | null
  counts: { bookmarks: number; collections: number; notes: number }
  loadPublic: (query: string) => Promise<Room[]>
  onJoin: (room: Room) => Promise<string | void>
  onInvite: (room: Room) => void
  onOpen: (modal: ModalKey, archiveTab?: ArchiveTab) => void
  onEnter: (roomId: string) => void
  onLogout: () => void
}

const card = "p-5 sm:p-7"

/** goals shown on the card; the rest open in "See all goals" */
const VISIBLE_GOALS = 2
type GoalItem = { kind: "reading"; goal: Goal } | { kind: "own"; goal: CustomGoal }

const FOOTER: FooterColumnData[] = [
  { title: "Account", links: [{ label: "My circles", href: "#circles" }, { label: "Activity", href: "#activity" }, { label: "Archive", href: "#archive" }] },
  { title: "Al-Habl", links: [{ label: "Home", href: "/" }, { label: "Our vision", href: "/#vision" },  { label: "Contact us", href: "/contact" }] },
  LEGAL_COLUMN,
]

const PLACEHOLDER_WEEK = Array.from({ length: 7 }, (_, i) => ({ key: `p${i}`, label: "", active: false }))

export function ProfileScreen(p: ProfileScreenProps) {
  const customGoals = p.customGoals ?? []
  const [allGoalsOpen, setAllGoalsOpen] = useState(false)
  const goalItems: GoalItem[] = [
    ...p.goals.map((goal): GoalItem => ({ kind: "reading", goal })),
    ...customGoals.map((goal): GoalItem => ({ kind: "own", goal })),
  ]

  const renderGoal = (item: GoalItem) =>
    item.kind === "reading" ? (
      <li key={item.goal.id || item.goal.type} className="flex min-w-0 flex-col gap-2 rounded-ds-inner bg-ds-card-nested p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="ds-title min-w-0 break-words">{goalTitle(item.goal)}</p>
          <button
            type="button"
            onClick={() => {
              setAllGoalsOpen(false)
              p.onOpen("goal-edit")
            }}
            className="ds-focus ds-caption -my-1 min-h-9 shrink-0 rounded-lg px-2 text-center font-semibold text-ds-accent-text underline underline-offset-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
          >
            Edit
          </button>
        </div>
        <ProgressBar value={goalPercent(item.goal)} label={goalTitle(item.goal)} />
        <p className="ds-caption text-ds-muted-on-card">{goalSummary(item.goal)}</p>
      </li>
    ) : (
      <li key={item.goal.id} className="flex min-w-0 items-center justify-between gap-3 rounded-ds-inner bg-ds-card-nested px-4 py-3">
        <p dir="auto" className="ds-small min-w-0 break-words font-semibold">
          {item.goal.title}
        </p>
        {p.onRemoveCustomGoal ? (
          <button
            type="button"
            onClick={() => p.onRemoveCustomGoal?.(item.goal.id)}
            aria-label={`Remove goal: ${item.goal.title}`}
            className="ds-focus inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg pointer-coarse:h-11 pointer-coarse:w-11 text-ds-muted-on-card hover:bg-ds-card hover:text-ds-text-on-card"
          >
            <CloseIcon size={16} />
          </button>
        ) : null}
      </li>
    )
  const created = p.userId ? p.rooms.filter((r) => r.created_by === p.userId) : []
  const joined = p.rooms.filter((r) => !created.includes(r))
  const joinedIds = p.rooms.map((r) => r.id)
  const week = p.metrics?.week ?? PLACEHOLDER_WEEK
  const activeDays = week.filter((d) => d.active).length

  const archiveTiles: Array<{ tab: ArchiveTab; label: string; value: number }> = [
    { tab: "bookmarks", label: "Bookmarks", value: p.counts.bookmarks },
    { tab: "collections", label: "Collections", value: p.counts.collections },
    { tab: "notes", label: "Notes", value: p.counts.notes },
  ]

  return (
    <div className="min-h-screen bg-ds-page text-ds-text">
      <div className="flex w-full flex-col gap-4 px-4 pb-16 sm:px-6 md:gap-6 lg:px-8 2xl:px-10">
        <ProfileHeader onLogout={p.onLogout} />

        <div className="pt-2 md:pt-4">
          <h1 className="ds-display-xl leading-none">Profile</h1>
          <p className="ds-body-lg mt-1 text-ds-text-muted">Your account hub</p>
        </div>

        {p.loadFailed ? (
          <p role="alert" className="ds-small rounded-ds-inner border border-ds-border-page px-4 py-3">
            We couldn&apos;t load part of your profile. Showing what we have; refresh to try again.
          </p>
        ) : null}

        {/* Identity + goals */}
        <div className="grid gap-4 md:gap-6 lg:grid-cols-12">
          <Card className={`${card} flex flex-col justify-between gap-6 lg:col-span-7`} role="region" aria-labelledby="identity-name">
            <div className="flex items-center gap-4">
              <Avatar name={p.name} src={p.avatar} size="lg" tone="gold" />
              <div className="min-w-0">
                {p.loading ? (
                  <Skeleton className="h-8 w-48" />
                ) : (
                  <h2 id="identity-name" className="ds-display-md break-words">
                    {p.name}
                  </h2>
                )}
                <p className="ds-body text-ds-muted-on-card">{p.accountTag || "Quran.com account"}</p>
                {p.bio ? <p className="ds-small mt-1 line-clamp-2 text-ds-muted-on-card">{p.bio}</p> : null}
              </div>
            </div>

            <div>
              <p className="ds-title text-ds-accent-text">Daily return</p>
              <ol className="mt-2 flex list-none gap-2" aria-label={`${activeDays} of the last 7 days active`}>
                {week.map((d) => (
                  <li
                    key={d.key}
                    className={`h-3 flex-1 rounded-full ${d.active ? "bg-ds-gold" : "bg-ds-card-nested"}`}
                  >
                    <span className="sr-only">
                      {d.label}: {d.active ? "active" : "no activity"}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Chip size="md">{p.activityLoading ? "…" : `${p.metrics?.currentStreak ?? 0} day streak`}</Chip>
              <p className="ds-body min-w-[14rem] flex-1 text-ds-muted-on-card">
                A gentle record of your recent rhythm, not a score.
                {p.metrics && p.metrics.longestStreak > 0 ? <span className="block">Longest streak: {p.metrics.longestStreak} days.</span> : null}
              </p>
            </div>
          </Card>

          <Card
            className={`${card} flex min-w-0 flex-col gap-4 pb-24 sm:pb-24 lg:col-span-5`}
            role="region"
            aria-labelledby="goals-title"
            notchPosition="bottom-right"
            notchTight
            notch={
              <Button onClick={() => p.onOpen("goal")} aria-label="Add a goal">
                + Add goal
              </Button>
            }
          >
            <h2 id="goals-title" className="ds-display-md">Your Goals</h2>
            {p.loading ? (
              <div className="flex flex-col gap-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ) : (
              <>
                <ul className="flex min-w-0 list-none flex-col gap-3">
                  {goalItems.slice(0, VISIBLE_GOALS).map(renderGoal)}
                  {goalItems.length === 0 ? <li className="ds-body text-ds-muted-on-card">No goals yet. Add one with the button below.</li> : null}
                </ul>
                {goalItems.length > VISIBLE_GOALS ? (
                  <button
                    type="button"
                    onClick={() => setAllGoalsOpen(true)}
                    className="ds-focus ds-small min-h-11 w-fit rounded-lg font-semibold text-ds-accent-text underline underline-offset-4"
                  >
                    See all goals ({goalItems.length})
                  </button>
                ) : null}
              </>
            )}
          </Card>
        </div>

        {/* Streaks & activity (QF streaks and activity-days APIs) */}
        <div id="activity" className="scroll-mt-28">
          <ActivitySummary metrics={p.metrics} loading={p.activityLoading} onOpen={() => p.onOpen("activity")} />
        </div>

        {/* My circles */}
        <Card id="circles" className={`${card} flex scroll-mt-28 flex-col gap-5`} role="region" aria-labelledby="circles-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="circles-title" className="ds-display-md">
                My Circles
              </h2>
              <p className="ds-body text-ds-muted-on-card">Your study spaces, and a place to discover new ones.</p>
            </div>
            {/* a phone gets the two actions as equal full-width rows; side by side they would not fit */}
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
              <Button size="md" block="phone" icon={<ArrowRightIcon size={18} />} iconPosition="end" onClick={() => p.onOpen("join")}>
                Join a circle
              </Button>
              <Button size="md" block="phone" icon={<ArrowRightIcon size={18} />} iconPosition="end" onClick={() => p.onOpen("create")}>
                Create a circle
              </Button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
            <Card tone="inverse" radius="md" className="flex flex-col gap-4 p-4 min-[360px]:p-5 sm:p-6">
              <div className="text-center">
                <h3 className="ds-display-sm">Joined circles</h3>
                <p className="ds-small text-ds-muted">Circles you are already part of.</p>
              </div>
              {p.loading ? (
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-[7.25rem] !rounded-ds-inner" />
                  <Skeleton className="h-[7.25rem] !rounded-ds-inner" />
                </div>
              ) : p.rooms.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-ds-inner bg-ds-ink/5 px-4 py-10 text-center">
                  <p className="ds-title">You haven&apos;t joined a circle yet</p>
                  <p className="ds-small text-ds-muted">Create your own, or find one to join.</p>
                  <Button size="md" onClick={() => p.onOpen("create")}>
                    Create a circle
                  </Button>
                </div>
              ) : (
                <ul className="ds-scroll flex max-h-[26rem] list-none flex-col gap-3 overflow-y-auto pr-3">
                  {joined.map((room) => (
                    <li key={room.id}>
                      <CircleRow room={room} action="Enter" onAction={() => p.onEnter(room.id)} active={room.id === p.currentRoomId} tile="inverse" />
                    </li>
                  ))}
                  {created.length > 0 ? (
                    <li className="ds-caption pt-1 text-center font-semibold uppercase tracking-[0.06em] text-ds-gold-700">Created by you</li>
                  ) : null}
                  {created.map((room) => (
                    <li key={room.id}>
                      <CircleRow
                        room={room}
                        action="Enter"
                        onAction={() => p.onEnter(room.id)}
                        onInvite={() => p.onInvite(room)}
                        active={room.id === p.currentRoomId}
                        tile="inverse"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card tone="nested" radius="md" className="flex flex-col gap-4 p-4 min-[360px]:p-5 sm:p-6">
              <div className="text-center">
                <h3 className="ds-display-sm">Find a circle</h3>
                <p className="ds-small text-ds-muted-on-card">Search public circles by name.</p>
              </div>
              <FindCircles loadPublic={p.loadPublic} onJoin={p.onJoin} joinedIds={joinedIds} tile="nested" maxHeight="max-h-[24rem]" />
              <div className="mt-auto flex flex-col items-center gap-2 pt-1">
                <Button size="md" icon={<ArrowRightIcon size={18} />} iconPosition="end" onClick={() => p.onOpen("join")}>
                  Join by invite link
                </Button>
                <p className="ds-small text-center text-ds-muted-on-card">
                  Private circles do not appear in search. Invite private circles via invite links.
                </p>
              </div>
            </Card>
          </div>
        </Card>

        {/* Archive summary + account */}
        <div className="grid gap-4 md:gap-6 lg:grid-cols-12">
          <Card
            id="archive"
            className={`${card} flex scroll-mt-28 flex-col gap-5 pb-24 sm:pb-24 lg:col-span-7`}
            role="region"
            aria-labelledby="archive-title"
            notchPosition="bottom-right"
            notchTight
            notch={
              <Button size="md" icon={<ArrowRightIcon size={18} />} iconPosition="end" onClick={() => p.onOpen("archive", "bookmarks")}>
                Open archive
              </Button>
            }
          >
            <h2 id="archive-title" className="ds-display-md">
              Recent Bookmarks &amp; Notes
            </h2>
            {/* a phone gets three full-width rows (label left, count right): three tiles side by side clip "Collections" */}
            <ul className="grid list-none gap-3 sm:grid-cols-3">
              {archiveTiles.map((t) => (
                <li key={t.tab}>
                  <button
                    type="button"
                    onClick={() => p.onOpen("archive", t.tab)}
                    className="ds-focus flex h-full min-h-14 w-full items-center justify-between gap-2 rounded-ds-inner bg-ds-card-nested p-4 text-left transition-colors hover:bg-ds-text-on-card/15 sm:flex-col sm:items-stretch sm:justify-start"
                  >
                    <span className="ds-title italic">{t.label}</span>
                    <span className="ds-display-md italic">{p.loading ? <Skeleton className="h-7 w-10" /> : countLabel(t.value)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card
            id="account"
            className={`${card} flex scroll-mt-28 flex-col items-center gap-5 pb-24 sm:pb-24 lg:col-span-5`}
            role="region"
            aria-labelledby="account-title"
            notchPosition="bottom-left"
            notchTight
            notch={
              <Button icon={<LogInIcon size={18} />} onClick={p.onLogout}>
                Log out
              </Button>
            }
          >
            <h2 id="account-title" className="ds-display-lg">
              Account
            </h2>
            {/* one full-width button per row on a phone; a wrapping row of pills left "Edit Profile" alone underneath */}
            <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
              <Button size="md" block="phone" onClick={() => p.onOpen("archive", "bookmarks")}>
                Archive
              </Button>
              <Button size="md" block="phone" onClick={() => p.onOpen("settings")}>
                Profile setting
              </Button>
              <Button size="md" block="phone" onClick={() => p.onOpen("edit")}>
                Edit Profile
              </Button>
            </div>
            <p className="ds-small max-w-[26rem] text-center text-ds-muted-on-card">
              Your account lives on Quran.Foundation, so your profile, streaks and saved ayahs follow you across Quran.com.
            </p>
          </Card>
        </div>
      </div>
      <Modal open={allGoalsOpen} onClose={() => setAllGoalsOpen(false)} title="Your goals" description="Everything you're working toward.">
        <ul className="mx-auto flex max-h-[60vh] w-full max-w-[34rem] list-none flex-col gap-3 overflow-y-auto pr-1 text-ds-text-on-card">
          {goalItems.map(renderGoal)}
        </ul>
      </Modal>
      <SiteFooter columns={FOOTER} />
    </div>
  )
}
