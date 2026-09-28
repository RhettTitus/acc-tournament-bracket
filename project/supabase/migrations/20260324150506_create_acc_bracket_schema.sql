/*
  # ACC Bracket Tournament Schema

  ## Overview
  Creates the complete database schema for an ACC tournament bracket application similar to March Madness.

  ## New Tables
  
  ### `users`
  - `id` (uuid, primary key) - User identifier
  - `display_name` (text) - User's display name for the bracket
  - `email` (text, unique) - User email
  - `is_admin` (boolean) - Whether user is admin
  - `created_at` (timestamptz) - When user joined
  
  ### `tournament_settings`
  - `id` (uuid, primary key) - Settings identifier
  - `banner_year` (text) - Year to display on banner (e.g., "2024")
  - `deadline` (timestamptz) - When bracket selections lock
  - `tournament_started` (boolean) - Whether tournament has begun
  - `updated_at` (timestamptz) - Last update time
  
  ### `teams`
  - `id` (uuid, primary key) - Team identifier
  - `name` (text) - Team name
  - `seed` (integer) - Tournament seed (1-15)
  - `created_at` (timestamptz)
  
  ### `games`
  - `id` (uuid, primary key) - Game identifier
  - `round` (integer) - Round number (1=first round, 2=quarterfinals, 3=semifinals, 4=finals)
  - `game_number` (integer) - Game number within tournament
  - `team1_id` (uuid, nullable) - First team (null if TBD)
  - `team2_id` (uuid, nullable) - Second team (null if TBD)
  - `winner_id` (uuid, nullable) - Winning team (null if not played yet)
  - `next_game_id` (uuid, nullable) - Next game winner advances to
  - `created_at` (timestamptz)
  
  ### `picks`
  - `id` (uuid, primary key) - Pick identifier
  - `user_id` (uuid) - User who made pick
  - `game_id` (uuid) - Game being picked
  - `picked_team_id` (uuid) - Team user picked to win
  - `points_earned` (integer) - Points earned (0 if not scored yet)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)
  
  ### `payments`
  - `id` (uuid, primary key) - Payment identifier
  - `user_id` (uuid) - User who paid
  - `amount` (numeric) - Amount paid (default 5.00)
  - `paid` (boolean) - Whether payment received
  - `created_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Authenticated users can read most data
  - Only users can update their own picks (before deadline)
  - Admin can update tournament settings, games, and payments
*/

-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL,
  email text UNIQUE NOT NULL,
  is_admin boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create tournament settings table
CREATE TABLE IF NOT EXISTS tournament_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  banner_year text DEFAULT EXTRACT(YEAR FROM now())::text,
  deadline timestamptz DEFAULT (now() + interval '7 days'),
  tournament_started boolean DEFAULT false,
  updated_at timestamptz DEFAULT now()
);

-- Create teams table
CREATE TABLE IF NOT EXISTS teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  seed integer NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create games table
CREATE TABLE IF NOT EXISTS games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round integer NOT NULL,
  game_number integer NOT NULL,
  team1_id uuid REFERENCES teams(id),
  team2_id uuid REFERENCES teams(id),
  winner_id uuid REFERENCES teams(id),
  next_game_id uuid REFERENCES games(id),
  created_at timestamptz DEFAULT now()
);

-- Create picks table
CREATE TABLE IF NOT EXISTS picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  game_id uuid REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  picked_team_id uuid REFERENCES teams(id) NOT NULL,
  points_earned integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, game_id)
);

-- Create payments table
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  amount numeric DEFAULT 5.00,
  paid boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE picks ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Users policies
CREATE POLICY "Users can read all users"
  ON users FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (id = (SELECT id FROM users WHERE email = auth.jwt()->>'email'))
  WITH CHECK (id = (SELECT id FROM users WHERE email = auth.jwt()->>'email'));

-- Tournament settings policies
CREATE POLICY "Anyone can read tournament settings"
  ON tournament_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin can update tournament settings"
  ON tournament_settings FOR UPDATE
  TO authenticated
  USING ((SELECT is_admin FROM users WHERE email = auth.jwt()->>'email'))
  WITH CHECK ((SELECT is_admin FROM users WHERE email = auth.jwt()->>'email'));

-- Teams policies
CREATE POLICY "Anyone can read teams"
  ON teams FOR SELECT
  TO authenticated
  USING (true);

-- Games policies
CREATE POLICY "Anyone can read games"
  ON games FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin can update games"
  ON games FOR UPDATE
  TO authenticated
  USING ((SELECT is_admin FROM users WHERE email = auth.jwt()->>'email'))
  WITH CHECK ((SELECT is_admin FROM users WHERE email = auth.jwt()->>'email'));

-- Picks policies
CREATE POLICY "Users can read all picks"
  ON picks FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own picks"
  ON picks FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT id FROM users WHERE email = auth.jwt()->>'email') AND
    (SELECT deadline FROM tournament_settings LIMIT 1) > now()
  );

CREATE POLICY "Users can update own picks before deadline"
  ON picks FOR UPDATE
  TO authenticated
  USING (
    user_id = (SELECT id FROM users WHERE email = auth.jwt()->>'email') AND
    (SELECT deadline FROM tournament_settings LIMIT 1) > now()
  )
  WITH CHECK (
    user_id = (SELECT id FROM users WHERE email = auth.jwt()->>'email') AND
    (SELECT deadline FROM tournament_settings LIMIT 1) > now()
  );

CREATE POLICY "Admin can update any picks"
  ON picks FOR UPDATE
  TO authenticated
  USING ((SELECT is_admin FROM users WHERE email = auth.jwt()->>'email'))
  WITH CHECK ((SELECT is_admin FROM users WHERE email = auth.jwt()->>'email'));

-- Payments policies
CREATE POLICY "Users can read all payments"
  ON payments FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin can manage payments"
  ON payments FOR ALL
  TO authenticated
  USING ((SELECT is_admin FROM users WHERE email = auth.jwt()->>'email'))
  WITH CHECK ((SELECT is_admin FROM users WHERE email = auth.jwt()->>'email'));

-- Insert default tournament settings
INSERT INTO tournament_settings (banner_year, deadline, tournament_started)
VALUES (
  EXTRACT(YEAR FROM now())::text,
  now() + interval '7 days',
  false
)
ON CONFLICT DO NOTHING;

-- Insert sample ACC teams (15 teams for typical ACC tournament)
INSERT INTO teams (name, seed) VALUES
  ('Duke', 1),
  ('North Carolina', 2),
  ('Virginia', 3),
  ('Miami', 4),
  ('Clemson', 5),
  ('Virginia Tech', 6),
  ('NC State', 7),
  ('Pittsburgh', 8),
  ('Wake Forest', 9),
  ('Syracuse', 10),
  ('Florida State', 11),
  ('Louisville', 12),
  ('Georgia Tech', 13),
  ('Boston College', 14),
  ('Notre Dame', 15)
ON CONFLICT DO NOTHING;