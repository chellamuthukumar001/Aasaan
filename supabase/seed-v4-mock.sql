-- =============================================================================
-- Aasaan — Realistic Labelled SAMPLE / MOCK DATA (Safe & Idempotent)
-- Run AFTER schema.sql, seed.sql, migration-v2.sql, migration-v3.sql, migration-v4.sql.
-- Populates every dashboard with realistic demo data for SHK01 & VNK02:
--   • Repeat Fault Alerts (3× spindle overheating on CNC #1 in 30 days)
--   • Danger Stop locked repair (FIX-1006 — 440V servo panel)
--   • Expert's 3 questions populated on FIX-1001 & FIX-1002
--   • Fading Knowledge change log + flagged repair
--   • Pending "Not this one" note for owner review
--   • PM Schedules (1 overdue, 1 upcoming, 1 active)
--   • Safety Training Certificates (1 active, 1 expired, 1 failed)
--   • Open Fault SLA Tickets + Audit Logs + Repair Version History
--   • Spare parts with low/out-of-stock items for WhatsApp reorder
-- =============================================================================

-- 1. Enrich workshop settings (baseline MTTR for ROI calculator)
insert into public.workshop_settings (
  workshop_id, downtime_rate_per_hour, currency_symbol, baseline_mttr_minutes, plan_tier, max_machines, monthly_api_quota
) values
  ('11111111-1111-4111-8111-111111111101', 1800, '₹', 95, 'growth', 60, 10000),
  ('22222222-2222-4222-8222-222222222202', 2200, '₹', 110, 'starter', 15, 2000)
on conflict (workshop_id) do update set
  baseline_mttr_minutes = excluded.baseline_mttr_minutes,
  plan_tier = excluded.plan_tier,
  max_machines = excluded.max_machines,
  monthly_api_quota = excluded.monthly_api_quota;

-- 2. Enrich FIX-1001 with Expert's 3 questions & add realistic SAMPLE repairs
update public.repairs set
  noticed_first = 'High-pitched whine started 10 minutes before spindle temperature crossed 65°C',
  ruled_out = 'Checked drive belt tension and tool holder balance — both were normal',
  beginner_pitfall = 'Never hammer the 6205 bearing onto the shaft directly; always use a bearing puller or press',
  version = 2
where id = '11111111-1111-4111-8111-444444444401';

update public.repairs set
  noticed_first = 'Brief burning smell from electrical panel right before MCB tripped',
  ruled_out = 'Tested motor winding insulation (megger > 50 MΩ) — motor coil was healthy',
  beginner_pitfall = 'Do not reset the tripped MCB repeatedly without tightening loose relay terminals first',
  needs_review = true,
  review_reason = 'Part change: Upgraded gearbox oil grade to ISO VG 100'
where id = '11111111-1111-4111-8111-444444444402';

insert into public.repairs (
  id, record_code, workshop_id, machine_id, symptom, cause, fix, parts,
  downtime_minutes, language, transcript, technician_id, technician_name,
  status, reviewed_by, reviewed_at, review_note, consent_given, is_sample,
  noticed_first, ruled_out, beginner_pitfall,
  is_dangerous, danger_warning, danger_contact_name, danger_contact_phone, trained_user_ids, created_at
) values
  (
    '11111111-1111-4111-8111-444444444404', 'FIX-1004',
    '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333301',
    'ஸ்பிண்டில் அதிக சத்தம் மற்றும் சூடாகிறது',
    'கூலன்ட் ஃபில்டர் மீண்டும் அடைப்பு',
    'பவர் ஆஃப் செய்து கூலன்ட் ஃபில்டரை மாற்றி ஸ்பிண்டில் சில்லரை ஃப்ளஷ் செய்யவும்.',
    array['Coolant Filter', '6205 Bearing'],
    35, 'ta-IN',
    'CNC #1-ல மறுபடியும் ஸ்பிண்டில் அதிக சத்தம் மற்றும் சூடு. கூலன்ட் ஃபில்டர் முழுசா அடைச்சிருந்துச்சு. புது ஃபில்டர் மாத்தி 35 நிமிஷத்துல ரெடி பண்ணினோம்.',
    '11111111-1111-4111-8111-222222222202', 'Murugan (Tech)',
    'approved', '11111111-1111-4111-8111-222222222201', now() - interval '6 days',
    'Repeat fault #2 (SAMPLE)', true, true,
    'Coolant flow pressure dropped slightly on gauge', 'Checked chiller fan rotation', 'Using compressed air on wet mesh instead of replacing element',
    false, null, null, null, '{}', now() - interval '6 days'
  ),
  (
    '11111111-1111-4111-8111-444444444405', 'FIX-1005',
    '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333301',
    'ஸ்பிண்டில் அதிக சத்தம் மற்றும் சூடாகிறது',
    'ஸ்பிண்டில் கிரீஸ் உலர்ந்துவிட்டது',
    'மின்சாரத்தை துண்டித்து, பழைய கிரீஸை சுத்தம் செய்து SKF LGHP 2 உயர்-வெப்ப கிரீஸ் போடவும்.',
    array['SKF LGHP 2 Grease'],
    28, 'ta-IN',
    'CNC Spindle Mill 1-ல 3-வது தடவை சத்தம் மற்றும் சூடு. கிரீஸ் காஞ்சு போயிருந்துச்சு. சுத்தம் பண்ணி புது கிரீஸ் போட்டோம்.',
    '11111111-1111-4111-8111-222222222201', 'Lakshmi (Owner)',
    'approved', '11111111-1111-4111-8111-222222222201', now() - interval '2 days',
    'Repeat fault #3 — triggers alert (SAMPLE)', true, true,
    'Dry metallic hum during warm-up cycle', 'Checked cooling pump flow', 'Over-packing grease causes extra heat build-up',
    false, null, null, null, '{}', now() - interval '2 days'
  ),
  (
    '11111111-1111-4111-8111-444444444406', 'FIX-1006',
    '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333301',
    '440V Servo Drive DC bus alarm & ozone smell',
    'Loose HV busbar lug inside locked drive cabinet',
    'LOCKOUT/TAGOUT upstream 440V breaker, wait 10 minutes to discharge capacitors, verify 0V with CAT-III meter, torque busbar lug to 18 Nm.',
    array['Busbar Lug 50mm'],
    75, 'en-IN',
    'SAMPLE DANGER STOP RECORD: 440V servo panel showed DC bus fault and faint ozone smell. Locked out upstream breaker, waited for capacitor discharge, torqued busbar lug to 18 Nm.',
    '11111111-1111-4111-8111-222222222202', 'Murugan (Tech)',
    'approved', '11111111-1111-4111-8111-222222222201', now() - interval '3 days',
    'Marked DANGER STOP by owner (SAMPLE)', true, true,
    'Sharp ozone smell near top vent', 'Checked external coolant leak', 'Touching capacitor bank before 10-minute discharge wait',
    true, '440V HIGH-VOLTAGE HAZARD — Do NOT open drive cabinet. Stop immediately and call Lead Technician.', 'Murugan (Lead Tech)', '+91-9876543210', '{}', now() - interval '3 days'
  )
on conflict (id) do nothing;

-- 3. Repair Version History (for FIX-1001 v1 snapshot)
insert into public.repair_versions (
  id, workshop_id, repair_id, version, symptom, cause, fix, parts, downtime_minutes, edited_by, edited_by_name, change_note, created_at
) values (
  '11111111-1111-4111-8111-666666666601',
  '11111111-1111-4111-8111-111111111101',
  '11111111-1111-4111-8111-444444444401',
  1,
  'ஸ்பிண்டில் அதிக சத்தம்',
  'கூலன்ட் ஃபில்டர் அடைப்பு',
  'கூலன்ட் ஃபில்டரை சுத்தம் செய்து 6205 பேரிங்கை மாற்றவும்.',
  '["6205 Bearing"]'::jsonb,
  45,
  '11111111-1111-4111-8111-222222222202',
  'Murugan (Tech)',
  'Initial draft before adding lockout step & expert questions (SAMPLE)',
  now() - interval '8 days'
) on conflict (id) do nothing;

-- 4. Fading Knowledge Machine Change Log
insert into public.machine_changes (
  id, workshop_id, machine_id, change_type, summary, created_by, creator_name, flagged_count, created_at
) values (
  '11111111-1111-4111-8111-777777777701',
  '11111111-1111-4111-8111-111111111101',
  '11111111-1111-4111-8111-333333333302',
  'part',
  'Upgraded gearbox oil grade to ISO VG 100 (SAMPLE)',
  '11111111-1111-4111-8111-222222222201',
  'Lakshmi (Owner)',
  1,
  now() - interval '1 day'
) on conflict (id) do nothing;

-- 5. Pending "Not this one" match rejection note
insert into public.match_rejections (
  id, workshop_id, machine_id, repair_id, record_code, query_text, reason, reported_by, reporter_name, status, created_at
) values (
  '11111111-1111-4111-8111-888888888801',
  '11111111-1111-4111-8111-111111111101',
  '11111111-1111-4111-8111-333333333301',
  '11111111-1111-4111-8111-444444444401',
  'FIX-1001',
  'coolant pump stopped spinning completely',
  'Pump motor breaker tripped — no bearing noise at all (SAMPLE)',
  '11111111-1111-4111-8111-222222222203',
  'Rajesh (Worker)',
  'pending',
  now() - interval '12 hours'
) on conflict (id) do nothing;

-- 6. Spare parts (low & out-of-stock items for WhatsApp reorder demo)
insert into public.spare_parts (
  id, workshop_id, name, normalized_name, sku, in_stock, quantity, min_stock, unit_cost, notes
) values
  ('11111111-1111-4111-8111-555555555501', '11111111-1111-4111-8111-111111111101', '6205 Bearing', '6205 bearing', 'SKF-6205-2RS', true, 6, 2, 340, 'Shelf A2 · Spindle spares (SAMPLE)'),
  ('11111111-1111-4111-8111-555555555502', '11111111-1111-4111-8111-111111111101', 'Coolant Filter', 'coolant filter', 'FLT-CN-12', false, 0, 3, 650, 'URGENT REORDER — supplier Coimbatore (SAMPLE)'),
  ('11111111-1111-4111-8111-555555555503', '11111111-1111-4111-8111-111111111101', 'SKF LGHP 2 Grease', 'skf lghp 2 grease', 'GRS-LGHP2-1KG', true, 1, 2, 920, 'Low stock — below min threshold (SAMPLE)'),
  ('11111111-1111-4111-8111-555555555504', '11111111-1111-4111-8111-111111111101', 'Intake Valve Seal', 'intake valve seal', 'ELGI-IVS-15', false, 0, 2, 1150, 'Out of stock — Air Compressor #3 (SAMPLE)')
on conflict (id) do nothing;

-- 7. Preventive Maintenance Schedules (1 overdue, 1 due soon, 1 active)
insert into public.pm_schedules (
  id, workshop_id, machine_id, title, interval_days, next_due_at, source_fault, assigned_to, status
) values
  ('11111111-1111-4111-8111-999999999901', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333301', 'Flush coolant filter & check spindle bearing play (SAMPLE)', 14, now() - interval '2 days', 'Repeat fault 3× in 30d', 'Murugan (Tech)', 'active'),
  ('11111111-1111-4111-8111-999999999902', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333302', 'Check gearbox oil level & tighten MCB relay lugs (SAMPLE)', 30, now() + interval '4 days', null, 'Murugan (Tech)', 'active'),
  ('11111111-1111-4111-8111-999999999903', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333303', 'Drain receiver condensate & inspect intake valve seal (SAMPLE)', 7, now() + interval '6 days', null, 'Rajesh (Worker)', 'active')
on conflict (id) do nothing;

-- 8. Training Certificates (1 active, 1 expired, 1 failed)
insert into public.training_certs (
  id, workshop_id, user_id, user_name, machine_id, machine_name, repair_id, score, passed, issued_at, expires_at, revoked
) values
  ('11111111-1111-4111-8111-aaaaaaaaaa01', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-222222222202', 'Murugan (Tech)', '11111111-1111-4111-8111-333333333301', 'CNC Spindle Mill #1', '11111111-1111-4111-8111-444444444401', 94, true, now() - interval '20 days', now() + interval '160 days', false),
  ('11111111-1111-4111-8111-aaaaaaaaaa02', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-222222222203', 'Rajesh (Worker)', '11111111-1111-4111-8111-333333333302', 'Heavy Lathe #2', '11111111-1111-4111-8111-444444444402', 78, true, now() - interval '200 days', now() - interval '20 days', false),
  ('11111111-1111-4111-8111-aaaaaaaaaa03', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-222222222203', 'Rajesh (Worker)', '11111111-1111-4111-8111-333333333301', 'CNC Spindle Mill #1', '11111111-1111-4111-8111-444444444406', 52, false, now() - interval '5 days', now() + interval '175 days', false)
on conflict (id) do nothing;

-- 9. Immutable Audit Logs (SAMPLE)
insert into public.audit_logs (
  id, workshop_id, actor_id, actor_name, actor_role, action, target_type, target_id, details, created_at
) values
  ('11111111-1111-4111-8111-bbbbbbbbbb01', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-222222222201', 'Lakshmi (Owner)', 'owner', 'repair.danger_locked', 'repair', 'FIX-1006', '{"reason":"440V cabinet hazard (SAMPLE)"}'::jsonb, now() - interval '3 days'),
  ('11111111-1111-4111-8111-bbbbbbbbbb02', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-222222222201', 'Lakshmi (Owner)', 'owner', 'pm.created', 'pm_schedule', 'CNC-PM-14D', '{"machine":"CNC Spindle Mill #1","sample":true}'::jsonb, now() - interval '2 days'),
  ('11111111-1111-4111-8111-bbbbbbbbbb03', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-222222222201', 'Lakshmi (Owner)', 'owner', 'change.logged', 'machine', 'SHK-LAT-02', '{"summary":"Upgraded gearbox oil to ISO VG 100 (SAMPLE)"}'::jsonb, now() - interval '1 day'),
  ('11111111-1111-4111-8111-bbbbbbbbbb04', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-222222222201', 'Lakshmi (Owner)', 'owner', 'cert.issued', 'training_cert', 'Murugan', '{"score":94,"machine":"CNC Spindle Mill #1","sample":true}'::jsonb, now() - interval '10 hours'),
  ('11111111-1111-4111-8111-bbbbbbbbbb05', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-222222222202', 'Murugan (Tech)', 'technician', 'auth.login_success', 'user', '11111111-1111-4111-8111-222222222202', '{"sample":true}'::jsonb, now() - interval '2 hours')
on conflict (id) do nothing;
