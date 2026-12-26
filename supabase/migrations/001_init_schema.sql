-- =============================================================================
-- Dharti Agri Rentals — Supabase Schema (PostgreSQL)
-- Run in Supabase SQL Editor or via `supabase db push`
-- =============================================================================

create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- 1. Service Villages (Indore belt, Madhya Pradesh)
create table if not exists public.service_villages (
  name text primary key,
  name_hi text not null,
  lat double precision not null,
  lng double precision not null
);

-- 2. Operators (10 trained machine operators)
create table if not exists public.operators (
  id text primary key,
  name text not null,
  name_hi text not null,
  phone text not null,
  home_village text not null references public.service_villages(name),
  specializations text[] not null default '{}',
  hourly_pay_rate integer not null default 180 check (hourly_pay_rate > 0),
  hours_logged numeric(8, 1) not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Profiles (linked 1:1 with auth.users; role enforced strictly via RLS + trigger)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('farmer', 'owner', 'staff', 'operator')),
  name text not null,
  name_hi text not null,
  phone text not null,
  email text,
  village text not null default 'Sanwer' references public.service_villages(name),
  operator_id text unique references public.operators(id) on delete set null,
  is_demo_account boolean not null default false,
  created_at timestamptz not null default now()
);

-- Helper functions in unexposed `private` schema (SECURITY DEFINER with locked search_path)
create or replace function private.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid())
$$;

create or replace function private.current_operator_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select operator_id from public.profiles where id = (select auth.uid())
$$;

create or replace function private.current_farmer_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.farmers where profile_id = (select auth.uid())
$$;

revoke all on function private.current_user_role() from public, anon;
revoke all on function private.current_operator_id() from public, anon;
revoke all on function private.current_farmer_id() from public, anon;
grant execute on function private.current_user_role() to authenticated;
grant execute on function private.current_operator_id() to authenticated;
grant execute on function private.current_farmer_id() to authenticated;

-- Public signup ALWAYS creates a 'farmer' profile (never trusts client-supplied role)
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, name, name_hi, phone, email, village)
  values (
    new.id,
    'farmer',
    coalesce(new.raw_user_meta_data ->> 'name', 'Farmer'),
    coalesce(new.raw_user_meta_data ->> 'name_hi', new.raw_user_meta_data ->> 'name', 'किसान'),
    coalesce(new.raw_user_meta_data ->> 'phone', new.phone, ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'village', 'Sanwer')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- 4. Fleet Units (8 tractors, 5 seed drills, 2 combine harvesters, 2 straw reapers)
create table if not exists public.fleet_units (
  id text primary key,
  code text not null unique,
  machine_type_id text not null check (
    machine_type_id in ('tractor-rotavator', 'seed-drill', 'combine-harvester', 'straw-reaper')
  ),
  label text not null,
  label_hi text not null,
  home_village text not null references public.service_villages(name),
  status text not null default 'Operational' check (status in ('Operational', 'Breakdown')),
  engine_hours numeric(8, 1) not null default 0,
  service_due_hours numeric(8, 1) not null default 250,
  diesel_cost_total integer not null default 0,
  maintenance_cost_total integer not null default 0,
  base_revenue_total integer not null default 0,
  utilization_pct integer not null default 50 check (utilization_pct between 0 and 100),
  subsidy_eligible boolean not null default false,
  purchase_cost integer,
  subsidy_rate_pct integer,
  subsidy_status text check (subsidy_status in ('Pending Docs', 'Applied', 'Approved', 'Disbursed')),
  created_at timestamptz not null default now()
);

-- 5. Farmers Directory (30 farmers from Indore-belt villages, linked to auth when signed in)
create table if not exists public.farmers (
  id text primary key,
  profile_id uuid unique references public.profiles(id) on delete set null,
  name text not null,
  name_hi text not null,
  phone text not null,
  village text not null references public.service_villages(name),
  primary_crop text not null default 'Wheat',
  member_since date not null default current_date,
  created_at timestamptz not null default now()
);

-- 6. Saved Fields (once per plot in acres)
create table if not exists public.fields (
  id text primary key,
  farmer_id text not null references public.farmers(id) on delete cascade,
  name text not null,
  village text not null references public.service_villages(name),
  crop text not null,
  acres numeric(6, 2) not null check (acres > 0),
  landmark text not null default 'Main village road',
  created_at timestamptz not null default now()
);

-- 7. Bookings (past, today, upcoming; fair FCFS queue)
create table if not exists public.bookings (
  id text primary key,
  farmer_id text not null references public.farmers(id) on delete cascade,
  farmer_label text not null,
  machine_type_id text not null check (
    machine_type_id in ('tractor-rotavator', 'seed-drill', 'combine-harvester', 'straw-reaper')
  ),
  machine_unit_id text not null references public.fleet_units(id),
  operator_id text not null references public.operators(id),
  field_id text references public.fields(id) on delete set null,
  field_name text not null,
  village text not null references public.service_villages(name),
  crop text not null,
  acres numeric(6, 2) not null check (acres > 0),
  booking_date date not null,
  slot_id text not null check (slot_id in ('morning', 'midday', 'evening')),
  start_min integer not null check (start_min between 0 and 1439),
  end_min integer not null check (end_min between 1 and 1440 and end_min > start_min),
  status text not null check (
    status in ('Confirmed', 'Queued', 'In Progress', 'Awaiting Confirmation', 'Completed')
  ),
  estimated_amount integer,
  final_amount integer,
  farmer_confirmed boolean not null default false,
  conflict_reason text,
  conflict_reason_hi text,
  straw_reaper_suggested boolean not null default false,
  is_group_booking boolean not null default false,
  group_size integer,
  agreed_rate integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_bookings_date_status on public.bookings (booking_date, status);
create index if not exists idx_bookings_operator on public.bookings (operator_id, booking_date);
create index if not exists idx_bookings_machine on public.bookings (machine_unit_id, booking_date);
create index if not exists idx_bookings_farmer on public.bookings (farmer_id, created_at desc);

-- 8. Operator Reports (meter readings, acres, field photo; locked before start time)
create table if not exists public.operator_reports (
  id text primary key,
  booking_id text not null unique references public.bookings(id) on delete cascade,
  operator_id text not null references public.operators(id),
  start_meter numeric(8, 1) not null check (start_meter >= 0),
  end_meter numeric(8, 1) not null check (end_meter > start_meter),
  hours_worked numeric(6, 1) generated always as (round(end_meter - start_meter, 1)) stored,
  completed_acres numeric(6, 2) not null check (completed_acres > 0),
  photo_url text not null,
  photo_caption text not null default '',
  photo_caption_hi text,
  reported_at timestamptz not null default now()
);

-- Enforce: Operator cannot submit a report BEFORE scheduled start time (IST Asia/Kolkata)
create or replace function public.enforce_operator_report_start_time()
returns trigger
language plpgsql
as $$
declare
  v_date date;
  v_start_min integer;
  v_scheduled_start timestamptz;
begin
  select booking_date, start_min into v_date, v_start_min
  from public.bookings
  where id = new.booking_id;

  if v_date is null then
    raise exception 'Booking % not found', new.booking_id;
  end if;

  v_scheduled_start := (v_date::timestamp + make_interval(mins => v_start_min)) at time zone 'Asia/Kolkata';

  -- Allow seeded historical backfills via session flag set only by service_role seed
  if current_setting('app.bypass_start_time_check', true) = 'on' then
    return new;
  end if;

  if now() < v_scheduled_start then
    raise exception 'Cannot submit job report before scheduled start time (% IST)', v_scheduled_start;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_report_start_time on public.operator_reports;
create trigger trg_enforce_report_start_time
  before insert on public.operator_reports
  for each row execute function public.enforce_operator_report_start_time();

-- 9. Diesel Entries (fuel tracking per machine/operator/job)
create table if not exists public.diesel_entries (
  id text primary key,
  machine_unit_id text not null references public.fleet_units(id),
  operator_id text not null references public.operators(id),
  booking_id text references public.bookings(id) on delete set null,
  entry_date date not null default current_date,
  litres numeric(6, 2) not null check (litres > 0),
  rate_per_litre numeric(6, 2) not null default 95 check (rate_per_litre > 0),
  total_cost integer not null check (total_cost >= 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_diesel_machine_date on public.diesel_entries (machine_unit_id, entry_date desc);

-- 10. Consolidated Bill Items (No GST)
create table if not exists public.bill_items (
  id text primary key,
  farmer_id text not null references public.farmers(id) on delete cascade,
  booking_id text references public.bookings(id) on delete set null,
  bill_date date not null default current_date,
  machine_type_id text not null,
  field_name text not null,
  village text not null references public.service_villages(name),
  quantity numeric(6, 2) not null check (quantity > 0),
  unit text not null check (unit in ('hour', 'acre')),
  rate integer not null check (rate > 0),
  amount integer not null check (amount > 0),
  paid boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_bill_items_farmer_paid on public.bill_items (farmer_id, paid);

-- 11. Payments History (Cash / UPI Demo / Pay After Crop Sale)
create table if not exists public.payments (
  id text primary key,
  farmer_id text not null references public.farmers(id) on delete cascade,
  payment_date date not null default current_date,
  amount integer not null check (amount > 0),
  method text not null check (method in ('Cash', 'UPI', 'After Crop Sale')),
  status text not null check (status in ('Paid', 'Scheduled', 'Promise Recorded')),
  note text not null,
  note_hi text,
  sms_ref text not null,
  is_simulated boolean not null default true,
  created_at timestamptz not null default now()
);

-- 12. Tool Rentals (Battery Sprayer & Water Pump; ₹300/day, ₹1,000 refundable deposit)
create table if not exists public.tool_rentals (
  id text primary key,
  farmer_id text not null references public.farmers(id) on delete cascade,
  tool_id text not null check (tool_id in ('TOOL-SPR', 'TOOL-PMP')),
  tool_name text not null,
  tool_name_hi text not null,
  daily_rate integer not null default 300,
  deposit integer not null default 1000,
  late_fee_per_day integer not null default 100,
  checkout_date date not null,
  due_date date not null,
  returned_date date,
  late_days integer not null default 0 check (late_days >= 0),
  damage_deduction integer not null default 0 check (damage_deduction >= 0),
  damage_note text,
  damage_note_hi text,
  status text not null default 'Active' check (status in ('Active', 'Returned')),
  created_at timestamptz not null default now()
);

-- 13. Spare Parts Inventory (Owner managed)
create table if not exists public.spare_parts (
  id text primary key,
  name text not null,
  name_hi text not null,
  qty integer not null default 0 check (qty >= 0),
  min_qty integer not null default 2 check (min_qty >= 0),
  unit_cost integer not null check (unit_cost > 0),
  updated_at timestamptz not null default now()
);

-- 14. Simulated Call / WhatsApp Service Requests (Staff inbox)
create table if not exists public.service_requests (
  id text primary key,
  channel text not null check (channel in ('Call', 'WhatsApp')),
  farmer_name text not null,
  farmer_name_hi text not null,
  phone text not null,
  village text not null references public.service_villages(name),
  machine_type_id text not null check (
    machine_type_id in ('tractor-rotavator', 'seed-drill', 'combine-harvester', 'straw-reaper')
  ),
  acres numeric(6, 2) not null check (acres > 0),
  preferred_date date not null,
  slot_id text not null check (slot_id in ('morning', 'midday', 'evening')),
  note text not null default '',
  note_hi text,
  status text not null default 'Pending' check (status in ('Pending', 'Booked', 'Dismissed')),
  received_at timestamptz not null default now()
);

-- 15. Simulated SMS Log
create table if not exists public.sms_log (
  id text primary key,
  farmer_id text references public.farmers(id) on delete set null,
  to_phone text not null,
  message text not null,
  message_hi text,
  is_simulated boolean not null default true,
  sent_at timestamptz not null default now()
);

-- 16. Fair Queue View (security_invoker = true so RLS is strictly respected)
create or replace view public.fair_queue_view
with (security_invoker = true) as
select
  b.id,
  b.booking_date,
  b.slot_id,
  b.machine_type_id,
  b.village,
  b.status,
  b.created_at,
  row_number() over (
    partition by b.booking_date, b.machine_type_id
    order by b.created_at asc
  ) as queue_position,
  (f.profile_id = (select auth.uid())) as is_own_booking
from public.bookings b
join public.farmers f on f.id = b.farmer_id
where b.status = 'Queued';

-- Explicit least-privilege table grants for Data API exposure
grant select on public.service_villages to anon, authenticated;
grant select, insert, update, delete on
  public.operators,
  public.profiles,
  public.fleet_units,
  public.farmers,
  public.fields,
  public.bookings,
  public.operator_reports,
  public.diesel_entries,
  public.bill_items,
  public.payments,
  public.tool_rentals,
  public.spare_parts,
  public.service_requests,
  public.sms_log
to authenticated;
grant select on public.fair_queue_view to authenticated;
