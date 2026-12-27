-- 003_booking_fixes.sql
-- Fixes:
-- 1. Reject past dates and past time slots (Asia/Kolkata) on new bookings and date/slot changes.
-- 2. Add 'full-day' (06:30-19:30, 390..1170) slot that blocks morning/midday/evening and vice versa.
-- 3. Multi-machine batch booking RPC (create_booking_batch) + read-only availability preview (check_order_availability).
-- RLS remains enabled and no existing data is deleted.

-- 1. Slot bounds & IST past-time helpers in private schema
CREATE OR REPLACE FUNCTION private.slot_bounds(p_slot_id text, OUT start_min integer, OUT end_min integer)
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO ''
AS $function$
BEGIN
  IF p_slot_id = 'morning' THEN
    start_min := 390; end_min := 630;
  ELSIF p_slot_id = 'midday' THEN
    start_min := 660; end_min := 900;
  ELSIF p_slot_id = 'evening' THEN
    start_min := 930; end_min := 1170;
  ELSIF p_slot_id = 'full-day' THEN
    start_min := 390; end_min := 1170;
  ELSE
    RAISE EXCEPTION 'Invalid time slot: %', p_slot_id;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION private.is_slot_past_ist(p_booking_date date, p_start_min integer)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
DECLARE
  v_now_ist timestamp := now() AT TIME ZONE 'Asia/Kolkata';
  v_today date := v_now_ist::date;
  v_now_min integer := extract(hour FROM v_now_ist)::integer * 60 + extract(minute FROM v_now_ist)::integer;
BEGIN
  IF p_booking_date IS NULL THEN
    RETURN true;
  END IF;
  RETURN p_booking_date < v_today OR (p_booking_date = v_today AND v_now_min >= p_start_min);
END;
$function$;

CREATE OR REPLACE FUNCTION private.assert_booking_not_past(p_booking_date date, p_slot_id text)
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
DECLARE
  v_bounds record;
BEGIN
  IF p_booking_date IS NULL THEN
    RAISE EXCEPTION 'Booking date is required.';
  END IF;
  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
  IF private.is_slot_past_ist(p_booking_date, v_bounds.start_min) THEN
    RAISE EXCEPTION 'Cannot book a past date or past time slot (India time).';
  END IF;
END;
$function$;

-- 2. Allow 'full-day' slot on bookings and service_requests
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_slot_id_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_slot_id_check
  CHECK (slot_id = ANY (ARRAY['morning'::text, 'midday'::text, 'evening'::text, 'full-day'::text]));

ALTER TABLE public.service_requests DROP CONSTRAINT IF EXISTS service_requests_slot_id_check;
ALTER TABLE public.service_requests
  ADD CONSTRAINT service_requests_slot_id_check
  CHECK (slot_id = ANY (ARRAY['morning'::text, 'midday'::text, 'evening'::text, 'full-day'::text]));

-- Guard direct date/slot edits on active/queued bookings without blocking operators completing old jobs
CREATE OR REPLACE FUNCTION public.enforce_booking_date_not_past()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status IN ('Confirmed', 'Queued') AND (
    TG_OP = 'INSERT'
    OR NEW.booking_date IS DISTINCT FROM OLD.booking_date
    OR NEW.slot_id IS DISTINCT FROM OLD.slot_id
  ) THEN
    PERFORM private.assert_booking_not_past(NEW.booking_date, NEW.slot_id);
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_booking_date_not_past ON public.bookings;
CREATE TRIGGER trg_booking_date_not_past
  BEFORE INSERT OR UPDATE OF booking_date, slot_id ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_date_not_past();

-- 3. Update check_slot_smart (supports full-day + returns unavailable for past date/slot)
CREATE OR REPLACE FUNCTION public.check_slot_smart(
  p_machine_type_id text,
  p_village text,
  p_booking_date date,
  p_slot_id text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_bounds record;
  v_start_min integer;
  v_end_min integer;
  v_unit record;
  v_tr record;
  v_op record;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
  v_start_min := v_bounds.start_min;
  v_end_min := v_bounds.end_min;

  IF private.is_slot_past_ist(p_booking_date, v_start_min) THEN
    RETURN jsonb_build_object(
      'available', false,
      'isPast', true,
      'assignedMachineId', '',
      'assignedTractorId', null,
      'assignedOperatorId', '',
      'travelMinutes', 0,
      'reason', 'Past date or past time slot cannot be booked (India time).',
      'reasonHi', 'पिछली तारीख या बीत चुके समय स्लॉट की बुकिंग नहीं हो सकती (भारत समय)।'
    );
  END IF;

  FOR v_unit IN
    SELECT * FROM public.fleet_units
    WHERE machine_type_id = p_machine_type_id AND status = 'Operational'
    ORDER BY code
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.booking_date = p_booking_date AND b.status IN ('Confirmed', 'In Progress')
        AND (b.machine_unit_id = v_unit.id OR b.tractor_unit_id = v_unit.id)
        AND v_start_min < b.end_min + private.travel_minutes(b.village, p_village)
        AND b.start_min < v_end_min + private.travel_minutes(b.village, p_village)
    ) THEN
      IF p_machine_type_id = 'seed-drill' THEN
        FOR v_tr IN
          SELECT * FROM public.fleet_units
          WHERE machine_type_id = 'tractor-rotavator' AND status = 'Operational'
          ORDER BY code
        LOOP
          IF NOT EXISTS (
            SELECT 1 FROM public.bookings b
            WHERE b.booking_date = p_booking_date AND b.status IN ('Confirmed', 'In Progress')
              AND (b.machine_unit_id = v_tr.id OR b.tractor_unit_id = v_tr.id)
              AND v_start_min < b.end_min + private.travel_minutes(b.village, p_village)
              AND b.start_min < v_end_min + private.travel_minutes(b.village, p_village)
          ) THEN
            FOR v_op IN
              SELECT * FROM public.operators
              WHERE p_machine_type_id = ANY(specializations)
              ORDER BY id
            LOOP
              IF NOT EXISTS (
                SELECT 1 FROM public.bookings b
                WHERE b.booking_date = p_booking_date AND b.status IN ('Confirmed', 'In Progress')
                  AND b.operator_id = v_op.id
                  AND v_start_min < b.end_min + private.travel_minutes(b.village, p_village)
                  AND b.start_min < v_end_min + private.travel_minutes(b.village, p_village)
              ) THEN
                RETURN jsonb_build_object(
                  'available', true,
                  'assignedMachineId', v_unit.id,
                  'assignedTractorId', v_tr.id,
                  'assignedOperatorId', v_op.id,
                  'travelMinutes', greatest(
                    private.travel_minutes(v_unit.home_village, p_village),
                    private.travel_minutes(v_tr.home_village, p_village)
                  )
                );
              END IF;
            END LOOP;
          END IF;
        END LOOP;
      ELSE
        FOR v_op IN
          SELECT * FROM public.operators
          WHERE p_machine_type_id = ANY(specializations)
          ORDER BY id
        LOOP
          IF NOT EXISTS (
            SELECT 1 FROM public.bookings b
            WHERE b.booking_date = p_booking_date AND b.status IN ('Confirmed', 'In Progress')
              AND b.operator_id = v_op.id
              AND v_start_min < b.end_min + private.travel_minutes(b.village, p_village)
              AND b.start_min < v_end_min + private.travel_minutes(b.village, p_village)
          ) THEN
            RETURN jsonb_build_object(
              'available', true,
              'assignedMachineId', v_unit.id,
              'assignedTractorId', null,
              'assignedOperatorId', v_op.id,
              'travelMinutes', private.travel_minutes(v_unit.home_village, p_village)
            );
          END IF;
        END LOOP;
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'available', false,
    'assignedMachineId', '',
    'assignedTractorId', null,
    'assignedOperatorId', '',
    'travelMinutes', 45,
    'reason', CASE
      WHEN p_slot_id = 'full-day' THEN 'Full Day is blocked because a slot is already taken (or no free machine + operator pair is available).'
      WHEN p_machine_type_id = 'seed-drill' THEN 'No free seed drill + tractor + operator combo including village travel time.'
      ELSE 'No free machine and operator pair including village travel time.'
    END,
    'reasonHi', CASE
      WHEN p_slot_id = 'full-day' THEN 'पूरा दिन उपलब्ध नहीं है क्योंकि कोई स्लॉट पहले से बुक है (या खाली मशीन + ऑपरेटर उपलब्ध नहीं है)।'
      WHEN p_machine_type_id = 'seed-drill' THEN 'गाँव के सफर के समय सहित खाली सीड ड्रिल + ट्रैक्टर + ऑपरेटर उपलब्ध नहीं है।'
      ELSE 'गाँव के सफर के समय सहित कोई खाली मशीन और ऑपरेटर जोड़ी उपलब्ध नहीं है।'
    END
  );
END;
$function$;

-- 4. Update create_booking_smart (past guard + full-day bounds & estimate)
CREATE OR REPLACE FUNCTION public.create_booking_smart(
  p_machine_type_id text,
  p_field_id text,
  p_booking_date date,
  p_slot_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_role text := private.current_user_role();
  v_farmer_id text := private.current_farmer_id();
  v_farmer_name text;
  v_farmer_phone text;
  v_field record;
  v_bounds record;
  v_start_min integer;
  v_end_min integer;
  v_check jsonb;
  v_assigned_unit text;
  v_assigned_tractor text;
  v_assigned_op text;
  v_rate integer;
  v_est integer;
  v_id text := 'BK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_status text;
  v_reason text;
  v_reason_hi text;
  v_qpos bigint;
BEGIN
  IF v_role <> 'farmer' OR v_farmer_id IS NULL THEN
    RAISE EXCEPTION 'Only signed-in farmers can create farmer bookings.';
  END IF;

  SELECT name, phone INTO v_farmer_name, v_farmer_phone FROM public.farmers WHERE id = v_farmer_id;
  SELECT * INTO v_field FROM public.fields WHERE id = p_field_id AND farmer_id = v_farmer_id;
  IF v_field IS NULL THEN RAISE EXCEPTION 'Selected field not found.'; END IF;

  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
  v_start_min := v_bounds.start_min;
  v_end_min := v_bounds.end_min;
  PERFORM private.assert_booking_not_past(p_booking_date, p_slot_id);

  PERFORM pg_advisory_xact_lock(hashtext(p_booking_date::text || '_fleet'));

  v_check := public.check_slot_smart(p_machine_type_id, v_field.village, p_booking_date, p_slot_id);
  IF (v_check->>'available')::boolean THEN
    v_assigned_unit := v_check->>'assignedMachineId';
    v_assigned_tractor := NULLIF(v_check->>'assignedTractorId', '');
    v_assigned_op := v_check->>'assignedOperatorId';
    v_status := 'Confirmed';
  ELSE
    SELECT id INTO v_assigned_unit FROM public.fleet_units WHERE machine_type_id = p_machine_type_id ORDER BY code LIMIT 1;
    IF p_machine_type_id = 'seed-drill' THEN
      SELECT id INTO v_assigned_tractor FROM public.fleet_units WHERE machine_type_id = 'tractor-rotavator' ORDER BY code LIMIT 1;
    END IF;
    SELECT id INTO v_assigned_op FROM public.operators WHERE p_machine_type_id = ANY(specializations) ORDER BY id LIMIT 1;
    v_status := 'Queued';
    v_reason := v_check->>'reason';
    v_reason_hi := v_check->>'reasonHi';
  END IF;

  v_rate := CASE p_machine_type_id
    WHEN 'tractor-rotavator' THEN 1000
    WHEN 'seed-drill' THEN 900
    WHEN 'combine-harvester' THEN 2000
    ELSE NULL
  END;
  v_est := CASE
    WHEN v_rate IS NULL THEN NULL
    WHEN p_machine_type_id = 'tractor-rotavator' THEN
      CASE WHEN p_slot_id = 'full-day' THEN v_rate * 9 ELSE v_rate * 3 END
    ELSE round(v_rate * v_field.acres)::integer
  END;

  INSERT INTO public.bookings (
    id, farmer_id, farmer_label, machine_type_id, machine_unit_id, tractor_unit_id, operator_id,
    field_id, field_name, village, crop, acres, booking_date, slot_id, start_min, end_min,
    status, estimated_amount, farmer_confirmed, conflict_reason, conflict_reason_hi, straw_reaper_suggested
  ) VALUES (
    v_id, v_farmer_id, v_farmer_name, p_machine_type_id, v_assigned_unit, v_assigned_tractor, v_assigned_op,
    v_field.id, v_field.name, v_field.village, v_field.crop, v_field.acres, p_booking_date, p_slot_id,
    v_start_min, v_end_min, v_status, v_est, false, v_reason, v_reason_hi, (p_machine_type_id = 'combine-harvester')
  );

  IF v_status = 'Queued' THEN
    SELECT count(*) INTO v_qpos FROM public.bookings
    WHERE status = 'Queued' AND booking_date = p_booking_date AND machine_type_id = p_machine_type_id;
  END IF;

  INSERT INTO public.sms_log (id, farmer_id, to_phone, message, message_hi, kind)
  VALUES (
    'SMS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    v_farmer_id, v_farmer_phone,
    CASE WHEN v_status = 'Queued'
      THEN 'Demo SMS: ' || v_id || ' joined the fair queue #' || v_qpos || ' (' || p_booking_date || ').'
      ELSE 'Demo SMS: Booking ' || v_id || ' confirmed (' || v_assigned_unit || coalesce(' + ' || v_assigned_tractor, '') || ', ' || p_booking_date || ').'
    END,
    CASE WHEN v_status = 'Queued'
      THEN 'डेमो SMS: ' || v_id || ' निष्पक्ष कतार #' || v_qpos || ' में जुड़ गया (' || p_booking_date || ')।'
      ELSE 'डेमो SMS: बुकिंग ' || v_id || ' पक्की हुई (' || v_assigned_unit || coalesce(' + ' || v_assigned_tractor, '') || ', ' || p_booking_date || ')।'
    END,
    'booking'
  );

  RETURN jsonb_build_object(
    'id', v_id,
    'status', v_status,
    'machineUnitId', v_assigned_unit,
    'tractorUnitId', v_assigned_tractor,
    'operatorId', v_assigned_op,
    'wasQueued', v_status = 'Queued',
    'queuePosition', v_qpos,
    'estimatedAmount', v_est,
    'showStrawReaperSuggestion', p_machine_type_id = 'combine-harvester'
  );
END;
$function$;

-- 5. Update create_booking_from_request (past guard + full-day bounds & estimate)
CREATE OR REPLACE FUNCTION public.create_booking_from_request(
  p_request_id text,
  p_agreed_rate integer DEFAULT NULL::integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_role text := private.current_user_role();
  v_req record;
  v_farmer record;
  v_farmer_id text;
  v_bounds record;
  v_start_min integer;
  v_end_min integer;
  v_check jsonb;
  v_unit text;
  v_tractor text;
  v_op text;
  v_status text;
  v_reason text;
  v_reason_hi text;
  v_rate integer;
  v_est integer;
  v_id text := 'BK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
BEGIN
  IF v_role NOT IN ('owner', 'staff') THEN RAISE EXCEPTION 'Only owner or staff can convert requests.'; END IF;
  IF v_role <> 'owner' AND p_agreed_rate IS NOT NULL THEN
    RAISE EXCEPTION 'Only the owner can set or change rental rates.';
  END IF;
  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id;
  IF v_req IS NULL THEN RAISE EXCEPTION 'Request not found.'; END IF;
  IF v_req.status = 'Booked' THEN RAISE EXCEPTION 'Request already converted to a booking.'; END IF;

  SELECT * INTO v_bounds FROM private.slot_bounds(v_req.slot_id);
  v_start_min := v_bounds.start_min;
  v_end_min := v_bounds.end_min;
  PERFORM private.assert_booking_not_past(v_req.preferred_date, v_req.slot_id);

  SELECT * INTO v_farmer FROM public.farmers WHERE phone = v_req.phone OR lower(name) = lower(v_req.farmer_name) LIMIT 1;
  IF v_farmer IS NULL THEN
    v_farmer_id := 'FRM-REQ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    INSERT INTO public.farmers (id, name, name_hi, phone, village, primary_crop, member_since)
    VALUES (v_farmer_id, v_req.farmer_name, v_req.farmer_name_hi, v_req.phone, v_req.village, 'Wheat', (now() AT TIME ZONE 'Asia/Kolkata')::date);
  ELSE
    v_farmer_id := v_farmer.id;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_req.preferred_date::text || '_fleet'));
  v_check := public.check_slot_smart(v_req.machine_type_id, v_req.village, v_req.preferred_date, v_req.slot_id);
  IF (v_check->>'available')::boolean THEN
    v_unit := v_check->>'assignedMachineId';
    v_tractor := NULLIF(v_check->>'assignedTractorId', '');
    v_op := v_check->>'assignedOperatorId';
    v_status := 'Confirmed';
  ELSE
    SELECT id INTO v_unit FROM public.fleet_units WHERE machine_type_id = v_req.machine_type_id ORDER BY code LIMIT 1;
    IF v_req.machine_type_id = 'seed-drill' THEN
      SELECT id INTO v_tractor FROM public.fleet_units WHERE machine_type_id = 'tractor-rotavator' ORDER BY code LIMIT 1;
    END IF;
    SELECT id INTO v_op FROM public.operators WHERE v_req.machine_type_id = ANY(specializations) ORDER BY id LIMIT 1;
    v_status := 'Queued';
    v_reason := v_check->>'reason';
    v_reason_hi := v_check->>'reasonHi';
  END IF;

  v_rate := coalesce(p_agreed_rate, CASE v_req.machine_type_id WHEN 'tractor-rotavator' THEN 1000 WHEN 'seed-drill' THEN 900 WHEN 'combine-harvester' THEN 2000 ELSE NULL END);
  v_est := CASE
    WHEN v_rate IS NULL THEN NULL
    WHEN v_req.machine_type_id = 'tractor-rotavator' THEN
      CASE WHEN v_req.slot_id = 'full-day' THEN v_rate * 9 ELSE v_rate * 3 END
    ELSE round(v_rate * v_req.acres)::integer
  END;

  INSERT INTO public.bookings (
    id, farmer_id, farmer_label, machine_type_id, machine_unit_id, tractor_unit_id, operator_id,
    field_name, village, crop, acres, booking_date, slot_id, start_min, end_min,
    status, estimated_amount, farmer_confirmed, conflict_reason, conflict_reason_hi, agreed_rate, straw_reaper_suggested
  ) VALUES (
    v_id, v_farmer_id, v_req.farmer_name, v_req.machine_type_id, v_unit, v_tractor, v_op,
    v_req.channel || ' Request Plot', v_req.village, 'Wheat', v_req.acres, v_req.preferred_date, v_req.slot_id,
    v_start_min, v_end_min, v_status, v_est, false, v_reason, v_reason_hi, p_agreed_rate, (v_req.machine_type_id = 'combine-harvester')
  );

  UPDATE public.service_requests SET status = 'Booked' WHERE id = p_request_id;
  INSERT INTO public.sms_log (id, farmer_id, to_phone, message, message_hi, kind)
  VALUES (
    'SMS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)), v_farmer_id, v_req.phone,
    'Demo SMS: ' || v_req.channel || ' request ' || p_request_id || ' converted to ' || v_id || ' (' || v_status || ').',
    'डेमो SMS: ' || v_req.channel || ' अनुरोध ' || p_request_id || ' से बुकिंग ' || v_id || ' बन गई (' || v_status || ')।',
    'booking'
  );
  RETURN jsonb_build_object('ok', true, 'bookingId', v_id, 'status', v_status, 'machineUnitId', v_unit, 'tractorUnitId', v_tractor, 'estimatedAmount', v_est);
END;
$function$;

-- 6. Update create_group_booking (past guard + full-day bounds & estimate)
CREATE OR REPLACE FUNCTION public.create_group_booking(
  p_sarpanch_name text,
  p_village text,
  p_machine_type_id text,
  p_group_size integer,
  p_total_acres numeric,
  p_booking_date date,
  p_slot_id text,
  p_agreed_rate integer DEFAULT NULL::integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_role text := private.current_user_role();
  v_owner_rate integer;
  v_effective_rate integer;
  v_bounds record;
  v_start_min integer;
  v_end_min integer;
  v_check jsonb;
  v_unit text;
  v_tractor text;
  v_op text;
  v_status text;
  v_reason text;
  v_reason_hi text;
  v_farmer_id text;
  v_id text := 'GRP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
  v_est integer;
BEGIN
  IF v_role NOT IN ('owner', 'staff') THEN
    RAISE EXCEPTION 'Only owner or staff can create Sarpanch group bookings.';
  END IF;
  IF p_group_size < 2 THEN
    RAISE EXCEPTION 'Group booking requires at least 2 farmers.';
  END IF;

  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
  v_start_min := v_bounds.start_min;
  v_end_min := v_bounds.end_min;
  PERFORM private.assert_booking_not_past(p_booking_date, p_slot_id);

  SELECT nullif((group_agreed_rates->>p_machine_type_id), '')::integer
    INTO v_owner_rate
  FROM public.app_settings WHERE id = 1;

  IF v_role = 'staff' THEN
    IF v_owner_rate IS NULL OR v_owner_rate <= 0 THEN
      RAISE EXCEPTION 'No agreed group rate is set for %. Ask the Owner to set one first.', p_machine_type_id;
    END IF;
    IF p_agreed_rate IS NOT NULL AND p_agreed_rate <> v_owner_rate THEN
      RAISE EXCEPTION 'Staff cannot change the agreed group rate (Owner rate is ₹%).', v_owner_rate;
    END IF;
    v_effective_rate := v_owner_rate;
  ELSE
    IF p_agreed_rate IS NOT NULL AND p_agreed_rate > 0 THEN
      v_effective_rate := p_agreed_rate;
      UPDATE public.app_settings
      SET group_agreed_rates = jsonb_set(coalesce(group_agreed_rates, '{}'::jsonb), ARRAY[p_machine_type_id], to_jsonb(p_agreed_rate), true),
          updated_at = now()
      WHERE id = 1;
    ELSIF v_owner_rate IS NOT NULL AND v_owner_rate > 0 THEN
      v_effective_rate := v_owner_rate;
    ELSE
      RAISE EXCEPTION 'Please set an agreed group rate for % before booking.', p_machine_type_id;
    END IF;
  END IF;

  SELECT id INTO v_farmer_id FROM public.farmers ORDER BY created_at LIMIT 1;
  PERFORM pg_advisory_xact_lock(hashtext(p_booking_date::text || '_fleet'));
  v_check := public.check_slot_smart(p_machine_type_id, p_village, p_booking_date, p_slot_id);
  IF (v_check->>'available')::boolean THEN
    v_unit := v_check->>'assignedMachineId';
    v_tractor := NULLIF(v_check->>'assignedTractorId', '');
    v_op := v_check->>'assignedOperatorId';
    v_status := 'Confirmed';
  ELSE
    SELECT id INTO v_unit FROM public.fleet_units WHERE machine_type_id = p_machine_type_id ORDER BY code LIMIT 1;
    IF p_machine_type_id = 'seed-drill' THEN
      SELECT id INTO v_tractor FROM public.fleet_units WHERE machine_type_id = 'tractor-rotavator' ORDER BY code LIMIT 1;
    END IF;
    SELECT id INTO v_op FROM public.operators WHERE p_machine_type_id = ANY(specializations) ORDER BY id LIMIT 1;
    v_status := 'Queued';
    v_reason := v_check->>'reason';
    v_reason_hi := v_check->>'reasonHi';
  END IF;

  v_est := CASE
    WHEN p_machine_type_id = 'tractor-rotavator' THEN
      CASE WHEN p_slot_id = 'full-day' THEN v_effective_rate * 12 ELSE v_effective_rate * 4 END
    ELSE round(v_effective_rate * greatest(1, p_total_acres))::integer
  END;

  INSERT INTO public.bookings (
    id, farmer_id, farmer_label, machine_type_id, machine_unit_id, tractor_unit_id, operator_id,
    field_name, village, crop, acres, booking_date, slot_id, start_min, end_min,
    status, estimated_amount, farmer_confirmed, conflict_reason, conflict_reason_hi,
    is_group_booking, group_size, agreed_rate, straw_reaper_suggested
  ) VALUES (
    v_id, v_farmer_id, 'Sarpanch Group: ' || trim(p_sarpanch_name) || ' (' || p_group_size || ')',
    p_machine_type_id, v_unit, v_tractor, v_op,
    'Group Cluster (' || p_group_size || ' farms)', p_village, 'Wheat', greatest(1, p_total_acres),
    p_booking_date, p_slot_id, v_start_min, v_end_min,
    v_status, v_est, false, v_reason, v_reason_hi,
    true, p_group_size, v_effective_rate, (p_machine_type_id = 'combine-harvester')
  );

  RETURN jsonb_build_object(
    'ok', true, 'id', v_id, 'status', v_status,
    'machineUnitId', v_unit, 'tractorUnitId', v_tractor,
    'operatorId', v_op, 'agreedRate', v_effective_rate, 'estimatedAmount', v_est
  );
END;
$function$;

-- 7. Update rain_reschedule_smart (respect full-day bounds + block past destination date)
CREATE OR REPLACE FUNCTION public.rain_reschedule_smart(p_date date)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_role text := private.current_user_role();
  v_next date := p_date + 1;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_bk record;
  v_slot text;
  v_slots text[];
  v_bounds record;
  v_check jsonb;
  v_placed boolean;
  v_moved integer := 0;
  v_queued integer := 0;
  v_failed integer := 0;
  v_phone text;
BEGIN
  IF v_role NOT IN ('owner', 'staff') THEN
    RAISE EXCEPTION 'Only owner or staff can run rain reschedule.';
  END IF;
  IF v_next < v_today THEN
    RAISE EXCEPTION 'Cannot reschedule bookings to a past date (India time).';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_next::text || '_fleet'));

  FOR v_bk IN
    SELECT * FROM public.bookings
    WHERE booking_date = p_date AND status = 'Confirmed'
    ORDER BY created_at ASC, start_min ASC
  LOOP
    BEGIN
      SELECT phone INTO v_phone FROM public.farmers WHERE id = v_bk.farmer_id;
      v_placed := false;
      IF v_bk.slot_id = 'full-day' THEN
        v_slots := ARRAY['full-day'];
      ELSE
        v_slots := ARRAY[v_bk.slot_id, 'morning', 'midday', 'evening'];
      END IF;

      FOREACH v_slot IN ARRAY v_slots LOOP
        v_check := public.check_slot_smart(v_bk.machine_type_id, v_bk.village, v_next, v_slot);
        IF (v_check->>'available')::boolean THEN
          SELECT * INTO v_bounds FROM private.slot_bounds(v_slot);

          UPDATE public.bookings
          SET booking_date = v_next,
              slot_id = v_slot,
              start_min = v_bounds.start_min,
              end_min = v_bounds.end_min,
              machine_unit_id = v_check->>'assignedMachineId',
              tractor_unit_id = NULLIF(v_check->>'assignedTractorId', ''),
              operator_id = v_check->>'assignedOperatorId',
              conflict_reason = NULL,
              conflict_reason_hi = NULL
          WHERE id = v_bk.id;

          INSERT INTO public.sms_log (id, farmer_id, to_phone, message, message_hi, kind, is_simulated)
          VALUES (
            'SMS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
            v_bk.farmer_id, coalesce(v_phone, ''),
            'Demo SMS (Rain Reschedule): Booking ' || v_bk.id || ' moved to ' || v_next || ' (' || v_slot || ', ' || (v_check->>'assignedMachineId') || ').',
            'डेमो SMS (बारिश रीशेड्यूल): बुकिंग ' || v_bk.id || ' को ' || v_next || ' (' || v_slot || ', ' || (v_check->>'assignedMachineId') || ') पर शिफ्ट किया गया।',
            'rain_reschedule', true
          );
          v_placed := true;
          v_moved := v_moved + 1;
          EXIT;
        END IF;
      END LOOP;

      IF NOT v_placed THEN
        UPDATE public.bookings
        SET booking_date = v_next,
            status = 'Queued',
            conflict_reason = 'Rain rescheduled — no free slot/machine/operator on ' || v_next || ', added to fair queue.',
            conflict_reason_hi = 'बारिश रीशेड्यूल — ' || v_next || ' को खाली स्लॉट नहीं मिला, निष्पक्ष कतार में जोड़ा गया।'
        WHERE id = v_bk.id;

        INSERT INTO public.sms_log (id, farmer_id, to_phone, message, message_hi, kind, is_simulated)
        VALUES (
          'SMS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
          v_bk.farmer_id, coalesce(v_phone, ''),
          'Demo SMS (Rain Reschedule): Booking ' || v_bk.id || ' could not fit on ' || v_next || ' and joined the fair queue.',
          'डेमो SMS (बारिश रीशेड्यूल): बुकिंग ' || v_bk.id || ' को ' || v_next || ' की निष्पक्ष कतार में जोड़ा गया।',
          'rain_reschedule', true
        );
        v_queued := v_queued + 1;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_failed := v_failed + 1;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'fromDate', p_date,
    'toDate', v_next,
    'movedCount', v_moved,
    'queuedCount', v_queued,
    'failedCount', v_failed,
    'notifiedCount', v_moved + v_queued
  );
END;
$function$;

-- 8. Read-only multi-machine availability preview (no PII exposed)
CREATE OR REPLACE FUNCTION public.check_order_availability(
  p_items jsonb,
  p_village text,
  p_booking_date date,
  p_slot_id text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_bounds record;
  v_start_min integer;
  v_end_min integer;
  v_used_units text[] := ARRAY[]::text[];
  v_used_ops text[] := ARRAY[]::text[];
  v_results jsonb := '[]'::jsonb;
  v_item jsonb;
  v_type text;
  v_qty integer;
  v_i integer;
  v_confirmed integer;
  v_queued integer;
  v_unit record;
  v_tr record;
  v_op record;
  v_found boolean;
  v_max_travel integer := 0;
  v_total_confirmed integer := 0;
  v_total_queued integer := 0;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
  v_start_min := v_bounds.start_min;
  v_end_min := v_bounds.end_min;

  IF private.is_slot_past_ist(p_booking_date, v_start_min) THEN
    RETURN jsonb_build_object(
      'isPast', true,
      'allAvailable', false,
      'confirmedCount', 0,
      'queuedCount', 0,
      'travelMinutes', 0,
      'items', '[]'::jsonb,
      'reason', 'Past date or past time slot cannot be booked (India time).',
      'reasonHi', 'पिछली तारीख या बीत चुके समय स्लॉट की बुकिंग नहीं हो सकती (भारत समय)।'
    );
  END IF;

  IF jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'p_items must be a JSON array.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_type := v_item->>'machineTypeId';
    v_qty := greatest(0, least(10, coalesce((v_item->>'quantity')::integer, 0)));
    IF v_qty = 0 THEN CONTINUE; END IF;
    v_confirmed := 0;
    v_queued := 0;

    FOR v_i IN 1..v_qty LOOP
      v_found := false;
      FOR v_unit IN
        SELECT * FROM public.fleet_units
        WHERE machine_type_id = v_type AND status = 'Operational'
          AND NOT (id = ANY(v_used_units))
        ORDER BY code
      LOOP
        IF NOT EXISTS (
          SELECT 1 FROM public.bookings b
          WHERE b.booking_date = p_booking_date AND b.status IN ('Confirmed', 'In Progress')
            AND (b.machine_unit_id = v_unit.id OR b.tractor_unit_id = v_unit.id)
            AND v_start_min < b.end_min + private.travel_minutes(b.village, p_village)
            AND b.start_min < v_end_min + private.travel_minutes(b.village, p_village)
        ) THEN
          IF v_type = 'seed-drill' THEN
            FOR v_tr IN
              SELECT * FROM public.fleet_units
              WHERE machine_type_id = 'tractor-rotavator' AND status = 'Operational'
                AND NOT (id = ANY(v_used_units))
              ORDER BY code
            LOOP
              IF NOT EXISTS (
                SELECT 1 FROM public.bookings b
                WHERE b.booking_date = p_booking_date AND b.status IN ('Confirmed', 'In Progress')
                  AND (b.machine_unit_id = v_tr.id OR b.tractor_unit_id = v_tr.id)
                  AND v_start_min < b.end_min + private.travel_minutes(b.village, p_village)
                  AND b.start_min < v_end_min + private.travel_minutes(b.village, p_village)
              ) THEN
                FOR v_op IN
                  SELECT * FROM public.operators
                  WHERE v_type = ANY(specializations)
                    AND NOT (id = ANY(v_used_ops))
                  ORDER BY id
                LOOP
                  IF NOT EXISTS (
                    SELECT 1 FROM public.bookings b
                    WHERE b.booking_date = p_booking_date AND b.status IN ('Confirmed', 'In Progress')
                      AND b.operator_id = v_op.id
                      AND v_start_min < b.end_min + private.travel_minutes(b.village, p_village)
                      AND b.start_min < v_end_min + private.travel_minutes(b.village, p_village)
                  ) THEN
                    v_used_units := array_append(array_append(v_used_units, v_unit.id), v_tr.id);
                    v_used_ops := array_append(v_used_ops, v_op.id);
                    v_max_travel := greatest(
                      v_max_travel,
                      private.travel_minutes(v_unit.home_village, p_village),
                      private.travel_minutes(v_tr.home_village, p_village)
                    );
                    v_found := true;
                    EXIT;
                  END IF;
                END LOOP;
                EXIT WHEN v_found;
              END IF;
            END LOOP;
          ELSE
            FOR v_op IN
              SELECT * FROM public.operators
              WHERE v_type = ANY(specializations)
                AND NOT (id = ANY(v_used_ops))
              ORDER BY id
            LOOP
              IF NOT EXISTS (
                SELECT 1 FROM public.bookings b
                WHERE b.booking_date = p_booking_date AND b.status IN ('Confirmed', 'In Progress')
                  AND b.operator_id = v_op.id
                  AND v_start_min < b.end_min + private.travel_minutes(b.village, p_village)
                  AND b.start_min < v_end_min + private.travel_minutes(b.village, p_village)
              ) THEN
                v_used_units := array_append(v_used_units, v_unit.id);
                v_used_ops := array_append(v_used_ops, v_op.id);
                v_max_travel := greatest(v_max_travel, private.travel_minutes(v_unit.home_village, p_village));
                v_found := true;
                EXIT;
              END IF;
            END LOOP;
          END IF;
          EXIT WHEN v_found;
        END IF;
      END LOOP;

      IF v_found THEN
        v_confirmed := v_confirmed + 1;
        v_total_confirmed := v_total_confirmed + 1;
      ELSE
        v_queued := v_queued + 1;
        v_total_queued := v_total_queued + 1;
      END IF;
    END LOOP;

    v_results := v_results || jsonb_build_object(
      'machineTypeId', v_type,
      'requested', v_qty,
      'available', v_confirmed,
      'queued', v_queued
    );
  END LOOP;

  RETURN jsonb_build_object(
    'isPast', false,
    'allAvailable', v_total_queued = 0 AND v_total_confirmed > 0,
    'confirmedCount', v_total_confirmed,
    'queuedCount', v_total_queued,
    'travelMinutes', v_max_travel,
    'items', v_results
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.check_order_availability(jsonb, text, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_order_availability(jsonb, text, date, text) TO authenticated;

-- 9. Atomic multi-machine booking RPC: one booking row per machine, distinct unit/operator/tractor
CREATE OR REPLACE FUNCTION public.create_booking_batch(
  p_items jsonb,
  p_field_id text,
  p_booking_date date,
  p_slot_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_role text := private.current_user_role();
  v_farmer_id text := private.current_farmer_id();
  v_farmer_name text;
  v_farmer_phone text;
  v_field record;
  v_bounds record;
  v_start_min integer;
  v_end_min integer;
  v_item jsonb;
  v_type text;
  v_qty integer;
  v_total_qty integer := 0;
  v_i integer;
  v_check jsonb;
  v_assigned_unit text;
  v_assigned_tractor text;
  v_assigned_op text;
  v_rate integer;
  v_est integer;
  v_total_est integer := 0;
  v_has_ask boolean := false;
  v_id text;
  v_status text;
  v_reason text;
  v_reason_hi text;
  v_qpos bigint;
  v_created jsonb := '[]'::jsonb;
  v_confirmed_count integer := 0;
  v_queued_count integer := 0;
  v_show_straw boolean := false;
  v_confirmed_ids text[] := ARRAY[]::text[];
  v_queued_ids text[] := ARRAY[]::text[];
BEGIN
  IF v_role <> 'farmer' OR v_farmer_id IS NULL THEN
    RAISE EXCEPTION 'Only signed-in farmers can create farmer bookings.';
  END IF;

  SELECT name, phone INTO v_farmer_name, v_farmer_phone FROM public.farmers WHERE id = v_farmer_id;
  SELECT * INTO v_field FROM public.fields WHERE id = p_field_id AND farmer_id = v_farmer_id;
  IF v_field IS NULL THEN RAISE EXCEPTION 'Selected field not found.'; END IF;

  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
  v_start_min := v_bounds.start_min;
  v_end_min := v_bounds.end_min;
  PERFORM private.assert_booking_not_past(p_booking_date, p_slot_id);

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Please select at least one machine.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_type := v_item->>'machineTypeId';
    IF v_type NOT IN ('tractor-rotavator', 'seed-drill', 'combine-harvester', 'straw-reaper') THEN
      RAISE EXCEPTION 'Invalid machine type: %', v_type;
    END IF;
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    IF v_qty < 0 OR v_qty > 10 THEN
      RAISE EXCEPTION 'Quantity must be between 0 and 10 per machine type.';
    END IF;
    v_total_qty := v_total_qty + v_qty;
  END LOOP;

  IF v_total_qty = 0 THEN
    RAISE EXCEPTION 'Please select at least one machine.';
  END IF;
  IF v_total_qty > 20 THEN
    RAISE EXCEPTION 'Maximum 20 machines per order.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_booking_date::text || '_fleet'));

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_type := v_item->>'machineTypeId';
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    IF v_qty <= 0 THEN CONTINUE; END IF;

    v_rate := CASE v_type
      WHEN 'tractor-rotavator' THEN 1000
      WHEN 'seed-drill' THEN 900
      WHEN 'combine-harvester' THEN 2000
      ELSE NULL
    END;

    IF v_type = 'combine-harvester' THEN
      v_show_straw := true;
    END IF;

    FOR v_i IN 1..v_qty LOOP
      v_id := 'BK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
      v_qpos := NULL;
      v_reason := NULL;
      v_reason_hi := NULL;

      -- Immediately inserts inside the loop, so subsequent iterations see earlier allocations.
      v_check := public.check_slot_smart(v_type, v_field.village, p_booking_date, p_slot_id);
      IF (v_check->>'available')::boolean THEN
        v_assigned_unit := v_check->>'assignedMachineId';
        v_assigned_tractor := NULLIF(v_check->>'assignedTractorId', '');
        v_assigned_op := v_check->>'assignedOperatorId';
        v_status := 'Confirmed';
        v_confirmed_count := v_confirmed_count + 1;
        v_confirmed_ids := array_append(v_confirmed_ids, v_id);
      ELSE
        SELECT id INTO v_assigned_unit FROM public.fleet_units WHERE machine_type_id = v_type ORDER BY code LIMIT 1;
        v_assigned_tractor := NULL;
        IF v_type = 'seed-drill' THEN
          SELECT id INTO v_assigned_tractor FROM public.fleet_units WHERE machine_type_id = 'tractor-rotavator' ORDER BY code LIMIT 1;
        END IF;
        SELECT id INTO v_assigned_op FROM public.operators WHERE v_type = ANY(specializations) ORDER BY id LIMIT 1;
        v_status := 'Queued';
        v_reason := v_check->>'reason';
        v_reason_hi := v_check->>'reasonHi';
        v_queued_count := v_queued_count + 1;
        v_queued_ids := array_append(v_queued_ids, v_id);
      END IF;

      v_est := CASE
        WHEN v_rate IS NULL THEN NULL
        WHEN v_type = 'tractor-rotavator' THEN
          CASE WHEN p_slot_id = 'full-day' THEN v_rate * 9 ELSE v_rate * 3 END
        ELSE round(v_rate * v_field.acres)::integer
      END;

      IF v_est IS NULL THEN
        v_has_ask := true;
      ELSE
        v_total_est := v_total_est + v_est;
      END IF;

      INSERT INTO public.bookings (
        id, farmer_id, farmer_label, machine_type_id, machine_unit_id, tractor_unit_id, operator_id,
        field_id, field_name, village, crop, acres, booking_date, slot_id, start_min, end_min,
        status, estimated_amount, farmer_confirmed, conflict_reason, conflict_reason_hi, straw_reaper_suggested
      ) VALUES (
        v_id, v_farmer_id, v_farmer_name, v_type, v_assigned_unit, v_assigned_tractor, v_assigned_op,
        v_field.id, v_field.name, v_field.village, v_field.crop, v_field.acres, p_booking_date, p_slot_id,
        v_start_min, v_end_min, v_status, v_est, false, v_reason, v_reason_hi, (v_type = 'combine-harvester')
      );

      IF v_status = 'Queued' THEN
        SELECT count(*) INTO v_qpos FROM public.bookings
        WHERE status = 'Queued' AND booking_date = p_booking_date AND machine_type_id = v_type;
      END IF;

      v_created := v_created || jsonb_build_object(
        'id', v_id,
        'machineTypeId', v_type,
        'status', v_status,
        'machineUnitId', v_assigned_unit,
        'tractorUnitId', v_assigned_tractor,
        'operatorId', v_assigned_op,
        'wasQueued', v_status = 'Queued',
        'queuePosition', v_qpos,
        'estimatedAmount', v_est,
        'conflictReason', v_reason,
        'conflictReasonHi', v_reason_hi
      );
    END LOOP;
  END LOOP;

  INSERT INTO public.sms_log (id, farmer_id, to_phone, message, message_hi, kind)
  VALUES (
    'SMS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    v_farmer_id, v_farmer_phone,
    'Demo SMS: Order for ' || p_booking_date || ' (' || p_slot_id || ') — '
      || v_confirmed_count || ' confirmed'
      || CASE WHEN v_confirmed_count > 0 THEN ' [' || array_to_string(v_confirmed_ids, ', ') || ']' ELSE '' END
      || CASE WHEN v_queued_count > 0 THEN ', ' || v_queued_count || ' queued [' || array_to_string(v_queued_ids, ', ') || ']' ELSE '' END
      || '.',
    'डेमो SMS: ' || p_booking_date || ' (' || p_slot_id || ') ऑर्डर — '
      || v_confirmed_count || ' पक्की'
      || CASE WHEN v_confirmed_count > 0 THEN ' [' || array_to_string(v_confirmed_ids, ', ') || ']' ELSE '' END
      || CASE WHEN v_queued_count > 0 THEN ', ' || v_queued_count || ' कतार में [' || array_to_string(v_queued_ids, ', ') || ']' ELSE '' END
      || '।',
    'booking'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'bookings', v_created,
    'confirmedCount', v_confirmed_count,
    'queuedCount', v_queued_count,
    'totalEstimate', CASE WHEN v_total_est = 0 AND v_has_ask THEN NULL ELSE v_total_est END,
    'hasAskForRate', v_has_ask,
    'showStrawReaperSuggestion', v_show_straw
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_booking_batch(jsonb, text, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_batch(jsonb, text, date, text) TO authenticated;
