-- =============================================================================
-- Aasaan (ஆசான்) — Clearly Labelled SAMPLE DATA Seed
-- Includes TWO isolated workshops (SHK01 & VNK02) to verify tenant isolation.
--
-- DEMO CREDENTIALS (SAMPLE DATA — change/delete before real factory use):
--   Workshop SHK01 (Shakti Precision Works, Coimbatore):
--     Owner:      Lakshmi  | PIN: 1111 | Language: ta-IN
--     Technician: Murugan  | PIN: 2222 | Language: ta-IN
--     Worker:     Rajesh   | PIN: 3333 | Language: hi-IN
--   Workshop VNK02 (Vinayaka Auto Parts, Hosur):
--     Owner:      Suresh   | PIN: 4444 | Language: en-IN
--     Worker:     Amit     | PIN: 5555 | Language: hi-IN
-- =============================================================================

insert into public.workshops (id, code, name, location, is_sample) values
  ('11111111-1111-4111-8111-111111111101', 'SHK01', 'Shakti Precision Works (SAMPLE)', 'Coimbatore, TN', true),
  ('22222222-2222-4222-8222-222222222202', 'VNK02', 'Vinayaka Auto Parts (SAMPLE)', 'Hosur, TN', true)
on conflict (code) do nothing;

insert into public.users (id, workshop_id, name, role, pin_hash, preferred_lang, is_sample) values
  ('11111111-1111-4111-8111-222222222201', '11111111-1111-4111-8111-111111111101', 'Lakshmi (Owner)', 'owner', 'aasaan-seed-salt-1111:8132f2765f5be645f97fc1095dd2d8cb7ba45ec5d9b7aa7f93b47d2a33964d62dfde37b92b5e6cfa900a491f3331fabe5f67bf4a9f1b262161577ea12146ddf3', 'ta-IN', true),
  ('11111111-1111-4111-8111-222222222202', '11111111-1111-4111-8111-111111111101', 'Murugan (Tech)', 'technician', 'aasaan-seed-salt-2222:02c60b8611872c7aa598dd5f2f2121e00378cf7e42f39e1b1375ff756abe8bce38100975b94167cea19ed5bbc0b7d1f3880e0422a4a38608163dcf9941efbe2e', 'ta-IN', true),
  ('11111111-1111-4111-8111-222222222203', '11111111-1111-4111-8111-111111111101', 'Rajesh (Worker)', 'worker', 'aasaan-seed-salt-3333:fd4483d443a5c69f48347090ebe04650add2ff8b6f69153cf63d3210b1eade34786c6d6da1abb3e431be0de2d22e6bdc379fa3283656416178f5d5ec3a1f069f', 'hi-IN', true),
  ('22222222-2222-4222-8222-222222222201', '22222222-2222-4222-8222-222222222202', 'Suresh (Owner)', 'owner', 'aasaan-seed-salt-4444:5bce5b1be3a894941815a0a5f5cf141d0729884fdec047974d2132e2eb16429f038c5e99d46ec17bf84be75f4d123822485060547388bac6de801fd6ec83894c', 'en-IN', true),
  ('22222222-2222-4222-8222-222222222202', '22222222-2222-4222-8222-222222222202', 'Amit (Worker)', 'worker', 'aasaan-seed-salt-5555:ca6c13e538d8158628a1f3ec1a976f3cd1b234a516da37a5db5bb1c99ba0c1873e7c692043f27b801dbb666b53ee58b737c925c78b80c1c68aaf9199e6abdb15', 'hi-IN', true)
on conflict (id) do nothing;

insert into public.machines (id, workshop_id, name, model_info, location_bay, qr_id, is_sample) values
  ('11111111-1111-4111-8111-333333333301', '11111111-1111-4111-8111-111111111101', 'CNC Spindle Mill #1', 'Jyoti PX-20', 'Bay A', 'SHK-CNC-01', true),
  ('11111111-1111-4111-8111-333333333302', '11111111-1111-4111-8111-111111111101', 'Heavy Lathe #2', 'Kirloskar Turnmaster', 'Bay B', 'SHK-LAT-02', true),
  ('11111111-1111-4111-8111-333333333303', '11111111-1111-4111-8111-111111111101', 'Air Compressor #3', 'ELGi EG-15', 'Utility Room', 'SHK-CMP-03', true),
  ('22222222-2222-4222-8222-333333333301', '22222222-2222-4222-8222-222222222202', 'Hydraulic Press #9', 'HMT 100T', 'Bay 1', 'VNK-PRS-09', true)
on conflict (qr_id) do nothing;

insert into public.repairs (
  id, record_code, workshop_id, machine_id, symptom, cause, fix, parts,
  downtime_minutes, language, transcript, technician_id, technician_name,
  status, reviewed_by, reviewed_at, review_note, consent_given, is_sample
) values
  (
    '11111111-1111-4111-8111-444444444401', 'FIX-1001',
    '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333301',
    'ஸ்பிண்டில் அதிக சத்தம் மற்றும் சூடாகிறது',
    'கூலன்ட் ஃபில்டர் அடைப்பால் பேரிங் சூடானது',
    'மின்சாரத்தை துண்டித்து, கூலன்ட் ஃபில்டரை சுத்தம் செய்து 6205 பேரிங்கை மாற்றி கிரீஸ் போடவும்.',
    array['6205 Bearing', 'Coolant Filter'],
    45, 'ta-IN',
    'CNC Spindle Mill 1-ல அதிக சத்தம் வந்து சூடாச்சு. கூலன்ட் ஃபில்டர் அடைச்சு இருந்தது. பவர் ஆஃப் பண்ணி ஃபில்டர் கிளீன் பண்ணி, 6205 பேரிங் மாத்தி கிரீஸ் போட்டோம். 45 நிமிஷம் டவுன்டைம் ஆச்சு.',
    '11111111-1111-4111-8111-222222222202', 'Murugan (Tech)',
    'approved', '11111111-1111-4111-8111-222222222201', now() - interval '1 day',
    'Verified on shift handover.', true, true
  ),
  (
    '11111111-1111-4111-8111-444444444402', 'FIX-1002',
    '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333302',
    'லெத் சக் சுற்றாமல் MCB ட்ரிப் ஆகிறது',
    'கியர்பாக்ஸ் ஆயில் குறைவு மற்றும் ரிலே லூஸ் கனெக்ஷன்',
    'பவர் ஆஃப் செய்து MCB பேனலில் ரிலே ஸ்க்ரூவை இறுக்கி, கியர்பாக்ஸ் ஆயில் லெவலை டாப்-அப் செய்யவும்.',
    array['Relay Contact', 'Gearbox Oil 68'],
    30, 'ta-IN',
    'Heavy Lathe 2-ல சக் சுத்தல, MCB ட்ரிப் ஆயிட்டே இருந்தது. செக் பண்ணா ரிலே கனெக்ஷன் லூசா இருந்துச்சு, கியர்பாக்ஸ் ஆயிலும் கம்மி. ரிலே டைட் பண்ணி ஆயில் ஊத்தினோம்.',
    '11111111-1111-4111-8111-222222222202', 'Murugan (Tech)',
    'approved', '11111111-1111-4111-8111-222222222201', now() - interval '1 day',
    null, true, true
  ),
  (
    '11111111-1111-4111-8111-444444444403', 'FIX-1003',
    '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-333333333303',
    'கம்பிரசர் பிரஷர் ஏறவில்லை, காற்று லீக் சத்தம்',
    'இன்டேக் வால்வ் சீல் தேய்ந்துள்ளது',
    'டேங்க் பிரஷரை இறக்கிவிட்டு இன்டேக் வால்வ் சீலை மாற்றவும். பெல்ட் டென்ஷன் சரிபார்க்கவும்.',
    array['Intake Valve Seal'],
    25, 'ta-IN',
    'Air Compressor 3-ல பிரஷர் ஏறல, காத்து லீக் சத்தம். இன்டேக் வால்வ் சீல் போயிருச்சு. பிரஷர் ரிலீஸ் பண்ணி புது சீல் போட்டோம்.',
    '11111111-1111-4111-8111-222222222202', 'Murugan (Tech)',
    'pending', null, null, null, true, true
  ),
  (
    '22222222-2222-4222-8222-444444444401', 'FIX-2001',
    '22222222-2222-4222-8222-222222222202', '22222222-2222-4222-8222-333333333301',
    'Hydraulic ram drops slowly under load',
    'Worn piston O-ring seal in main cylinder',
    'Lock ram blocks, bleed hydraulic pressure, replace 90mm piston O-ring kit and refill ISO 46 oil.',
    array['90mm Piston O-ring Kit', 'ISO 46 Oil'],
    90, 'en-IN',
    'Hydraulic press 9 ram was drifting down under load. Replaced the 90mm piston O-ring kit and topped up ISO 46 oil.',
    '22222222-2222-4222-8222-222222222201', 'Suresh (Owner)',
    'approved', '22222222-2222-4222-8222-222222222201', now() - interval '1 day',
    null, true, true
  )
on conflict (record_code) do nothing;
