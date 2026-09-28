/*
  # Add Tiebreaker Field to Picks

  1. Changes to Picks table
    - Add `tiebreaker_score` column to store the final championship game score prediction
    - Used as tiebreaker when users have identical number of correct picks
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'picks' AND column_name = 'tiebreaker_score'
  ) THEN
    ALTER TABLE picks ADD COLUMN tiebreaker_score integer;
  END IF;
END $$;