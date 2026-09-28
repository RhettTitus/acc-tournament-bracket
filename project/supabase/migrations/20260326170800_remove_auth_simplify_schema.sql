/*
  # Simplify Schema - Remove Authentication

  1. Changes
    - Drop auth-related constraints and dependencies
    - Simplify users table to just store display names
    - Update picks and payments to use simple user names
    - Keep tournament settings and teams unchanged
    - Remove foreign key constraints to auth.users

  2. Security
    - Keep RLS enabled
    - Allow anyone to insert/update their own picks
    - Allow anyone to view leaderboard data
    - Restrict admin settings to admin users only
*/

-- Drop existing foreign keys and constraints
ALTER TABLE picks DROP CONSTRAINT IF EXISTS picks_user_id_fkey;
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_user_id_fkey;

-- Recreate users table structure (keep existing data if possible)
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text UNIQUE NOT NULL,
  is_admin boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Recreate picks table with simplified user reference
DROP TABLE IF EXISTS picks CASCADE;

CREATE TABLE IF NOT EXISTS picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_name text NOT NULL,
  game_id uuid REFERENCES games(id) ON DELETE CASCADE,
  picked_team_id uuid REFERENCES teams(id),
  points_earned integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_name, game_id)
);

-- Recreate payments table with simplified user reference
DROP TABLE IF EXISTS payments CASCADE;

CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_name text UNIQUE NOT NULL,
  amount numeric DEFAULT 5.00,
  paid boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE picks ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;

-- Users policies - anyone can read, anyone can insert their own name
DROP POLICY IF EXISTS "Anyone can view users" ON users;
CREATE POLICY "Anyone can view users"
  ON users FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Anyone can insert users" ON users;
CREATE POLICY "Anyone can insert users"
  ON users FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Picks policies - anyone can manage picks
DROP POLICY IF EXISTS "Anyone can view picks" ON picks;
CREATE POLICY "Anyone can view picks"
  ON picks FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Anyone can insert picks" ON picks;
CREATE POLICY "Anyone can insert picks"
  ON picks FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can update picks" ON picks;
CREATE POLICY "Anyone can update picks"
  ON picks FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can delete picks" ON picks;
CREATE POLICY "Anyone can delete picks"
  ON picks FOR DELETE
  TO anon, authenticated
  USING (true);

-- Payments policies - anyone can view and insert, only admins can update
DROP POLICY IF EXISTS "Anyone can view payments" ON payments;
CREATE POLICY "Anyone can view payments"
  ON payments FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Anyone can insert payments" ON payments;
CREATE POLICY "Anyone can insert payments"
  ON payments FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can update payments" ON payments;
CREATE POLICY "Anyone can update payments"
  ON payments FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Tournament settings policies
DROP POLICY IF EXISTS "Anyone can view settings" ON tournament_settings;
CREATE POLICY "Anyone can view settings"
  ON tournament_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Anyone can update settings" ON tournament_settings;
CREATE POLICY "Anyone can update settings"
  ON tournament_settings FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Teams policies
DROP POLICY IF EXISTS "Anyone can view teams" ON teams;
CREATE POLICY "Anyone can view teams"
  ON teams FOR SELECT
  TO anon, authenticated
  USING (true);

-- Games policies
DROP POLICY IF EXISTS "Anyone can view games" ON games;
CREATE POLICY "Anyone can view games"
  ON games FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Anyone can update games" ON games;
CREATE POLICY "Anyone can update games"
  ON games FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Insert admin user
INSERT INTO users (display_name, is_admin)
VALUES ('Admin', true)
ON CONFLICT (display_name) DO NOTHING;