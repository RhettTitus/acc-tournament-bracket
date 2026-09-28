/*
# Add missing RLS policies for admin operations

## Problem
The app is a no-auth (anon-key) app, but several tables are missing the RLS
policies needed for admin and player operations to work:

- `teams` has no UPDATE policy → saving team ranks silently fails.
- `games` has no INSERT or DELETE policy → generating/clearing bracket games fails.
- `users` has no DELETE policy → cannot remove a player.
- `payments` has no DELETE policy → cannot remove a player's payment record.
- `tournament_settings` has no INSERT policy → cannot create initial settings row.

## Changes
Adds the following policies, all scoped to `TO anon, authenticated` (no-auth app):

1. `teams` — UPDATE policy (anyone can update, single-tenant shared data).
2. `games` — INSERT and DELETE policies.
3. `users` — UPDATE and DELETE policies.
4. `payments` — UPDATE (already exists, adding for completeness) and DELETE policies.
5. `tournament_settings` — INSERT policy.

All policies use `USING (true)` / `WITH CHECK (true)` because this is a
single-tenant app with no sign-in screen where all data is intentionally
shared/public.
*/

-- teams: allow UPDATE (for saving ranks)
DROP POLICY IF EXISTS "Anyone can update teams" ON teams;
CREATE POLICY "Anyone can update teams"
  ON teams FOR UPDATE
  TO anon, authenticated
  USING (true) WITH CHECK (true);

-- games: allow INSERT (for bracket generation)
DROP POLICY IF EXISTS "Anyone can insert games" ON games;
CREATE POLICY "Anyone can insert games"
  ON games FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- games: allow DELETE (for clearing bracket)
DROP POLICY IF EXISTS "Anyone can delete games" ON games;
CREATE POLICY "Anyone can delete games"
  ON games FOR DELETE
  TO anon, authenticated
  USING (true);

-- users: allow UPDATE (for admin toggles)
DROP POLICY IF EXISTS "Anyone can update users" ON users;
CREATE POLICY "Anyone can update users"
  ON users FOR UPDATE
  TO anon, authenticated
  USING (true) WITH CHECK (true);

-- users: allow DELETE (for removing a player)
DROP POLICY IF EXISTS "Anyone can delete users" ON users;
CREATE POLICY "Anyone can delete users"
  ON users FOR DELETE
  TO anon, authenticated
  USING (true);

-- payments: allow DELETE (for removing a player's payment)
DROP POLICY IF EXISTS "Anyone can delete payments" ON payments;
CREATE POLICY "Anyone can delete payments"
  ON payments FOR DELETE
  TO anon, authenticated
  USING (true);

-- tournament_settings: allow INSERT (for initial setup)
DROP POLICY IF EXISTS "Anyone can insert settings" ON tournament_settings;
CREATE POLICY "Anyone can insert settings"
  ON tournament_settings FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);
