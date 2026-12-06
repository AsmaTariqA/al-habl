"use client"

import { useState } from "react"
import { Avatar, Button, Input, LogInIcon, Modal, Textarea, cn } from "@/components/ui"
import { useTheme } from "@/components/theme/ThemeProvider"
import { FieldLabel, FormError, ModalPanel } from "../parts"

/**
 * Account dialogs: "Profile setting" (appearance, account, session) and "Edit Profile" (QF users API: first and last
 * name, country, bio, remove photo). Username, e-mail and a new photo are managed on Quran.com.
 */
export const QURAN_PROFILE_URL = "https://quran.com/profile"

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-ds-inner bg-ds-text-on-card/10 p-4 sm:p-5">
      <h3 className="ds-display-sm">{title}</h3>
      {children}
    </section>
  )
}

export function SettingsModal({
  open,
  onClose,
  name,
  accountTag,
  onLogout,
}: {
  open: boolean
  onClose: () => void
  name: string
  accountTag: string
  onLogout: () => void
}) {
  const { theme, toggleTheme } = useTheme()
  return (
    <Modal open={open} onClose={onClose} title="Profile setting" description="Appearance and your account.">
      <ModalPanel className="flex flex-col gap-4 p-4 sm:p-6">
        <Section title="Appearance">
          <div role="radiogroup" aria-label="Theme" className="flex gap-2">
            {(["light", "dark"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={theme === t}
                onClick={() => theme !== t && toggleTheme()}
                className={cn(
                  "ds-focus min-h-11 flex-1 rounded-full text-sm font-semibold capitalize transition-colors",
                  theme === t ? "bg-ds-gold text-ds-ink" : "bg-ds-white text-ds-ink hover:bg-ds-paper"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </Section>

        <Section title="Account">
          <p className="ds-body">
            Signed in as <strong>{name}</strong>
            {accountTag ? <span className="text-ds-muted-on-card"> · {accountTag}</span> : null}
          </p>
          <p className="ds-small text-ds-muted-on-card">
            Al-Habl signs you in with Quran.Foundation. Your bookmarks, notes and streaks live in that account, so they follow you
            everywhere you use Quran.com.
          </p>
          <Button href={QURAN_PROFILE_URL} target="_blank" rel="noopener noreferrer" variant="outline" size="md" className="w-fit">
            Manage on Quran.com
          </Button>
        </Section>

        <Section title="Session">
          <Button size="md" icon={<LogInIcon size={18} />} onClick={onLogout} className="w-fit">
            Log out
          </Button>
        </Section>
      </ModalPanel>
    </Modal>
  )
}

export type EditableProfile = {
  firstName: string
  lastName: string
  bio: string
  country: string
  avatar?: string
  /** read-only */
  handle?: string
  email?: string
}

export type ProfileChanges = { firstName: string; lastName: string; bio: string; country: string; removeAvatar: boolean }

function EditProfileForm({
  profile,
  onClose,
  onSave,
}: {
  profile: EditableProfile
  onClose: () => void
  onSave: (changes: ProfileChanges) => Promise<void>
}) {
  const [firstName, setFirstName] = useState(profile.firstName)
  const [lastName, setLastName] = useState(profile.lastName)
  const [bio, setBio] = useState(profile.bio)
  const [country, setCountry] = useState(profile.country)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const shownName = [firstName, lastName].filter((x) => x.trim()).join(" ") || profile.handle || "Member"

  async function save() {
    if (!firstName.trim() && !lastName.trim()) return setError("Add at least a first or last name.")
    setBusy(true)
    setError(null)
    try {
      await onSave({ firstName, lastName, bio, country, removeAvatar })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't save your profile. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <ModalPanel
        notchPosition="bottom-right"
        notchTight
        notch={
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </Button>
        }
        className="flex flex-col gap-4 p-5 pb-24 sm:p-7 sm:pb-24"
      >
        <div className="flex items-center gap-4">
          <Avatar name={shownName} src={removeAvatar ? undefined : profile.avatar} size="lg" tone="gold" />
          <div className="min-w-0">
            <p className="ds-display-sm break-words">{shownName}</p>
            {profile.handle ? <p className="ds-small text-ds-muted-on-card">@{profile.handle}</p> : null}
            {profile.email ? <p className="ds-caption break-all text-ds-muted-on-card">{profile.email}</p> : null}
            {profile.avatar ? (
              <button
                type="button"
                aria-pressed={removeAvatar}
                onClick={() => setRemoveAvatar((v) => !v)}
                className="ds-focus ds-small mt-1 min-h-11 rounded-full font-semibold underline underline-offset-4"
              >
                {removeAvatar ? "Keep my photo" : "Remove photo"}
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="profile-first">First name</FieldLabel>
            <Input id="profile-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={40} autoComplete="given-name" />
          </div>
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="profile-last">Last name</FieldLabel>
            <Input id="profile-last" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={40} autoComplete="family-name" />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor="profile-country">Country</FieldLabel>
          <Input id="profile-country" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={60} autoComplete="country-name" />
        </div>
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor="profile-bio">Bio</FieldLabel>
          <Textarea id="profile-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={240} placeholder="A line about you" />
        </div>
        <p className="ds-caption text-center text-ds-muted-on-card">
          These details are saved to your Quran.Foundation profile, so they update across Quran.com and Quran Reflect too. To change your username
          or photo, use <a className="underline underline-offset-2" href={QURAN_PROFILE_URL} target="_blank" rel="noopener noreferrer">Quran.com</a>.
        </p>
        <FormError>{error}</FormError>
      </ModalPanel>
    </form>
  )
}

export function EditProfileModal({
  open,
  onClose,
  profile,
  onSave,
}: {
  open: boolean
  onClose: () => void
  profile: EditableProfile
  onSave: (changes: ProfileChanges) => Promise<void>
}) {
  return (
    <Modal open={open} onClose={onClose} title="Edit Profile" description="Your name, country and bio on Quran.Foundation.">
      {/* mounted only while open, so every opening starts from the saved profile */}
      {open ? <EditProfileForm profile={profile} onClose={onClose} onSave={onSave} /> : null}
    </Modal>
  )
}
