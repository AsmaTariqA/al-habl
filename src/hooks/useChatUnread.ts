"use client";

import { useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { session } from "@/lib/session";

/**
 * Unread chat messages for the circle the user is in, shown as a badge on the Chat nav item.
 *
 * "Read" is a per-circle timestamp in localStorage, advanced by the chat screen via `markChatRead`
 * when the newest message is actually in view. Messages from you never count.
 *
 * The sidebar and the top bar both call `useChatUnread`, so the subscription is one shared store:
 * the first subscriber opens a single Realtime channel, the last one closes it. (Two components
 * asking Supabase for the same channel topic would make the second `.on()` throw.)
 */
const READ_EVENT = "alhabl:chat-read";
const readKey = (roomId: string) => `alhabl:chat-read:${roomId}`;

/** Advances the read marker (never backwards). Pass the newest message's `created_at`. */
export function markChatRead(roomId: string, upTo: string) {
  if (typeof window === "undefined") return;
  const previous = window.localStorage.getItem(readKey(roomId));
  if (previous && Date.parse(previous) >= Date.parse(upTo)) return;
  window.localStorage.setItem(readKey(roomId), upTo);
  window.dispatchEvent(new Event(READ_EVENT));
}

/* ------------------------------ shared store ------------------------------ */

const listeners = new Set<() => void>();
let count = 0;
let stop: (() => void) | null = null;
let channelSeq = 0;

function setCount(next: number) {
  if (next === count) return;
  count = next;
  for (const listener of listeners) listener();
}

function start() {
  const roomId = session.getRoomId();
  const userId = session.getUserId();
  if (!roomId || !userId) return () => undefined;

  let active = true;

  const refresh = async () => {
    let readAt = window.localStorage.getItem(readKey(roomId));
    if (!readAt) {
      // First visit on this device: existing history is not "unread".
      readAt = new Date().toISOString();
      window.localStorage.setItem(readKey(roomId), readAt);
    }
    const { count: unread, error } = await supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("room_id", roomId)
      .neq("user_id", userId)
      .gt("created_at", readAt);
    if (active && !error) setCount(unread ?? 0);
  };

  void refresh();

  // A unique topic each time: removeChannel is asynchronous, so reusing a topic right after
  // teardown (React strict mode, fast navigation) could hand back the dying channel.
  const channel: RealtimeChannel = supabase
    .channel(`unread-${roomId}-${++channelSeq}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` },
      () => void refresh(),
    )
    .subscribe();

  const onRead = () => void refresh();
  window.addEventListener(READ_EVENT, onRead);
  window.addEventListener("storage", onRead);

  return () => {
    active = false;
    window.removeEventListener(READ_EVENT, onRead);
    window.removeEventListener("storage", onRead);
    void supabase.removeChannel(channel);
    setCount(0);
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) stop = start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stop?.();
      stop = null;
    }
  };
}

export function useChatUnread(): number {
  return useSyncExternalStore(
    subscribe,
    () => count,
    () => 0,
  );
}
