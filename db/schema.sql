-- RISA Growth Center schema (PostgreSQL / Supabase)
-- Source tables mirror the CampusFest 2025 attendee dataset. Duplicate import
-- copies are removed on load by primary key (stable source IDs).

create table if not exists campaigns (
  campaign_id text primary key,
  campaign_name text not null,
  channel text not null,
  target_audience text,
  objective text,
  owner_id text,
  owner_name text,
  created_at timestamptz,
  planned_start_at timestamptz,
  planned_end_at timestamptz,
  -- management fields added by the Growth Center (not in source data)
  status text not null default 'active' check (status in ('active','paused','stopped')),
  planned_budget_inr integer,
  notes text,
  updated_at timestamptz not null default now()
);

create table if not exists daily_marketing (
  activity_id text primary key,
  campaign_id text not null references campaigns(campaign_id) on delete cascade,
  activity_date date not null,
  impressions integer not null default 0,
  clicks integer not null default 0,
  reported_reach integer not null default 0,
  landing_page_sessions integer not null default 0,
  registration_starts integer not null default 0,
  marketing_spend_inr integer not null default 0,
  platform text,
  edited boolean not null default false
);
create index if not exists daily_marketing_campaign_date on daily_marketing(campaign_id, activity_date);

create table if not exists people (
  person_id text primary key,
  person_name text,
  person_type text not null,
  first_seen_at timestamptz,
  first_touch_source text,
  first_campaign_id text references campaigns(campaign_id) on delete set null
);

create table if not exists interactions (
  interaction_id text primary key,
  person_id text not null,
  campaign_id text references campaigns(campaign_id) on delete set null,
  occurred_at timestamptz not null,
  event_type text not null,
  detail text
);
create index if not exists interactions_campaign on interactions(campaign_id, event_type);

create table if not exists registrations (
  registration_id text primary key,
  person_id text not null,
  campaign_id text references campaigns(campaign_id) on delete set null,
  registered_at timestamptz not null
);

create table if not exists registration_history (
  history_id text primary key,
  registration_id text not null,
  effective_at timestamptz not null,
  status text not null
);
create index if not exists registration_history_reg on registration_history(registration_id, effective_at);

create table if not exists checkins (
  event_id text primary key,
  person_id text not null,
  registration_id text,
  campaign_id text references campaigns(campaign_id) on delete set null,
  occurred_at timestamptz not null,
  result text not null,
  verification text not null,
  source text
);

create table if not exists targets (
  target_id serial primary key,
  effective_at timestamptz not null,
  identified_external_people_goal integer not null,
  registration_goal integer not null,
  unique_external_visitors_goal integer not null,
  marketing_budget_inr integer not null,
  target_version text not null
);

-- Execution layer -----------------------------------------------------------
create table if not exists tasks (
  task_id serial primary key,
  title text not null,
  description text,
  campaign_id text references campaigns(campaign_id) on delete set null,
  initiative_id integer,
  owner_name text,
  due_date date,
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  source text not null default 'manual' check (source in ('manual','ai_copilot','seed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The five strategy bets (from the 3-slide plan), tracked as initiatives.
create table if not exists initiatives (
  initiative_id serial primary key,
  rank integer not null,
  name text not null,
  concept text,
  budget_inr integer not null default 0,
  expected_attendees integer not null default 0,
  owner_name text,
  status text not null default 'planned' check (status in ('planned','testing','scaling','changed','stopped')),
  primary_kpi text,
  scale_rule text,
  stop_rule text,
  linked_campaign_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- Editable decision thresholds and modelling assumptions.
create table if not exists settings (
  key text primary key,
  value numeric not null,
  label text not null,
  kind text not null check (kind in ('threshold','assumption'))
);

-- Change log so the team (and the copilot) can see what changed and when.
create table if not exists change_log (
  change_id serial primary key,
  occurred_at timestamptz not null default now(),
  entity text not null,
  entity_id text,
  action text not null,
  detail jsonb
);
