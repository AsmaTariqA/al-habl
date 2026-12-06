"use client"

import { useEffect, useRef, useState } from "react"
import { IconButton, Input, SearchIcon, cn } from "@/components/ui"
import type { Room } from "@/types/circle"
import { CircleRow, FormError, Skeleton } from "./parts"

/**
 * Search box + list of public circles (Quran.Foundation rooms), shared by the Profile page tile and the
 * "Join a study circle" dialog. `loadPublic("")` is the default list; the search is debounced.
 */
export function FindCircles({
  loadPublic,
  onJoin,
  joinedIds,
  tile,
  framed = false,
  maxHeight = "max-h-[22rem]",
}: {
  loadPublic: (query: string) => Promise<Room[]>
  /** joins (if needed) and opens the circle; may answer with a note instead (e.g. "Request sent") */
  onJoin: (room: Room) => Promise<string | void>
  joinedIds: string[]
  /** the surface the rows sit on (decides the pre-hydration notch fill) */
  tile: "inverse" | "nested"
  /** wrap the list in a paper container (dialog) instead of letting rows sit on the tile */
  framed?: boolean
  maxHeight?: string
}) {
  const [query, setQuery] = useState("")
  const [rooms, setRooms] = useState<Room[] | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [joiningId, setJoiningId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const latest = useRef(0)

  useEffect(() => {
    const ticket = ++latest.current
    const timer = window.setTimeout(
      async () => {
        setRooms(null)
        setListError(null)
        try {
          const result = await loadPublic(query.trim())
          if (ticket === latest.current) setRooms(result)
        } catch {
          if (ticket === latest.current) {
            setRooms([])
            setListError("We couldn't load circles right now.")
          }
        }
      },
      query ? 350 : 0
    )
    return () => window.clearTimeout(timer)
  }, [query, loadPublic])

  async function act(room: Room) {
    setJoiningId(room.id)
    setError(null)
    setNotice(null)
    try {
      const note = await onJoin(room)
      if (note) {
        setNotice(note)
        setJoiningId(null)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't join that circle.")
      setJoiningId(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <Input
          tone={framed ? "gold" : "dark"}
          aria-label="Search circles by name"
          placeholder="Search circles by name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          action={
            <IconButton type="submit" label="Search" variant="paper" size="md">
              <SearchIcon size={20} />
            </IconButton>
          }
        />
      </form>

      {!framed ? <p className="ds-caption font-semibold uppercase tracking-[0.06em] text-ds-accent-text">{query ? "Results" : "Public circles"}</p> : null}

      <ul
        aria-live="polite"
        className={cn(
          "flex list-none flex-col gap-3 overflow-y-auto",
          maxHeight,
          framed && "rounded-ds-inner bg-ds-inverse p-3 text-ds-ink"
        )}
      >
        {rooms === null ? (
          [0, 1].map((i) => (
            <li key={i}>
              <Skeleton className="h-[7.25rem] !rounded-ds-inner" />
            </li>
          ))
        ) : rooms.length === 0 ? (
          <li className={cn("ds-body px-3 py-8 text-center", !framed && "text-ds-muted-on-card")}>
            {listError ?? (query ? `No public circles match “${query.trim()}”.` : "No public circles to show yet. Try searching by name.")}
          </li>
        ) : (
          rooms.map((room) => {
            const already = joinedIds.includes(room.id)
            return (
              <li key={room.id}>
                <CircleRow
                  room={room}
                  action={already ? "Enter" : room.privacy === "closed" ? "Request" : "Join"}
                  onAction={() => void act(room)}
                  busy={joiningId === room.id}
                  tile={framed ? "inverse" : tile}
                />
              </li>
            )
          })
        )}
      </ul>
      {notice ? (
        <p role="status" className="ds-small rounded-ds-inner bg-ds-gold/15 px-4 py-3 font-semibold text-ds-accent-text">
          {notice}
        </p>
      ) : null}
      <FormError>{error}</FormError>
    </div>
  )
}
