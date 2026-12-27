-- 004_slot_capacity_no_autoqueue.sql
-- 1. Add public.get_slot_capacity(p_items, p_village, p_booking_date, p_slot_id)
--    returning exact "free" (max assignable for each type given the OTHER items in p_items)
--    and "total" (fleet size) accounting for booked units, attached tractors, operators,
--    village travel time, and Full Day overlap.
-- 2. Enforce strict no-auto-queue in create_booking_batch (always raises if over capacity)
--    and create_booking_smart (raises unless p_join_waitlist = true).
-- 3. Keep RLS on and do not delete existing data.

-- Helper: returns how many of p_target_type can be assigned when p_other_items are also allocated.
-- Most-constrained-first ordering ensures seed drills reserve tractors before tractor-rotavator
-- and combine harvesters reserve shared operators before tractor-rotavator.
CREATE OR REPLACE FUNCTION private.simulate_max_assignable(
  p_target_type text,
  p_other_items jsonb,
  p_village text,
  p_booking_date date,
  p_slot_id text
)
RETURNS integer
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
DECLARE
  v_bounds record;
  v_start_min integer;
  v_end_min integer;
  v_used_units text[] := ARRAY[]::text[];
  v_used_ops text[] := ARRAY[]::text[];
  v_order text[] := ARRAY['seed-drill', 'combine-harvester', 'straw-reaper', 'tractor-rotavator'];
  v_type text;
  v_qty integer;
  v_i integer;
  v_unit record;
  v_tr record;
  v_op record;
  v_found boolean;
  v_count integer := 0;
BEGIN
  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
  v_start_min := v_bounds.start_min;
  v_end_min := v_bounds.end_min;

  IF private.is_slot_past_ist(p_booking_date, v_start_min) THEN
    RETURN 0;
  END IF;

  -- First reserve ALL other selected items (excluding p_target_type)
  FOREACH v_type IN ARRAY v_order LOOP
    IF v_type = p_target_type THEN CONTINUE; END IF;
    SELECT coalesce(sum(greatest(0, (it->>'quantity')::integer)), 0)
      INTO v_qty
    FROM jsonb_array_elements(coalesce(p_other_items, '[]'::jsonb)) it
    WHERE it->>'machineTypeId' = v_type;

    IF v_qty <= 0 THEN CONTINUE; END IF;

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
              ORDER BY (v_type = 'tractor-rotavator' AND ('seed-drill' = ANY(specializations))) ASC,
                       coalesce(array_length(specializations, 1), 0) ASC,
                       id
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
                v_found := true;
                EXIT;
              END IF;
            END LOOP;
          END IF;
          EXIT WHEN v_found;
        END IF;
      END LOOP;
      -- Even if other item couldn't fit, keep scanning remaining
    END LOOP;
  END LOOP;

  -- Now count max assignable units of p_target_type
  LOOP
    v_found := false;
    FOR v_unit IN
      SELECT * FROM public.fleet_units
      WHERE machine_type_id = p_target_type AND status = 'Operational'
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
        IF p_target_type = 'seed-drill' THEN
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
                WHERE p_target_type = ANY(specializations)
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
                  v_count := v_count + 1;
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
            WHERE p_target_type = ANY(specializations)
              AND NOT (id = ANY(v_used_ops))
            ORDER BY (p_target_type = 'tractor-rotavator' AND ('seed-drill' = ANY(specializations))) ASC,
                     coalesce(array_length(specializations, 1), 0) ASC,
                     id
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
              v_count := v_count + 1;
              v_found := true;
              EXIT;
            END IF;
          END LOOP;
        END IF;
        EXIT WHEN v_found;
      END IF;
    END LOOP;
    EXIT WHEN NOT v_found;
  END LOOP;

  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_slot_capacity(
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
  v_types text[] := ARRAY['tractor-rotavator', 'seed-drill', 'combine-harvester', 'straw-reaper'];
  v_type text;
  v_total integer;
  v_free integer;
  v_out jsonb := '{}'::jsonb;
  v_is_past boolean;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
  v_is_past := private.is_slot_past_ist(p_booking_date, v_bounds.start_min);

  FOREACH v_type IN ARRAY v_types LOOP
    SELECT count(*) INTO v_total FROM public.fleet_units WHERE machine_type_id = v_type;
    IF v_is_past THEN
      v_free := 0;
    ELSE
      v_free := private.simulate_max_assignable(v_type, p_items, p_village, p_booking_date, p_slot_id);
    END IF;
    v_out := v_out || jsonb_build_object(
      v_type, jsonb_build_object('free', v_free, 'total', v_total)
    );
  END LOOP;

  RETURN jsonb_build_object('isPast', v_is_past, 'capacity', v_out);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_slot_capacity(jsonb, text, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_slot_capacity(jsonb, text, date, text) TO authenticated;

-- Enforce NO auto-queuing in create_booking_smart unless p_join_waitlist = true
DROP FUNCTION IF EXISTS public.create_booking_smart(text, text, date, text);

CREATE OR REPLACE FUNCTION public.create_booking_smart(
  p_machine_type_id text,
  p_field_id text,
  p_booking_date date,
  p_slot_id text,
  p_join_waitlist boolean DEFAULT false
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
  PERFORM private.assert_booking_not_past(p_booking_date, p_slot_id);

  PERFORM pg_advisory_xact_lock(hashtext(p_booking_date::text || '_fleet'));

  v_check := public.check_slot_smart(p_machine_type_id, v_field.village, p_booking_date, p_slot_id);
  IF (v_check->>'available')::boolean THEN
    v_assigned_unit := v_check->>'assignedMachineId';
    v_assigned_tractor := NULLIF(v_check->>'assignedTractorId', '');
    v_assigned_op := v_check->>'assignedOperatorId';
    v_status := 'Confirmed';
  ELSE
    IF NOT coalesce(p_join_waitlist, false) THEN
      RAISE EXCEPTION 'Fully booked: no free unit or operator for this slot. Use Join waiting list instead.';
    END IF;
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
    v_bounds.start_min, v_bounds.end_min, v_status, v_est, false, v_reason, v_reason_hi, (p_machine_type_id = 'combine-harvester')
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
      THEN 'Demo SMS: ' || v_id || ' joined the waiting list #' || v_qpos || ' (' || p_booking_date || ').'
      ELSE 'Demo SMS: Booking ' || v_id || ' confirmed (' || v_assigned_unit || coalesce(' + ' || v_assigned_tractor, '') || ', ' || p_booking_date || ').'
    END,
    CASE WHEN v_status = 'Queued'
      THEN 'डेमो SMS: ' || v_id || ' प्रतीक्षा सूची #' || v_qpos || ' में जुड़ गया (' || p_booking_date || ')।'
      ELSE 'डेमो SMS: बुकिंग ' || v_id || ' पक्की हुई (' || v_assigned_unit || coalesce(' + ' || v_assigned_tractor, '') || ', ' || p_booking_date || ')।'
    END,
    'booking'
  );

  RETURN jsonb_build_object(
    'id', v_id, 'status', v_status,
    'machineUnitId', v_assigned_unit, 'tractorUnitId', v_assigned_tractor, 'operatorId', v_assigned_op,
    'wasQueued', v_status = 'Queued', 'queuePosition', v_qpos, 'estimatedAmount', v_est,
    'showStrawReaperSuggestion', p_machine_type_id = 'combine-harvester'
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_booking_smart(text, text, date, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_smart(text, text, date, text, boolean) TO authenticated;

-- Enforce NO auto-queuing in create_booking_batch:
-- Allocate most-constrained-first (seed-drill -> combine-harvester -> straw-reaper -> tractor-rotavator).
-- If ANY requested unit cannot be assigned a free unit + operator (+ tractor for seed drill),
-- RAISE EXCEPTION so the entire transaction rolls back cleanly with zero queued rows.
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
  v_order text[] := ARRAY['seed-drill', 'combine-harvester', 'straw-reaper', 'tractor-rotavator'];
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
  v_created jsonb := '[]'::jsonb;
  v_confirmed_count integer := 0;
  v_show_straw boolean := false;
  v_confirmed_ids text[] := ARRAY[]::text[];
  v_type_label text;
BEGIN
  IF v_role <> 'farmer' OR v_farmer_id IS NULL THEN
    RAISE EXCEPTION 'Only signed-in farmers can create farmer bookings.';
  END IF;

  SELECT name, phone INTO v_farmer_name, v_farmer_phone FROM public.farmers WHERE id = v_farmer_id;
  SELECT * INTO v_field FROM public.fields WHERE id = p_field_id AND farmer_id = v_farmer_id;
  IF v_field IS NULL THEN RAISE EXCEPTION 'Selected field not found.'; END IF;

  SELECT * INTO v_bounds FROM private.slot_bounds(p_slot_id);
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

  FOREACH v_type IN ARRAY v_order LOOP
    SELECT coalesce(sum(greatest(0, (it->>'quantity')::integer)), 0)
      INTO v_qty
    FROM jsonb_array_elements(p_items) it
    WHERE it->>'machineTypeId' = v_type;

    IF v_qty <= 0 THEN CONTINUE; END IF;

    v_type_label := CASE v_type
      WHEN 'tractor-rotavator' THEN 'Tractor + Rotavator'
      WHEN 'seed-drill' THEN 'Seed Drill'
      WHEN 'combine-harvester' THEN 'Combine Harvester'
      ELSE 'Straw Reaper'
    END;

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
      v_check := public.check_slot_smart(v_type, v_field.village, p_booking_date, p_slot_id);
      IF NOT (v_check->>'available')::boolean THEN
        RAISE EXCEPTION 'Only % of % % free for this slot (including operators and tractors used by seed drills). Reduce quantity or pick another slot.',
          v_i - 1, v_qty, v_type_label;
      END IF;

      v_id := 'BK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
      v_assigned_unit := v_check->>'assignedMachineId';
      v_assigned_tractor := NULLIF(v_check->>'assignedTractorId', '');
      v_assigned_op := v_check->>'assignedOperatorId';
      v_confirmed_count := v_confirmed_count + 1;
      v_confirmed_ids := array_append(v_confirmed_ids, v_id);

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
        v_bounds.start_min, v_bounds.end_min, 'Confirmed', v_est, false, NULL, NULL, (v_type = 'combine-harvester')
      );

      v_created := v_created || jsonb_build_object(
        'id', v_id,
        'machineTypeId', v_type,
        'status', 'Confirmed',
        'machineUnitId', v_assigned_unit,
        'tractorUnitId', v_assigned_tractor,
        'operatorId', v_assigned_op,
        'wasQueued', false,
        'queuePosition', NULL,
        'estimatedAmount', v_est,
        'conflictReason', NULL,
        'conflictReasonHi', NULL
      );
    END LOOP;
  END LOOP;

  INSERT INTO public.sms_log (id, farmer_id, to_phone, message, message_hi, kind)
  VALUES (
    'SMS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    v_farmer_id, v_farmer_phone,
    'Demo SMS: Order for ' || p_booking_date || ' (' || p_slot_id || ') — ' || v_confirmed_count || ' confirmed [' || array_to_string(v_confirmed_ids, ', ') || '].',
    'डेमो SMS: ' || p_booking_date || ' (' || p_slot_id || ') ऑर्डर — ' || v_confirmed_count || ' पक्की [' || array_to_string(v_confirmed_ids, ', ') || ']।',
    'booking'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'bookings', v_created,
    'confirmedCount', v_confirmed_count,
    'queuedCount', 0,
    'totalEstimate', CASE WHEN v_total_est = 0 AND v_has_ask THEN NULL ELSE v_total_est END,
    'hasAskForRate', v_has_ask,
    'showStrawReaperSuggestion', v_show_straw
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_booking_batch(jsonb, text, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_batch(jsonb, text, date, text) TO authenticated;
