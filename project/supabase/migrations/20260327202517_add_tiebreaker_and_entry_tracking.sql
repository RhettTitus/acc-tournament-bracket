/*
  # Add Tiebreaker and Multi-Entry Support

  1. New Columns
    - `picks` table: Add tiebreaker_score column for tracking tiebreaker guess
    - `users` table: Add entry_count to track how many brackets a player has (max 2)
    - `tournament_settings` table: Add tiebreaker_score for admin to set actual tiebreaker

  2. Changes
    - Allows up to 2 entries per player
    - Tracks tiebreaker scores for each entry
    - Admin can set the actual tiebreaker score
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'picks' AND column_name = 'tiebreaker_score'
  ) THEN
    ALTER TABLE picks ADD COLUMN tiebreaker_score integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'entry_count'
  ) THEN
    ALTER TABLE users ADD COLUMN entry_count integer DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'bracket_id'
  ) THEN
    ALTER TABLE users ADD COLUMN bracket_id integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tournament_settings' AND column_name = 'tiebreaker_score'
  ) THEN
    ALTER TABLE tournament_settings ADD COLUMN tiebreaker_score integer;
  END IF;
END $$;
