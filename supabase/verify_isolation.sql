-- Run after installing football_nexus_saves.sql. The test always rolls back.
begin;
insert into auth.users (id, email) values
  ('912f94f7-0000-4000-a000-000000000001', 'nx-isolation-a@example.invalid'),
  ('912f94f7-0000-4000-a000-000000000002', 'nx-isolation-b@example.invalid');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"912f94f7-0000-4000-a000-000000000001","role":"authenticated","is_anonymous":false}', true);
insert into public.football_nexus_saves (save_id, revision, meta, payload)
values ('isolation-check', '655c228a-0000-4000-a000-000000000001', '{"id":"isolation-check"}', 'A');
do $$
begin
  if (select payload from public.football_nexus_saves where save_id = 'isolation-check') is distinct from 'A' then
    raise exception 'Account A cannot read its own save';
  end if;
end $$;

select set_config('request.jwt.claims',
  '{"sub":"912f94f7-0000-4000-a000-000000000002","role":"authenticated","is_anonymous":false}', true);
do $$
begin
  if exists (select 1 from public.football_nexus_saves where save_id = 'isolation-check') then
    raise exception 'Account B can read account A save';
  end if;
  update public.football_nexus_saves set payload = 'B attempted update' where save_id = 'isolation-check';
  if found then raise exception 'Account B can update account A save'; end if;
  delete from public.football_nexus_saves where save_id = 'isolation-check';
  if found then raise exception 'Account B can delete account A save'; end if;
  begin
    insert into public.football_nexus_saves (owner_id, save_id, revision, meta, payload)
    values ('912f94f7-0000-4000-a000-000000000001', 'test-spoof', '655c228a-0000-4000-a000-000000000002', '{"id":"test-spoof"}', 'B');
    raise exception 'Account B can assign account A as owner';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into public.football_nexus_saves (save_id, revision, meta, payload)
values ('isolation-check', '655c228a-0000-4000-a000-000000000003', '{"id":"isolation-check"}', 'B');
do $$
begin
  if (select payload from public.football_nexus_saves where save_id = 'isolation-check') is distinct from 'B' then
    raise exception 'Account B cannot read its own save';
  end if;
end $$;

reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.football_nexus_saves;
    raise exception 'Unauthenticated role has save read access';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
