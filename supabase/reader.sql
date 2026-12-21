begin;
create table if not exists public.reader_state (
    user_id uuid primary key references auth.users(id) on delete cascade,
    payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 5242880),
    revision uuid not null default gen_random_uuid(),
    updated_at timestamptz not null default now()
);
alter table public.reader_state enable row level security;
revoke all on public.reader_state from public, anon, authenticated;
grant select, insert (user_id, payload), update (payload) on public.reader_state to authenticated;

drop policy if exists reader_owner on public.reader_state;
create policy reader_owner on public.reader_state for all to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create or replace function public.reader_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
    new.revision := gen_random_uuid();
    new.updated_at := now();
    return new;
end;
$$;
drop trigger if exists reader_revision on public.reader_state;
create trigger reader_revision before update on public.reader_state
    for each row execute function public.reader_revision();
commit;
