-- Apply once in the Football Nexus Supabase project.
create table public.football_nexus_saves (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  save_id text not null check (char_length(save_id) between 1 and 512),
  revision uuid not null,
  meta jsonb not null check (jsonb_typeof(meta) = 'object' and (meta->>'id' = save_id) is true and not (meta ? 'data')),
  payload text not null check (octet_length(payload) <= 16777216),
  primary key (owner_id, save_id)
);

alter table public.football_nexus_saves enable row level security;
revoke all on public.football_nexus_saves from public, anon, authenticated;
grant select, delete on public.football_nexus_saves to authenticated;
grant insert (save_id, revision, meta, payload) on public.football_nexus_saves to authenticated;
grant update (revision, meta, payload) on public.football_nexus_saves to authenticated;

create policy "Read your career saves" on public.football_nexus_saves for select to authenticated
  using (owner_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));
create policy "Create your career saves" on public.football_nexus_saves for insert to authenticated
  with check (owner_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));
create policy "Update your career saves" on public.football_nexus_saves for update to authenticated
  using (owner_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false))
  with check (owner_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));
create policy "Delete your career saves" on public.football_nexus_saves for delete to authenticated
  using (owner_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));
