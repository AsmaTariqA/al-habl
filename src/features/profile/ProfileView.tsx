"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useState, useSyncExternalStore } from "react"
import { useQfActivityQuery } from "@/hooks/qf/useQfActivity"
import { useQfGoalsQuery } from "@/hooks/qf/useQfGoals"
import { useQfProfileQuery } from "@/hooks/qf/useQfProfile"
import { useQfStreaksQuery } from "@/hooks/qf/useQfStreaks"
import { buildActivityMetrics } from "@/lib/activity-metrics"
import { createCircle, enterCircle, inviteByEmail, joinByInvite, joinFromSearch, loadInviteLink } from "@/lib/circle-client"
import { getClientAccessToken } from "@/lib/client-access"
import {
  createCollection,
  createGoal,
  deleteGoal,
  getGoalEstimate,
  getPublicCircles,
  localDateKey,
  searchRooms,
  updateGoal,
  updateUserProfile,
  type GoalInput,
} from "@/lib/qf-api"
import { qfProfileExtrasQueryFn, type ProfileExtrasResult } from "@/lib/qf/queryFns"
import { qfKeys } from "@/lib/qf/queryKeys"
import { session } from "@/lib/session"
import type { Room, UserProfile } from "@/types/circle"
import { EditProfileModal, SettingsModal, type ProfileChanges } from "./modals/AccountModals"
import { ActivityModal } from "./modals/ActivityModal"
import { ArchiveModal, type ArchiveTab } from "./modals/ArchiveModal"
import { CreateCircleModal } from "./modals/CreateCircleModal"
import { useCustomGoals } from "@/lib/custom-goals"
import { GoalModal } from "./modals/GoalModal"
import { InvitePeopleModal } from "./modals/InvitePeopleModal"
import { JoinCircleModal } from "./modals/JoinCircleModal"
import { ProfileScreen, type ModalKey } from "./ProfileScreen"

/**
 * Profile hub wired to Quran.Foundation: profile, streaks, activity days, goals, rooms, bookmarks,
 * collections and notes come from the QF user/auth APIs through the shared TanStack queries; circles are
 * created and joined through the app's own /api/circle routes.
 */

const EMPTY_EXTRAS: ProfileExtrasResult = {
  bookmarks: [],
  collections: [],
  notes: [],
  rooms: [],
  totalReflections: 0,
  monthlyReflections: 0,
}

/** Browser-only values (read through useSyncExternalStore, so the server render and hydration agree). */
const noSubscribe = () => () => {}
const useBrowserValue = (read: () => string | null) => useSyncExternalStore(noSubscribe, read, () => null)

export function ProfileView() {
  const queryClient = useQueryClient()
  const profileQ = useQfProfileQuery()
  const streakQ = useQfStreaksQuery()
  const goalsQ = useQfGoalsQuery()
  const activityQ = useQfActivityQuery()
  const extrasQ = useQuery({ queryKey: qfKeys.profileExtras(), queryFn: qfProfileExtrasQueryFn, staleTime: 90_000 })

  const [modal, setModal] = useState<ModalKey | null>(null)
  const [archiveTab, setArchiveTab] = useState<ArchiveTab>("bookmarks")
  const [inviteRoom, setInviteRoom] = useState<Room | null>(null)

  const todayKey = useBrowserValue(() => localDateKey(new Date()))
  const userId = useBrowserValue(() => session.getUserId())
  const currentRoomId = useBrowserValue(() => session.getRoomId())
  const custom = useCustomGoals(userId)

  const extras = extrasQ.data ?? EMPTY_EXTRAS
  const profile = profileQ.data ?? null
  const goals = goalsQ.data ?? []
  const name = profile?.full_name || profile?.username || "Quran Circle Member"
  const accountTag = profile?.email ?? profile?.quran_account_tag ?? ""

  // streaks (QF streaks API) and reading days (QF activity-days API) become the profile's metrics
  const streakData = streakQ.data
  const activityData = activityQ.data
  const metrics = todayKey
    ? buildActivityMetrics({
        todayKey,
        stats: activityData ?? [],
        streaks: streakData?.history ?? [],
        currentStreak: streakData?.current ?? 0,
        longestStreak: streakData?.longest ?? 0,
      })
    : null

  /* ── circles (Quran.Foundation rooms) ── */
  const loadPublic = useCallback(async (query: string): Promise<Room[]> => {
    const token = await getClientAccessToken()
    if (!token) return []
    const rooms = query ? await searchRooms(token, query) : await getPublicCircles(token)
    return (rooms ?? []).filter((r) => r.is_public !== false)
  }, [])

  const refreshProfile = () => queryClient.invalidateQueries({ queryKey: qfKeys.profileExtras() })

  /** "Join" on a search result: public circles open at once, closed circles answer with a note. */
  async function joinAndEnter(room: Room): Promise<string | void> {
    const token = await getClientAccessToken()
    if (!token) throw new Error("Please sign in again to join a circle.")
    const outcome = await joinFromSearch(token, room)
    if (outcome.message) return outcome.message
    enterCircle(outcome.roomId)
  }

  async function joinWithInvite(input: string): Promise<string | void> {
    const token = await getClientAccessToken()
    if (!token) throw new Error("Please sign in again to join a circle.")
    const outcome = await joinByInvite(token, input)
    if (outcome.message) return outcome.message
    enterCircle(outcome.roomId)
  }

  /* ── inviting people (QF rooms API) ── */
  const loadLink = useCallback(async (room: Room) => {
    const token = await getClientAccessToken()
    return token ? loadInviteLink(token, room) : null
  }, [])

  async function inviteEmails(room: Room, emails: string[]) {
    const token = await getClientAccessToken()
    if (!token) throw new Error("Please sign in again to invite people.")
    await inviteByEmail(token, room.id, emails)
  }

  /* ── goals (QF goals API: one Quran goal, created once and edited after) ── */
  function updateExtras(update: (old: ProfileExtrasResult) => ProfileExtrasResult) {
    queryClient.setQueryData<ProfileExtrasResult | null>(qfKeys.profileExtras(), (old) => update(old ?? EMPTY_EXTRAS))
  }

  async function saveGoal(input: GoalInput) {
    const token = await getClientAccessToken()
    if (!token) throw new Error("Please sign in again to save a goal.")
    const existing = goals[0]
    const result = existing ? await updateGoal(token, existing.id, input) : await createGoal(token, input)
    if (!result.ok) throw new Error(result.message)
    await queryClient.invalidateQueries({ queryKey: qfKeys.goals() })
  }

  async function removeGoal() {
    const token = await getClientAccessToken()
    const existing = goals[0]
    if (!token || !existing) throw new Error("Please sign in again to remove your goal.")
    const result = await deleteGoal(token, existing.id)
    if (!result.ok) throw new Error(result.message)
    queryClient.setQueryData(qfKeys.goals(), [])
    await queryClient.invalidateQueries({ queryKey: qfKeys.goals() })
  }

  const loadEstimate = useCallback(async (input: GoalInput) => {
    const token = await getClientAccessToken()
    return token ? getGoalEstimate(token, input) : []
  }, [])

  /* ── profile (QF users API: PUT /users/profile) ── */
  async function saveProfile(changes: ProfileChanges) {
    const token = await getClientAccessToken()
    if (!token) throw new Error("Please sign in again to edit your profile.")
    const { profile: updated, error } = await updateUserProfile(token, changes)
    if (error) {
      throw new Error(
        error.status === 401 || error.status === 403
          ? "Your session has expired. Please sign in again."
          : "Quran.Foundation couldn't save your profile. Please try again."
      )
    }
    // the update response may leave out what QF only returns with qdc=true (the connected e-mail): keep it
    if (updated) {
      queryClient.setQueryData<UserProfile | null>(qfKeys.profile(), (old) => ({
        ...updated,
        email: updated.email ?? old?.email,
        quran_account_tag: updated.quran_account_tag ?? old?.quran_account_tag,
        avatar: changes.removeAvatar ? undefined : updated.avatar ?? old?.avatar,
      }))
    }
    await queryClient.invalidateQueries({ queryKey: qfKeys.profile() })
  }

  /* ── collections ── */
  async function addCollection(collectionName: string) {
    const token = await getClientAccessToken()
    if (!token) throw new Error("Please sign in again to create a collection.")
    const collection = await createCollection(token, collectionName)
    if (!collection) throw new Error("We couldn't create that collection. Please try again.")
    updateExtras((old) => ({ ...old, collections: [collection, ...old.collections] }))
  }

  async function logout() {
    if (!window.confirm("Log out of Al-Habl?")) return
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {})
    queryClient.removeQueries({ queryKey: ["qf"] })
    localStorage.clear()
    window.location.href = "/auth/login"
  }

  const open = (key: ModalKey, tab?: ArchiveTab) => {
    if (tab) setArchiveTab(tab)
    setModal(key)
  }
  const close = () => setModal(null)

  return (
    <>
      <ProfileScreen
        loading={profileQ.isPending || extrasQ.isPending || goalsQ.isPending}
        loadFailed={profileQ.isError || streakQ.isError || extrasQ.isError}
        name={name}
        accountTag={accountTag}
        avatar={profile?.avatar}
        bio={profile?.bio}
        metrics={metrics}
        activityLoading={streakQ.isPending || activityQ.isPending || !todayKey}
        goals={goals}
        customGoals={custom.goals}
        onRemoveCustomGoal={custom.remove}
        rooms={extras.rooms}
        currentRoomId={currentRoomId}
        userId={userId}
        counts={{ bookmarks: extras.bookmarks.length, collections: extras.collections.length, notes: extras.notes.length }}
        loadPublic={loadPublic}
        onJoin={joinAndEnter}
        onInvite={(room) => {
          setInviteRoom(room)
          setModal("invite")
        }}
        onOpen={open}
        onEnter={enterCircle}
        onLogout={() => void logout()}
      />

      <CreateCircleModal
        open={modal === "create"}
        onClose={close}
        onCreate={async (input) => {
          const result = await createCircle(input)
          void refreshProfile()
          return result
        }}
        onEnter={enterCircle}
        loadLink={loadLink}
        onInviteEmails={inviteEmails}
      />
      <InvitePeopleModal open={modal === "invite"} onClose={close} room={inviteRoom} loadLink={loadLink} onInviteEmails={inviteEmails} />
      <JoinCircleModal
        open={modal === "join"}
        onClose={close}
        loadPublic={loadPublic}
        onJoin={joinAndEnter}
        onJoinInvite={joinWithInvite}
        joinedIds={extras.rooms.map((r) => r.id)}
      />
      <ActivityModal open={modal === "activity"} onClose={close} metrics={metrics} />
      <GoalModal
        open={modal === "goal" || modal === "goal-edit"}
        onClose={close}
        goal={modal === "goal-edit" ? (goals[0] ?? null) : null}
        hasReadingGoal={goals.length > 0}
        onSave={saveGoal}
        onAddCustom={custom.add}
        onDelete={removeGoal}
        loadEstimate={loadEstimate}
      />
      <ArchiveModal
        open={modal === "archive"}
        onClose={close}
        tab={archiveTab}
        onTab={setArchiveTab}
        bookmarks={extras.bookmarks}
        collections={extras.collections}
        notes={extras.notes}
        onCreateCollection={addCollection}
      />
      <SettingsModal open={modal === "settings"} onClose={close} name={name} accountTag={accountTag} onLogout={() => void logout()} />
      <EditProfileModal
        open={modal === "edit"}
        onClose={close}
        onSave={saveProfile}
        profile={{
          firstName: profile?.first_name ?? "",
          lastName: profile?.last_name ?? "",
          bio: profile?.bio ?? "",
          country: profile?.country ?? "",
          avatar: profile?.avatar,
          handle: profile?.handle,
          email: profile?.email,
        }}
      />
    </>
  )
}
