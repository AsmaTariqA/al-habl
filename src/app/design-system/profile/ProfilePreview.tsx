"use client"

import { useSearchParams } from "next/navigation"
import { useState } from "react"
import { MobileTabBar } from "@/components/layout/MobileTabBar"
import { EditProfileModal, SettingsModal } from "@/features/profile/modals/AccountModals"
import { ActivityModal } from "@/features/profile/modals/ActivityModal"
import { ArchiveModal, type ArchiveTab } from "@/features/profile/modals/ArchiveModal"
import { CreateCircleModal } from "@/features/profile/modals/CreateCircleModal"
import { GoalModal } from "@/features/profile/modals/GoalModal"
import { JoinCircleModal } from "@/features/profile/modals/JoinCircleModal"
import { InvitePeopleModal } from "@/features/profile/modals/InvitePeopleModal"
import { ProfileScreen, type ModalKey } from "@/features/profile/ProfileScreen"
import { buildActivityMetrics } from "@/lib/activity-metrics"
import type { ActivityStat, StreakRecord } from "@/types/circle"
import type { Goal, Room } from "@/types/circle"

/** Fixture-driven Profile (temporary, like the rest of /design-system): lets every state be reviewed without a Quran.Foundation login. */
const ME = "user-1"
const room = (id: string, name: string, members: number, isPublic: boolean, by = "someone-else", privacy: Room["privacy"] = isPublic ? "public" : "private"): Room => ({
  id,
  name,
  member_count: members,
  created_by: by,
  created_at: "2026-09-01T00:00:00Z",
  is_public: isPublic,
  privacy,
  invite_code: id,
})

const ROOMS = [room("r1", "Juz 3 Study", 8, false), room("r2", "Juz 3 Study", 8, true), room("r3", "Juz 3 Study", 8, false, ME)]
/** 12 weeks of plausible reading for the preview (fixed "today", deterministic pattern). */
const TODAY = "2026-10-16"
const STATS: ActivityStat[] = Array.from({ length: 84 }, (_, i) => {
  const d = new Date(2026, 9, 16 - i)
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  const pattern = (i * 7 + 3) % 5
  if (i > 40 && pattern === 0) return { date, seconds: 0, pages: 0, verses: 0 }
  const seconds = [0, 240, 600, 1080, 1500][pattern] || 420
  return { date, seconds, pages: Math.round((seconds / 300) * 10) / 10, verses: Math.round(seconds / 18) }
}).filter((s) => s.seconds > 0)
const STREAKS: StreakRecord[] = [
  { id: "s1", start_date: "2026-10-05", end_date: "2026-10-16", days: 12, status: "ACTIVE" },
  { id: "s2", start_date: "2026-09-02", end_date: "2026-09-21", days: 20, status: "BROKEN" },
  { id: "s3", start_date: "2026-08-14", end_date: "2026-08-20", days: 7, status: "BROKEN" },
]
const GOALS: Goal[] = [{ id: "g1", type: "QURAN_TIME", progress: 0.6, read: 12, target: 20, unit: "min", ranges: [] }]
const PUBLIC = [room("p1", "Surah rehmaan", 4, true), room("p2", "Morning Tadabbur", 8, true)]

const loadPublic = async (q: string) => PUBLIC.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))

export function ProfilePreview() {
  const params = useSearchParams()
  const start = (params.get("modal") as ModalKey | null) ?? null
  const empty = params.get("state") === "empty"
  const [modal, setModal] = useState<ModalKey | null>(start)
  const [tab, setTab] = useState<ArchiveTab>((params.get("tab") as ArchiveTab | null) ?? "bookmarks")
  const close = () => setModal(null)
  const noop = async () => {}
  const goals = empty ? [] : GOALS
  const metrics = buildActivityMetrics({
    todayKey: TODAY,
    stats: empty ? [] : STATS,
    streaks: empty ? [] : STREAKS,
    currentStreak: empty ? 0 : 12,
    longestStreak: empty ? 0 : 20,
  })
  const fakeLink = async () => "https://al-habl.app/invite/juz-3-study-k3x9/9f2c1a7e44b0"

  return (
    <>
      <MobileTabBar current="/profile" />
      <ProfileScreen
        loading={false}
        loadFailed={false}
        name="Asma Tariq"
        accountTag="Quran.com account"
        metrics={metrics}
        activityLoading={false}
        goals={goals}
        rooms={empty ? [] : ROOMS}
        currentRoomId="r2"
        userId={ME}
        counts={empty ? { bookmarks: 0, collections: 0, notes: 0 } : { bookmarks: 13, collections: 9, notes: 20 }}
        loadPublic={loadPublic}
        onJoin={noop}
        onInvite={() => setModal("invite")}
        onOpen={(m, t) => {
          if (t) setTab(t)
          setModal(m)
        }}
        onEnter={() => {}}
        onLogout={() => {}}
      />
      <CreateCircleModal
        open={modal === "create"}
        onClose={close}
        onCreate={async (input) => ({ room: room("new", input.name, 1, input.privacy === "public", ME, input.privacy), inviteCode: "morning-brothers-m2x9" })}
        onEnter={() => {}}
        loadLink={fakeLink}
        onInviteEmails={noop}
      />
      <InvitePeopleModal open={modal === "invite"} onClose={close} room={ROOMS[2]} loadLink={fakeLink} onInviteEmails={noop} />
      <JoinCircleModal
        open={modal === "join"}
        onClose={close}
        loadPublic={loadPublic}
        onJoin={noop}
        onJoinInvite={noop}
        joinedIds={[]}
      />
      <ActivityModal open={modal === "activity"} onClose={close} metrics={metrics} />
      <GoalModal
        open={modal === "goal" || modal === "goal-edit"}
        onClose={close}
        goal={modal === "goal-edit" ? (goals[0] ?? null) : null}
        hasReadingGoal={goals.length > 0}
        onAddCustom={() => undefined}
        onSave={noop}
        onDelete={noop}
        loadEstimate={async () => [
          { date: "2026-10-19T00:00:00Z", amount: "1:1-1:7" },
          { date: "2026-10-20T00:00:00Z", amount: "2:1-2:5" },
          { date: "2026-10-21T00:00:00Z", amount: "2:6-2:10" },
        ]}
      />
      <ArchiveModal
        open={modal === "archive"}
        onClose={close}
        tab={tab}
        onTab={setTab}
        bookmarks={[
          { id: "b1", verse_key: "3:103", created_at: "2026-10-10T00:00:00Z" },
          { id: "b2", verse_key: "2:255", created_at: "2026-10-08T00:00:00Z" },
        ]}
        collections={[{ id: "c1", name: "Ayahs of patience", verse_count: 5, created_at: "2026-10-01T00:00:00Z" }]}
        notes={[{ id: "n1", verse_key: "3:103", body: "Holding the rope together means holding each other, not only the book.", created_at: "2026-10-11T00:00:00Z" }]}
        onCreateCollection={noop}
      />
      <SettingsModal open={modal === "settings"} onClose={close} name="Asma Tariq" accountTag="Quran.com account" onLogout={() => {}} />
      <EditProfileModal
        open={modal === "edit"}
        onClose={close}
        onSave={noop}
        profile={{ firstName: "Asma", lastName: "Tariq", bio: "Studying one ayah at a time.", country: "Pakistan", handle: "asmatariq", email: "asma@example.com" }}
      />
    </>
  )
}
