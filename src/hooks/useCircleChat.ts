"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { qfKeys } from "@/lib/qf/queryKeys";
import { qfMembersQueryFn, qfProfileQueryFn } from "@/lib/qf/queryFns";
import { session } from "@/lib/session";
import type { RoomMember, UserProfile } from "@/types/circle";

export type ChatMessage = {
  id: string;
  room_id: string;
  user_id: string;
  username: string;
  body: string;
  created_at: string;
  lens: string | null;
  /** id of the message this one answers, if any. */
  reply_to: string | null;
  /** Set when the author edited the body. */
  edited_at: string | null;
};

export type ChatReaction = {
  message_id: string;
  user_id: string;
  emoji: string;
};

export type ChatConnection =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline";

type ChannelStatus = "connecting" | "connected" | "reconnecting";

export const REACTION_EMOJIS = ["🤲", "❤️", "👍", "✨", "🌙"] as const;
export const MESSAGE_MIN = 2;
export const MESSAGE_MAX = 500;

const EMPTY_MEMBERS: RoomMember[] = [];
const EMPTY_REACTIONS: Record<string, ChatReaction[]> = {};
const TYPING_EXPIRY_MS = 5000;
const UNIQUE_VIOLATION = "23505";

/* ----------------------------- row helpers ----------------------------- */

function asId(value: unknown): string | null {
  return typeof value === "string" || typeof value === "number" ? String(value) : null;
}

/** Validates an unknown row from Supabase and normalises it. Returns null if it isn't a message. */
function toChatMessage(value: unknown): ChatMessage | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  const id = asId(row.id);
  if (
    id === null ||
    typeof row.room_id !== "string" ||
    typeof row.user_id !== "string" ||
    typeof row.body !== "string" ||
    typeof row.created_at !== "string"
  ) {
    return null;
  }
  return {
    id,
    room_id: row.room_id,
    user_id: row.user_id,
    username: typeof row.username === "string" ? row.username : "",
    body: row.body,
    created_at: row.created_at,
    lens: typeof row.lens === "string" ? row.lens : null,
    reply_to: asId(row.reply_to),
    edited_at: typeof row.edited_at === "string" ? row.edited_at : null,
  };
}

function toChatMessages(rows: unknown): ChatMessage[] {
  if (!Array.isArray(rows)) return [];
  const messages: ChatMessage[] = [];
  for (const row of rows) {
    const message = toChatMessage(row);
    if (message) messages.push(message);
  }
  return messages;
}

function toReaction(value: unknown): ChatReaction | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  const messageId = asId(row.message_id);
  const userId = asId(row.user_id);
  if (messageId === null || userId === null || typeof row.emoji !== "string") return null;
  return { message_id: messageId, user_id: userId, emoji: row.emoji };
}

function toReactions(rows: unknown): ChatReaction[] {
  if (!Array.isArray(rows)) return [];
  const reactions: ChatReaction[] = [];
  for (const row of rows) {
    const reaction = toReaction(row);
    if (reaction) reactions.push(reaction);
  }
  return reactions;
}

const reactionKey = (r: ChatReaction) => `${r.message_id}\u0000${r.user_id}\u0000${r.emoji}`;

function addReaction(current: ChatReaction[], reaction: ChatReaction) {
  const key = reactionKey(reaction);
  return current.some((entry) => reactionKey(entry) === key) ? current : [...current, reaction];
}

function removeReaction(current: ChatReaction[], reaction: ChatReaction) {
  const key = reactionKey(reaction);
  return current.some((entry) => reactionKey(entry) === key)
    ? current.filter((entry) => reactionKey(entry) !== key)
    : current;
}

function byCreatedAt(a: ChatMessage, b: ChatMessage) {
  const delta = Date.parse(a.created_at) - Date.parse(b.created_at);
  if (delta !== 0 && !Number.isNaN(delta)) return delta;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Merges by id (incoming wins), so the sender's own insert and its realtime echo collapse to one row. */
function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  if (incoming.length === 0) return current;
  const byId = new Map<string, ChatMessage>();
  for (const message of current) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort(byCreatedAt);
}

function needsUsername(message: ChatMessage) {
  return (
    !message.username ||
    message.username === "You" ||
    message.username === "Anonymous" ||
    message.username === message.user_id
  );
}

function withResolvedAuthor(
  message: ChatMessage,
  members: RoomMember[],
  profile: UserProfile | null,
  currentUserId: string | null,
): ChatMessage {
  if (!needsUsername(message)) return message;
  const member = members.find((entry) => entry.user_id === message.user_id);
  const fromProfile =
    currentUserId && message.user_id === currentUserId ? profile?.username : undefined;
  const username = member?.username ?? fromProfile ?? message.username ?? "Member";
  return { ...message, username: username || "Member" };
}

function parseTypingPayload(payload: unknown): { userId: string; isTyping: boolean } | null {
  if (typeof payload !== "object" || payload === null) return null;
  const { userId, isTyping } = payload as Record<string, unknown>;
  if (typeof userId !== "string" || typeof isTyping !== "boolean") return null;
  return { userId, isTyping };
}

/* ------------------------------ online state ------------------------------ */

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/* --------------------------------- hook --------------------------------- */

/**
 * Realtime chat for one circle (`roomId`).
 *
 * - Postgres Changes on `messages` (INSERT / UPDATE / DELETE) and `message_reactions`, filtered by
 *   `room_id`, is the authoritative stream. Broadcast carries typing; Presence carries who is online.
 * - The channel is subscribed first and the initial load runs once it is SUBSCRIBED, so nothing can
 *   slip between "fetch" and "subscribe". Every later SUBSCRIBED (a reconnect) backfills rows newer
 *   than the last one seen and reloads reactions, as does the tab becoming visible or going online.
 * - State is keyed by room id, so switching circles never shows the previous circle's data.
 * - Reactions, replies and edits need `20261206010000_chat_replies_reactions_edits.sql`. Without it
 *   plain messaging keeps working and those actions report an error.
 */
export function useCircleChat(roomId: string | null) {
  const queryClient = useQueryClient();
  const userId = useMemo(() => session.getUserId(), []);
  const enabled = Boolean(roomId);

  const [store, setStore] = useState<{ roomId: string | null; items: ChatMessage[] }>({
    roomId: null,
    items: [],
  });
  const [reactionStore, setReactionStore] = useState<{ roomId: string | null; items: ChatReaction[] }>({
    roomId: null,
    items: [],
  });
  const [syncedRoomId, setSyncedRoomId] = useState<string | null>(null);
  const [channelState, setChannelState] = useState<{ roomId: string | null; status: ChannelStatus }>({
    roomId: null,
    status: "connecting",
  });
  const [typingState, setTypingState] = useState<{ roomId: string | null; users: Record<string, string> }>({
    roomId: null,
    users: {},
  });
  const [presenceState, setPresenceState] = useState<{ roomId: string | null; ids: string[] }>({
    roomId: null,
    ids: [],
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

  const channelRef = useRef<RealtimeChannel | null>(null);
  const syncRef = useRef<(() => Promise<void>) | null>(null);
  const membersRef = useRef<RoomMember[]>(EMPTY_MEMBERS);
  const lastTypingSentAtRef = useRef(0);
  const stopTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const profileQ = useQuery({
    queryKey: qfKeys.profile(),
    queryFn: qfProfileQueryFn,
    staleTime: 120_000,
    enabled,
  });
  const membersQ = useQuery({
    queryKey: qfKeys.members(roomId ?? ""),
    queryFn: () => qfMembersQueryFn(roomId!),
    staleTime: 60_000,
    enabled,
  });
  const profile = profileQ.data ?? null;
  const members = membersQ.data ?? EMPTY_MEMBERS;

  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  /** Applies `change` to the current room's messages (resetting first if the room changed). */
  const updateMessages = useCallback(
    (forRoomId: string, change: (current: ChatMessage[]) => ChatMessage[]) => {
      setStore((prev) => {
        const base = prev.roomId === forRoomId ? prev.items : [];
        return { roomId: forRoomId, items: change(base) };
      });
    },
    [],
  );

  const updateReactions = useCallback(
    (forRoomId: string, change: (current: ChatReaction[]) => ChatReaction[]) => {
      setReactionStore((prev) => {
        const base = prev.roomId === forRoomId ? prev.items : [];
        return { roomId: forRoomId, items: change(base) };
      });
    },
    [],
  );

  /* Messages shown: raw rows with usernames resolved from members/profile at render time. */
  const messages = useMemo(() => {
    if (!roomId || store.roomId !== roomId) return [];
    return store.items.map((message) => withResolvedAuthor(message, members, profile, userId));
  }, [members, profile, roomId, store, userId]);

  const reactionsByMessage = useMemo(() => {
    if (!roomId || reactionStore.roomId !== roomId) return EMPTY_REACTIONS;
    const grouped: Record<string, ChatReaction[]> = {};
    for (const reaction of reactionStore.items) {
      (grouped[reaction.message_id] ??= []).push(reaction);
    }
    return grouped;
  }, [reactionStore, roomId]);

  const loading = enabled && syncedRoomId !== roomId;
  const channelStatus: ChannelStatus =
    channelState.roomId === roomId ? channelState.status : "connecting";
  const connection: ChatConnection = !online ? "offline" : channelStatus;
  const typingUsers = typingState.roomId === roomId ? typingState.users : {};
  const onlineUserIds = presenceState.roomId === roomId ? presenceState.ids : [];

  /* ------------------------ realtime subscription ------------------------ */
  useEffect(() => {
    if (!roomId) return;

    let active = true;
    let lastSeenAt: string | null = null;
    const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

    const noteSeen = (rows: ChatMessage[]) => {
      for (const row of rows) {
        if (lastSeenAt === null || Date.parse(row.created_at) > Date.parse(lastSeenAt)) {
          lastSeenAt = row.created_at;
        }
      }
    };

    const setTypingFor = (typingUserId: string, name: string | null) => {
      setTypingState((prev) => {
        const users = prev.roomId === roomId ? { ...prev.users } : {};
        if (name === null) delete users[typingUserId];
        else users[typingUserId] = name;
        return { roomId, users };
      });
    };

    /** Initial load (lastSeenAt === null) or backfill of anything newer than the last row seen. */
    const sync = async () => {
      let query = supabase.from("messages").select("*").eq("room_id", roomId);
      if (lastSeenAt) query = query.gt("created_at", lastSeenAt);
      const [messagesResult, reactionsResult] = await Promise.all([
        query.order("created_at", { ascending: true }),
        supabase
          .from("message_reactions")
          .select("message_id,user_id,emoji")
          .eq("room_id", roomId),
      ]);
      if (!active) return;

      if (messagesResult.error) {
        setError("Could not load messages. Check your connection and try again.");
        setSyncedRoomId(roomId);
        return;
      }
      const rows = toChatMessages(messagesResult.data);
      noteSeen(rows);
      updateMessages(roomId, (current) => mergeMessages(current, rows));
      // A missing reactions table (migration not run yet) must not break plain messaging.
      if (!reactionsResult.error) {
        setReactionStore({ roomId, items: toReactions(reactionsResult.data) });
      }
      setError((current) => (current?.startsWith("Could not load") ? null : current));
      setSyncedRoomId(roomId);
    };
    syncRef.current = sync;

    const channel = supabase
      .channel(`chat-${roomId}`, {
        config: {
          broadcast: { self: false },
          presence: { key: userId ?? `guest-${roomId}` },
        },
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const typing = parseTypingPayload(payload);
        if (!typing || typing.userId === userId) return;
        const member = membersRef.current.find((entry) => entry.user_id === typing.userId);
        if (!member) return;

        const existing = typingTimers.get(typing.userId);
        if (existing) clearTimeout(existing);
        typingTimers.delete(typing.userId);

        if (!typing.isTyping) {
          setTypingFor(typing.userId, null);
          return;
        }
        setTypingFor(typing.userId, member.username);
        typingTimers.set(
          typing.userId,
          setTimeout(() => {
            typingTimers.delete(typing.userId);
            setTypingFor(typing.userId, null);
          }, TYPING_EXPIRY_MS),
        );
      })
      .on("presence", { event: "sync" }, () => {
        setPresenceState({ roomId, ids: Object.keys(channel.presenceState()) });
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` },
        (change) => {
          const message = toChatMessage(change.new);
          if (!message) return;
          noteSeen([message]);
          updateMessages(roomId, (current) => mergeMessages(current, [message]));
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` },
        (change) => {
          const message = toChatMessage(change.new);
          if (!message) return;
          updateMessages(roomId, (current) =>
            current.some((entry) => entry.id === message.id)
              ? mergeMessages(current, [message])
              : current,
          );
        },
      )
      // Realtime cannot filter DELETE events, so every delete on the table arrives here;
      // removing by id is a no-op for rows that are not in this circle's list.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (change) => {
        const old: unknown = change.old;
        if (typeof old !== "object" || old === null) return;
        const id = asId((old as Record<string, unknown>).id);
        if (id === null) return;
        updateMessages(roomId, (current) =>
          current.some((entry) => entry.id === id)
            ? current.filter((entry) => entry.id !== id)
            : current,
        );
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "message_reactions", filter: `room_id=eq.${roomId}` },
        (change) => {
          const reaction = toReaction(change.new);
          if (reaction) updateReactions(roomId, (current) => addReaction(current, reaction));
        },
      )
      // Needs REPLICA IDENTITY FULL (set by the migration) so `old` carries all three fields.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "message_reactions" }, (change) => {
        const reaction = toReaction(change.old);
        if (reaction) updateReactions(roomId, (current) => removeReaction(current, reaction));
      })
      .subscribe((status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          setChannelState({ roomId, status: "connected" });
          if (userId) void channel.track({ userId });
          void sync(); // first SUBSCRIBED = initial load, later ones = reconnect backfill
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setChannelState({ roomId, status: "reconnecting" });
        }
      });
    channelRef.current = channel;

    const resync = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void sync();
    };
    window.addEventListener("online", resync);
    document.addEventListener("visibilitychange", resync);

    return () => {
      active = false;
      window.removeEventListener("online", resync);
      document.removeEventListener("visibilitychange", resync);
      if (channelRef.current === channel) channelRef.current = null;
      if (syncRef.current === sync) syncRef.current = null;
      if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
      stopTypingTimerRef.current = null;
      for (const timer of typingTimers.values()) clearTimeout(timer);
      typingTimers.clear();
      void supabase.removeChannel(channel);
    };
  }, [roomId, updateMessages, updateReactions, userId]);

  /* ------------------------------- actions ------------------------------- */

  const sendMessage = useCallback(
    async (rawBody: string, replyTo?: string | null) => {
      const body = rawBody.trim();
      if (!roomId || body.length < MESSAGE_MIN) return false;
      const currentUserId = userId ?? session.getUserId();
      if (!currentUserId) return false;

      setSending(true);
      setError(null);
      try {
        let username =
          members.find((entry) => entry.user_id === currentUserId)?.username ?? profile?.username;
        if (!username) {
          const [freshProfile, freshMembers] = await Promise.all([
            queryClient.fetchQuery({ queryKey: qfKeys.profile(), queryFn: qfProfileQueryFn }),
            queryClient.fetchQuery({
              queryKey: qfKeys.members(roomId),
              queryFn: () => qfMembersQueryFn(roomId),
            }),
          ]);
          username =
            freshMembers.find((entry) => entry.user_id === currentUserId)?.username ??
            freshProfile?.username ??
            "Anonymous";
        }

        const { data, error: insertError } = await supabase
          .from("messages")
          .insert([
            {
              room_id: roomId,
              user_id: currentUserId,
              username,
              body,
              ...(replyTo ? { reply_to: replyTo } : {}),
            },
          ])
          .select()
          .single();

        if (insertError) {
          setError("Message not sent. Check your connection and try again.");
          return false;
        }
        // Merged by id: the realtime INSERT echo of this same row becomes a no-op.
        const created = toChatMessage(data);
        if (created) updateMessages(roomId, (current) => mergeMessages(current, [created]));
        return true;
      } catch {
        setError("Message not sent. Check your connection and try again.");
        return false;
      } finally {
        setSending(false);
      }
    },
    [members, profile, queryClient, roomId, updateMessages, userId],
  );

  const editMessage = useCallback(
    async (id: string, rawBody: string) => {
      const body = rawBody.trim();
      const currentUserId = userId ?? session.getUserId();
      if (!roomId || !currentUserId || body.length < MESSAGE_MIN) return false;
      const { data, error: updateError } = await supabase
        .from("messages")
        .update({ body, edited_at: new Date().toISOString() })
        .eq("id", id)
        .eq("user_id", currentUserId)
        .select()
        .single();
      if (updateError) {
        setError("Could not save your edit.");
        return false;
      }
      const updated = toChatMessage(data);
      if (updated) updateMessages(roomId, (current) => mergeMessages(current, [updated]));
      return true;
    },
    [roomId, updateMessages, userId],
  );

  const deleteMessage = useCallback(
    async (id: string) => {
      const currentUserId = userId ?? session.getUserId();
      if (!roomId || !currentUserId) return;
      const { error: deleteError } = await supabase
        .from("messages")
        .delete()
        .eq("id", id)
        .eq("user_id", currentUserId);
      if (deleteError) {
        setError("Could not delete the message.");
        return;
      }
      updateMessages(roomId, (current) => current.filter((entry) => entry.id !== id));
    },
    [roomId, updateMessages, userId],
  );

  /** Adds your reaction, or removes it if you already reacted with that emoji. Optimistic, rolled back on error. */
  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      const currentUserId = userId ?? session.getUserId();
      if (!roomId || !currentUserId) return;
      const reaction: ChatReaction = { message_id: messageId, user_id: currentUserId, emoji };
      const exists = (reactionStore.roomId === roomId ? reactionStore.items : []).some(
        (entry) => reactionKey(entry) === reactionKey(reaction),
      );

      updateReactions(roomId, (current) =>
        exists ? removeReaction(current, reaction) : addReaction(current, reaction),
      );

      const result = exists
        ? await supabase
            .from("message_reactions")
            .delete()
            .eq("message_id", messageId)
            .eq("user_id", currentUserId)
            .eq("emoji", emoji)
        : await supabase
            .from("message_reactions")
            .insert([{ message_id: messageId, room_id: roomId, user_id: currentUserId, emoji }]);

      if (result.error && result.error.code !== UNIQUE_VIOLATION) {
        updateReactions(roomId, (current) =>
          exists ? addReaction(current, reaction) : removeReaction(current, reaction),
        );
        setError("Could not update your reaction.");
      }
    },
    [reactionStore, roomId, updateReactions, userId],
  );

  const setTyping = useCallback(
    (isTyping: boolean) => {
      const channel = channelRef.current;
      const currentUserId = userId ?? session.getUserId();
      if (!channel || !roomId || !currentUserId) return;

      if (stopTypingTimerRef.current) {
        clearTimeout(stopTypingTimerRef.current);
        stopTypingTimerRef.current = null;
      }
      const announce = (typing: boolean) => {
        lastTypingSentAtRef.current = Date.now();
        void channel.send({
          type: "broadcast",
          event: "typing",
          payload: { userId: currentUserId, isTyping: typing },
        });
      };

      if (!isTyping) {
        announce(false);
        return;
      }
      if (Date.now() - lastTypingSentAtRef.current >= 2000) announce(true);
      stopTypingTimerRef.current = setTimeout(() => {
        announce(false);
        stopTypingTimerRef.current = null;
      }, 4000);
    },
    [roomId, userId],
  );

  /** Manual retry for a failed load. */
  const refresh = useCallback(() => {
    void syncRef.current?.();
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    messages,
    reactionsByMessage,
    loading,
    sending,
    error,
    connection,
    typingUsers,
    onlineUserIds,
    sendMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    setTyping,
    refresh,
    clearError,
  };
}
