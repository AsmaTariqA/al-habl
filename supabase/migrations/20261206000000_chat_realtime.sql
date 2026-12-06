-- Al-Habl chat: make public.messages deliver Realtime events and speed up the chat queries.
-- Idempotent: safe to run more than once. Does NOT change table columns or RLS policies.

-- 1. Postgres Changes only fires for tables in the supabase_realtime publication.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end
$$;

-- 2. Initial load and the reconnect backfill both read "room_id = ? [and created_at > ?] order by created_at".
create index if not exists messages_room_id_created_at_idx
  on public.messages (room_id, created_at);

-- NOTE on RLS: Realtime only delivers a row to a client if that client's role could SELECT it.
-- The browser uses the anon key (identity comes from the QF cookie, not a Supabase session),
-- so if RLS is enabled on public.messages, anon needs a SELECT policy or no events will arrive.
-- Member-only access cannot be expressed in RLS until requests carry an identity Supabase can see.
