-- =============================================================
-- LingJi (灵记) Database Schema - Referral System (灵书)
-- Run this in Supabase SQL Editor AFTER schema-trial.sql
-- =============================================================

-- 1. Expand plan constraint to include referral_trial
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_plan_check
  CHECK (plan IN ('trial', 'paid', 'referral_trial'));

-- 2. Referral columns on profiles
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS referral_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS monthly_letters_generated int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS monthly_letters_reset_at timestamptz DEFAULT now();

-- 3. Extend invitation_codes for user-generated Soul Letters
ALTER TABLE invitation_codes
  ADD COLUMN IF NOT EXISTS generated_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS soul_insight text,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

-- 4. Referral analytics events
CREATE TABLE IF NOT EXISTS referral_events (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id   uuid NOT NULL REFERENCES auth.users(id),
  code_id       uuid NOT NULL REFERENCES invitation_codes(id),
  recipient_id  uuid REFERENCES auth.users(id),
  event_type    text NOT NULL CHECK (event_type IN ('generated', 'redeemed')),
  created_at    timestamptz DEFAULT now()
);

ALTER TABLE referral_events ENABLE ROW LEVEL SECURITY;

-- RLS: referrers can read their own events
DO $$ BEGIN
  CREATE POLICY "Users can view own referral events"
    ON referral_events FOR SELECT USING (auth.uid() = referrer_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- RLS: users can insert their own referral events
DO $$ BEGIN
  CREATE POLICY "Users can insert own referral events"
    ON referral_events FOR INSERT WITH CHECK (auth.uid() = referrer_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 5. RLS policies on invitation_codes for referral code generation
-- Users can read codes they generated (for listing in profile)
DO $$ BEGIN
  CREATE POLICY "Users can view own generated codes"
    ON invitation_codes FOR SELECT USING (auth.uid() = generated_by);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Users can insert referral codes (generated_by must be self)
DO $$ BEGIN
  CREATE POLICY "Users can insert referral codes"
    ON invitation_codes FOR INSERT WITH CHECK (auth.uid() = generated_by);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_referral_events_referrer
  ON referral_events(referrer_id);
CREATE INDEX IF NOT EXISTS idx_invitation_codes_generated_by
  ON invitation_codes(generated_by);
