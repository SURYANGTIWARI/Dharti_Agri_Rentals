-- =============================================================================
-- Dharti Agri Rentals — Hardened Row Level Security (RLS) Policies per Role
-- Roles: farmer | operator | staff | owner
-- Uses `private.*` helpers, explicit `TO authenticated`, and `(select auth.uid())`
-- IMPORTANT: service_role bypasses RLS (use ONLY in CLI seed scripts, never frontend!)
-- =============================================================================

alter table public.service_villages enable row level security;
alter table public.operators enable row level security;
alter table public.profiles enable row level security;
alter table public.fleet_units enable row level security;
alter table public.farmers enable row level security;
alter table public.fields enable row level security;
alter table public.bookings enable row level security;
alter table public.operator_reports enable row level security;
alter table public.diesel_entries enable row level security;
alter table public.bill_items enable row level security;
alter table public.payments enable row level security;
alter table public.tool_rentals enable row level security;
alter table public.spare_parts enable row level security;
alter table public.service_requests enable row level security;
alter table public.sms_log enable row level security;

-- 1. service_villages (public reference coordinates for landing/location picker)
create policy "villages_select_all" on public.service_villages
  for select to anon, authenticated using (true);
create policy "villages_owner_write" on public.service_villages
  for all to authenticated
  using (private.current_user_role() = 'owner')
  with check (private.current_user_role() = 'owner');

-- 2. profiles
create policy "profiles_select_scoped" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or private.current_user_role() = 'owner'
    or (private.current_user_role() = 'staff' and role = 'farmer')
  );
create policy "profiles_update_own_safe_fields" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
    and operator_id is not distinct from (select p.operator_id from public.profiles p where p.id = (select auth.uid()))
  );
create policy "profiles_owner_manage" on public.profiles
  for all to authenticated
  using (private.current_user_role() = 'owner')
  with check (private.current_user_role() = 'owner');

-- 3. operators
create policy "operators_select_scoped" on public.operators
  for select to authenticated using (
    private.current_user_role() in ('owner', 'staff')
    or (private.current_user_role() = 'operator' and id = private.current_operator_id())
  );
create policy "operators_owner_manage" on public.operators
  for all to authenticated
  using (private.current_user_role() = 'owner')
  with check (private.current_user_role() = 'owner');

-- 4. fleet_units
create policy "fleet_select_authenticated" on public.fleet_units
  for select to authenticated using (true);
create policy "fleet_owner_manage" on public.fleet_units
  for all to authenticated
  using (private.current_user_role() = 'owner')
  with check (private.current_user_role() = 'owner');

-- 5. farmers
create policy "farmers_select_scoped" on public.farmers
  for select to authenticated using (
    private.current_user_role() in ('owner', 'staff')
    or (private.current_user_role() = 'farmer' and profile_id = (select auth.uid()))
  );
create policy "farmers_update_own" on public.farmers
  for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create policy "farmers_owner_staff_manage" on public.farmers
  for all to authenticated
  using (private.current_user_role() in ('owner', 'staff'))
  with check (private.current_user_role() in ('owner', 'staff'));

-- 6. fields
create policy "fields_select_scoped" on public.fields
  for select to authenticated using (
    private.current_user_role() in ('owner', 'staff')
    or farmer_id = private.current_farmer_id()
  );
create policy "fields_farmer_insert_own" on public.fields
  for insert to authenticated
  with check (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id());
create policy "fields_farmer_update_own" on public.fields
  for update to authenticated
  using (farmer_id = private.current_farmer_id())
  with check (farmer_id = private.current_farmer_id());
create policy "fields_farmer_delete_own" on public.fields
  for delete to authenticated
  using (farmer_id = private.current_farmer_id());

-- 7. bookings
create policy "bookings_select_scoped" on public.bookings
  for select to authenticated using (
    private.current_user_role() in ('owner', 'staff')
    or (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id())
    or (private.current_user_role() = 'operator' and operator_id = private.current_operator_id())
  );
create policy "bookings_insert_scoped" on public.bookings
  for insert to authenticated with check (
    (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id())
    or private.current_user_role() in ('owner', 'staff')
  );
create policy "bookings_update_scoped" on public.bookings
  for update to authenticated
  using (
    private.current_user_role() in ('owner', 'staff')
    or (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id())
    or (private.current_user_role() = 'operator' and operator_id = private.current_operator_id())
  )
  with check (
    private.current_user_role() in ('owner', 'staff')
    or (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id())
    or (private.current_user_role() = 'operator' and operator_id = private.current_operator_id())
  );

-- 8. operator_reports
create policy "reports_select_scoped" on public.operator_reports
  for select to authenticated using (
    private.current_user_role() in ('owner', 'staff')
    or (private.current_user_role() = 'operator' and operator_id = private.current_operator_id())
    or exists (
      select 1 from public.bookings b
      where b.id = operator_reports.booking_id and b.farmer_id = private.current_farmer_id()
    )
  );
create policy "reports_operator_insert_own" on public.operator_reports
  for insert to authenticated
  with check (
    private.current_user_role() = 'operator'
    and operator_id = private.current_operator_id()
    and exists (
      select 1 from public.bookings b
      where b.id = operator_reports.booking_id and b.operator_id = private.current_operator_id()
    )
  );

-- 9. diesel_entries
create policy "diesel_select_owner_or_own_operator" on public.diesel_entries
  for select to authenticated using (
    private.current_user_role() = 'owner'
    or (private.current_user_role() = 'operator' and operator_id = private.current_operator_id())
  );
create policy "diesel_insert_operator_or_owner" on public.diesel_entries
  for insert to authenticated
  with check (
    private.current_user_role() = 'owner'
    or (private.current_user_role() = 'operator' and operator_id = private.current_operator_id())
  );

-- 10. bill_items
create policy "bill_items_select_farmer_or_owner" on public.bill_items
  for select to authenticated using (
    private.current_user_role() = 'owner'
    or (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id())
  );
create policy "bill_items_owner_manage" on public.bill_items
  for all to authenticated
  using (private.current_user_role() = 'owner')
  with check (private.current_user_role() = 'owner');

-- 11. payments
create policy "payments_select_farmer_or_owner" on public.payments
  for select to authenticated using (
    private.current_user_role() = 'owner'
    or (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id())
  );
create policy "payments_farmer_insert_own" on public.payments
  for insert to authenticated
  with check (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id());
create policy "payments_owner_manage" on public.payments
  for all to authenticated
  using (private.current_user_role() = 'owner')
  with check (private.current_user_role() = 'owner');

-- 12. tool_rentals
create policy "tools_select_scoped" on public.tool_rentals
  for select to authenticated using (
    private.current_user_role() in ('owner', 'staff')
    or (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id())
  );
create policy "tools_staff_owner_manage" on public.tool_rentals
  for all to authenticated
  using (private.current_user_role() in ('owner', 'staff'))
  with check (private.current_user_role() in ('owner', 'staff'));

-- 13. spare_parts (Owner ONLY)
create policy "spare_parts_owner_only" on public.spare_parts
  for all to authenticated
  using (private.current_user_role() = 'owner')
  with check (private.current_user_role() = 'owner');

-- 14. service_requests (Staff & Owner ONLY)
create policy "requests_staff_owner_only" on public.service_requests
  for all to authenticated
  using (private.current_user_role() in ('owner', 'staff'))
  with check (private.current_user_role() in ('owner', 'staff'));

-- 15. sms_log
create policy "sms_select_scoped" on public.sms_log
  for select to authenticated using (
    private.current_user_role() in ('owner', 'staff')
    or (private.current_user_role() = 'farmer' and farmer_id = private.current_farmer_id())
  );
create policy "sms_staff_owner_insert" on public.sms_log
  for insert to authenticated
  with check (private.current_user_role() in ('owner', 'staff'));
