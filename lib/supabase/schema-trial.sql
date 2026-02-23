-- Trial system: add plan + chat counter to profiles
-- Run this in Supabase SQL Editor AFTER schema.sql

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'trial',
  ADD COLUMN IF NOT EXISTS trial_chat_used integer NOT NULL DEFAULT 0;

-- Constraint: plan must be 'trial' or 'paid'
ALTER TABLE profiles
  ADD CONSTRAINT profiles_plan_check CHECK (plan IN ('trial', 'paid'));

-- Atomic increment for chat usage counter
CREATE OR REPLACE FUNCTION increment_trial_chat_used(p_user_id uuid)
RETURNS void
LANGUAGE sql
AS $$
  UPDATE profiles
  SET trial_chat_used = trial_chat_used + 1
  WHERE id = p_user_id;
$$;

-- Code-level plan type: determines what plan the code grants
ALTER TABLE invitation_codes
  ADD COLUMN IF NOT EXISTS plan_type text NOT NULL DEFAULT 'paid';

-- Generate trial codes (example: 50 single-use trial codes)
-- INSERT INTO invitation_codes (code, max_uses, plan_type)
-- SELECT upper(substr(md5(gen_random_uuid()::text), 1, 8)), 1, 'trial'
-- FROM generate_series(1, 50);
