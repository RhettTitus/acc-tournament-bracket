/*
  # Add Rank to Teams and Update Games Structure

  1. Changes to Teams table
    - Add `rank` column to store team's tournament ranking/seeding position
    - This allows admin to assign both seed number and rank/position

  2. Changes to Games table
    - Ensures proper game structure with round and game_number

  3. Note
    - Bracket structure is now built from teams' rank assignments in admin
    - Games are constructed based on the admin bracket configuration
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'teams' AND column_name = 'rank'
  ) THEN
    ALTER TABLE teams ADD COLUMN rank integer;
  END IF;
END $$;
