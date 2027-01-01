-- Smart Task Sheet: core schema.
--
-- A task is ONE row in public.tasks. Every view in the app (client, employee,
-- board, dashboard) is a filter or grouping over that row; nothing is copied.

create type public.task_status as enum ('pending', 'in_progress', 'blocked', 'completed');
create type public.task_priority as enum ('critical', 'high', 'medium', 'low');

-- ---------------------------------------------------------------- tables

-- Everything belongs to a workspace, and a workspace belongs to one signed-in lead.
create table public.workspaces (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null unique references auth.users (id) on delete cascade,
  name       text not null default 'My team' check (length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.clients (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 120),
  description  text not null default '',
  notes        text not null default '',
  is_active    boolean not null default true,
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (workspace_id, id)
);
create unique index clients_name_key on public.clients (workspace_id, lower(trim(name)));

-- user_id is empty for now. It is where a team member's own login will attach
-- if you later let the team sign in.
create table public.team_members (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid references auth.users (id) on delete set null,
  name         text not null check (length(trim(name)) between 1 and 120),
  role         text not null default '',
  is_active    boolean not null default true,
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (workspace_id, id)
);
create unique index team_members_name_key on public.team_members (workspace_id, lower(trim(name)));

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title        text not null check (length(trim(title)) between 1 and 300),
  description  text not null default '',
  notes        text not null default '',
  category     text not null default '',
  client_id    uuid not null,
  assignee_id  uuid,
  status       public.task_status not null default 'pending',
  priority     public.task_priority not null default 'medium',
  due_date     date,
  completed_at timestamptz,
  is_sample    boolean not null default false,
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (workspace_id, id),
  -- Composite keys: a task can only point at a client and a person in its own
  -- workspace. No "on delete", so a client or person with tasks cannot be removed.
  foreign key (workspace_id, client_id) references public.clients (workspace_id, id),
  foreign key (workspace_id, assignee_id) references public.team_members (workspace_id, id)
);
create index tasks_client_idx on public.tasks (workspace_id, client_id);
create index tasks_assignee_idx on public.tasks (workspace_id, assignee_id);

create table public.task_comments (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  task_id      uuid not null,
  author_id    uuid references auth.users (id) on delete set null default auth.uid(),
  body         text not null check (length(trim(body)) between 1 and 5000),
  created_at   timestamptz not null default now(),
  foreign key (workspace_id, task_id) references public.tasks (workspace_id, id) on delete cascade
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);

-- Written only by the trigger below. Names are stored as text, so the history
-- still reads correctly after a client or person is renamed.
create table public.task_activity (
  id           bigint generated always as identity primary key,
  workspace_id uuid not null,
  task_id      uuid not null,
  actor_id     uuid references auth.users (id) on delete set null,
  field        text not null,
  old_value    text,
  new_value    text,
  created_at   timestamptz not null default now(),
  foreign key (workspace_id, task_id) references public.tasks (workspace_id, id) on delete cascade
);
create index task_activity_task_idx on public.task_activity (task_id, created_at);

-- ---------------------------------------------------------------- triggers

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

create trigger clients_touch before update on public.clients
  for each row execute function public.touch_updated_at();
create trigger team_members_touch before update on public.team_members
  for each row execute function public.touch_updated_at();

-- The database owns the completion date, so no view can forget to set it.
create function public.tasks_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status <> 'completed' then
    new.completed_at := null;
  elsif tg_op = 'UPDATE' and old.status = 'completed' then
    new.completed_at := old.completed_at;
  else
    new.completed_at := coalesce(new.completed_at, now());
  end if;
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end $$;

create trigger tasks_before_write before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

-- Security definer: people can read history but have no right to write it.
create function public.log_task_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (workspace_id, task_id, actor_id, field, created_at)
    values (new.workspace_id, new.id, actor, 'created', new.created_at);
    return new;
  end if;

  insert into public.task_activity (workspace_id, task_id, actor_id, field, old_value, new_value)
  select new.workspace_id, new.id, actor, c.field, c.old_value, c.new_value
  from (values
    ('status',      old.status::text,   new.status::text),
    ('priority',    old.priority::text, new.priority::text),
    ('due_date',    old.due_date::text, new.due_date::text),
    ('title',       old.title,          new.title),
    ('category',    old.category,       new.category),
    ('description', old.description,    new.description),
    ('notes',       old.notes,          new.notes),
    ('client',
      (select name from public.clients where id = old.client_id),
      (select name from public.clients where id = new.client_id)),
    ('assignee',
      (select name from public.team_members where id = old.assignee_id),
      (select name from public.team_members where id = new.assignee_id))
  ) as c (field, old_value, new_value)
  where c.old_value is distinct from c.new_value;
  return new;
end $$;

create trigger tasks_log after insert or update on public.tasks
  for each row execute function public.log_task_activity();

-- ---------------------------------------------------------------- access

create function public.owns_workspace(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspaces w where w.id = ws and w.owner_id = (select auth.uid())
  );
$$;

alter table public.workspaces    enable row level security;
alter table public.clients       enable row level security;
alter table public.team_members  enable row level security;
alter table public.tasks         enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_activity enable row level security;

create policy "owner reads" on public.workspaces for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "owner renames" on public.workspaces for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "owner manages" on public.clients for all to authenticated
  using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "owner manages" on public.team_members for all to authenticated
  using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "owner manages" on public.tasks for all to authenticated
  using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "owner reads" on public.task_comments for select to authenticated
  using (public.owns_workspace(workspace_id));
create policy "owner comments" on public.task_comments for insert to authenticated
  with check (public.owns_workspace(workspace_id) and author_id = (select auth.uid()));
create policy "author deletes" on public.task_comments for delete to authenticated
  using (public.owns_workspace(workspace_id) and author_id = (select auth.uid()));
create policy "owner reads" on public.task_activity for select to authenticated
  using (public.owns_workspace(workspace_id));

-- Say exactly who may do what, whatever the project's default grants are.
revoke all on public.workspaces, public.clients, public.team_members, public.tasks,
  public.task_comments, public.task_activity from anon, authenticated;
grant select, update (name) on public.workspaces to authenticated;
grant select, insert, update, delete on public.clients, public.team_members, public.tasks to authenticated;
grant select, insert, delete on public.task_comments to authenticated;
grant select on public.task_activity to authenticated;

-- ---------------------------------------------------------------- functions the app calls

-- Returns the caller's workspace, creating it on first sign-in.
create function public.ensure_workspace() returns public.workspaces
language plpgsql security definer set search_path = '' as $$
declare
  ws public.workspaces;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  insert into public.workspaces (owner_id) values (auth.uid()) on conflict (owner_id) do nothing;
  select * into ws from public.workspaces where owner_id = auth.uid();
  return ws;
end $$;

-- Fictional clients, people and tasks, dated relative to today. No real data.
create function public.load_sample_data(today date default current_date) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  ws uuid := (select id from public.workspaces where owner_id = auth.uid());
begin
  if ws is null then
    raise exception 'No workspace';
  end if;
  if exists (select 1 from public.clients where workspace_id = ws)
     or exists (select 1 from public.team_members where workspace_id = ws) then
    raise exception 'Sample data can only be loaded into an empty workspace';
  end if;

  insert into public.clients (workspace_id, name, description, notes, is_active, is_sample) values
    (ws, 'ABC Health Plan',        'Regional health plan. Monthly claims and eligibility feeds.', 'Claims file usually lands on the 3rd business day.', true, true),
    (ws, 'Northwind Medical Group','Multi-site physician group. Quality reporting.', '', true, true),
    (ws, 'Lakeside Hospital',      'Community hospital. Readmissions and utilization dashboards.', 'Prefers a short call before any metric definition changes.', true, true),
    (ws, 'Evergreen Pediatrics',   'Pediatric network. Vaccination and visit reporting.', '', true, true),
    (ws, 'Summit Home Care',       'Home health provider. Visit scheduling analytics.', '', true, true),
    (ws, 'Harbor Dental Network',  'Dental network. Provider and procedure reporting.', '', true, true),
    (ws, 'Pinecrest Labs',         'Diagnostics lab. Turnaround-time reporting.', '', true, true),
    (ws, 'Bluebird Pharmacy',      'Pharmacy chain. Refill adherence reporting.', '', true, true),
    (ws, 'Riverbend Clinic',       'Outpatient clinic. Scheduling and no-show analysis.', '', true, true),
    (ws, 'Cedar Valley ACO',       'Accountable care organization. Shared-savings reporting.', 'Contract paused.', false, true);

  insert into public.team_members (workspace_id, name, role, is_sample) values
    (ws, 'Sam',    'Senior Data Analyst', true),
    (ws, 'Priya',  'Data Analyst',        true),
    (ws, 'Marcus', 'Data Analyst',        true),
    (ws, 'Elena',  'BI Developer',        true);

  insert into public.tasks
    (workspace_id, is_sample, client_id, assignee_id, title, category, priority, status, due_date, created_at, completed_at, description, notes)
  select ws, true, c.id, m.id, s.title, s.category, s.priority::public.task_priority, s.status::public.task_status,
         today + s.due, now() - make_interval(days => s.age),
         case when s.status = 'completed' then now() - make_interval(days => s.done) end,
         s.description, s.notes
  from (values
    ('ABC Health Plan','Sam','Validate monthly claims file','Data validation','high','pending',3,2,0,'Check row counts, totals and duplicate claim lines against the control report.','Review the discrepancies before deployment.'),
    ('ABC Health Plan','Sam','Reconcile eligibility counts','Data validation','critical','in_progress',-2,9,0,'Member counts differ between the eligibility feed and the warehouse.',''),
    ('ABC Health Plan','Priya','Refresh claims lag dashboard','Dashboard','medium','pending',9,1,0,'',''),
    ('ABC Health Plan','Elena','Add denial reason breakdown','Dashboard','medium','completed',-6,20,7,'',''),
    ('Northwind Medical Group','Sam','Quarterly quality measures extract','Reporting','high','in_progress',5,8,0,'',''),
    ('Northwind Medical Group','Marcus','Map new provider IDs','Data pipeline','medium','blocked',1,6,0,'','Waiting on the provider roster from the client.'),
    ('Northwind Medical Group','Sam','Document measure logic','Documentation','low','pending',18,3,0,'',''),
    ('Lakeside Hospital','Elena','Readmissions dashboard: add unit filter','Dashboard','high','in_progress',2,7,0,'',''),
    ('Lakeside Hospital','Sam','Investigate drop in ED visit volume','Ad hoc analysis','critical','pending',0,1,0,'Volume is down sharply week over week. Rule out a feed problem first.',''),
    ('Lakeside Hospital','Priya','Monthly utilization report','Reporting','medium','completed',-3,15,3,'',''),
    ('Evergreen Pediatrics','Priya','Vaccination coverage report','Reporting','medium','in_progress',6,5,0,'',''),
    ('Evergreen Pediatrics','Marcus','Fix duplicate visit records','Data pipeline','high','pending',-1,6,0,'',''),
    ('Summit Home Care','Marcus','Visit scheduling feed: add new region','Data pipeline','medium','pending',12,2,0,'',''),
    ('Summit Home Care','Sam','Caregiver productivity analysis','Ad hoc analysis','medium','pending',8,4,0,'',''),
    ('Harbor Dental Network','Elena','Provider scorecard redesign','Dashboard','low','pending',21,5,0,'',''),
    ('Harbor Dental Network','Priya','Validate procedure code mapping','Data validation','medium','completed',-9,18,10,'',''),
    ('Pinecrest Labs','Sam','Turnaround-time outlier review','Ad hoc analysis','high','blocked',-4,12,0,'','Needs corrected timestamps from the lab system.'),
    ('Pinecrest Labs','Marcus','Automate weekly TAT email','Reporting','low','completed',-12,25,13,'',''),
    ('Bluebird Pharmacy','Priya','Refill adherence definitions','Documentation','medium','pending',14,2,0,'',''),
    ('Bluebird Pharmacy',null,'Scope new store rollout reporting','Client request','high','pending',4,0,0,'Came up in the weekly call. Needs an owner.',''),
    ('Riverbend Clinic','Elena','No-show rate trend chart','Dashboard','medium','pending',7,3,0,'',''),
    ('Riverbend Clinic',null,'Pull appointment data for audit','Client request','medium','pending',null,0,0,'',''),
    ('Cedar Valley ACO','Marcus','Final shared-savings summary','Reporting','medium','completed',-25,50,26,'','')
  ) as s (client, person, title, category, priority, status, due, age, done, description, notes)
  join public.clients c on c.workspace_id = ws and c.name = s.client
  left join public.team_members m on m.workspace_id = ws and m.name = s.person;
end $$;

-- Removes sample tasks, then any sample client or person that has no real task.
create function public.clear_sample_data() returns void
language plpgsql security invoker set search_path = '' as $$
declare
  ws uuid := (select id from public.workspaces where owner_id = auth.uid());
begin
  delete from public.tasks where workspace_id = ws and is_sample;
  delete from public.clients c where c.workspace_id = ws and c.is_sample
    and not exists (select 1 from public.tasks t where t.client_id = c.id);
  delete from public.team_members m where m.workspace_id = ws and m.is_sample
    and not exists (select 1 from public.tasks t where t.assignee_id = m.id);
end $$;

revoke execute on function public.ensure_workspace(), public.load_sample_data(date),
  public.clear_sample_data(), public.owns_workspace(uuid), public.log_task_activity(),
  public.tasks_before_write(), public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.ensure_workspace(), public.load_sample_data(date),
  public.clear_sample_data(), public.owns_workspace(uuid) to authenticated;

-- ---------------------------------------------------------------- live updates

alter publication supabase_realtime add table
  public.clients, public.team_members, public.tasks, public.task_comments, public.task_activity;
