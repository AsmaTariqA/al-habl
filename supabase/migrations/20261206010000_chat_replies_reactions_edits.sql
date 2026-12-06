-- Al-Habl chat v2: replies, edited flag, and emoji reactions.
-- Idempotent. Column types are read from the existing public.messages table, so this works
-- whether id / room_id / user_id are uuid, bigint or text. Existing rows and policies are untouched.

do $$
declare
  id_type   text;
  room_type text;
  user_type text;
begin
  select format_type(a.atttypid, a.atttypmod) into id_type
    from pg_attribute a where a.attrelid = 'public.messages'::regclass and a.attname = 'id' and not a.attisdropped;
  select format_type(a.atttypid, a.atttypmod) into room_type
    from pg_attribute a where a.attrelid = 'public.messages'::regclass and a.attname = 'room_id' and not a.attisdropped;
  select format_type(a.atttypid, a.atttypmod) into user_type
    from pg_attribute a where a.attrelid = 'public.messages'::regclass and a.attname = 'user_id' and not a.attisdropped;

  -- 1. Replies: points at the message being answered; cleared if that message is deleted.
  execute format(
    'alter table public.messages add column if not exists reply_to %s references public.messages(id) on delete set null',
    id_type
  );

  -- 2. Edits: set when the author changes the body.
  alter table public.messages add column if not exists edited_at timestamptz;

  -- 3. Reactions: one row per (message, user, emoji). Removed automatically with the message.
  execute format(
    'create table if not exists public.message_reactions (
       id bigint generated always as identity primary key,
       message_id %s not null references public.messages(id) on delete cascade,
       room_id %s not null,
       user_id %s not null,
       emoji text not null check (char_length(emoji) between 1 and 16),
       created_at timestamptz not null default now(),
       unique (message_id, user_id, emoji)
     )',
    id_type, room_type, user_type
  );
end
$$;

create index if not exists messages_reply_to_idx on public.messages (reply_to);
create index if not exists message_reactions_room_id_idx on public.message_reactions (room_id);
create index if not exists message_reactions_message_id_idx on public.message_reactions (message_id);

-- DELETE events must carry message_id / user_id / emoji so other clients can drop the right chip.
alter table public.message_reactions replica identity full;

-- Realtime delivery for reactions (messages is already published by the previous migration).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reactions'
  ) then
    alter publication supabase_realtime add table public.message_reactions;
  end if;
end
$$;

-- NOTE on RLS: this matches public.messages. If RLS is enabled there, enable it here too and give
-- anon the same SELECT / INSERT / DELETE policies, or reactions will silently not work.
