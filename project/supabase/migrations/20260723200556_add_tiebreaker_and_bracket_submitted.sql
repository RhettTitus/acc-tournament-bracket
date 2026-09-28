/*
# Add tiebreaker score and bracket submitted columns to users

1. Modified Tables
- `users`: add `tiebreaker_score` (integer, nullable) — stores the participant's predicted final score for the championship game.
- `users`: add `bracket_submitted` (boolean, default false) — tracks whether the participant has submitted their bracket.
2. Security
- No RLS policy changes needed; existing policies on users already apply.
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'tiebreaker_score') THEN
    ALTER TABLE users ADD COLUMN tiebreaker_score integer;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'bracket_submitted') THEN
    ALTER TABLE users ADD COLUMN bracket_submitted boolean NOT NULL DEFAULT false;
  END IF;
END $$;
