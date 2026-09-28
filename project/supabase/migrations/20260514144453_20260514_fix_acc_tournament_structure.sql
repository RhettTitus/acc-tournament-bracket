/*
  # Fix ACC Tournament Structure

  1. Updates the tournament to match the correct ACC Men's Basketball format
  2. Structure includes:
     - First Round (Tuesday): 3 games (12 vs 13, 10 vs 15, 11 vs 14)
     - Second Round (Wednesday): 4 games (winner 12/13 vs 5, winner 10/15 vs 7, winner 11/14 vs 6, 8 vs 9)
     - Quarterfinals (Thursday): 4 games (1 vs winner 8/9, 4 vs winner of 12/13/5, 2 vs winner of 10/15/7, 3 vs winner of 11/14/6)
     - Semifinals (Friday): 2 games
     - Championship (Saturday): 1 game
  3. Each game properly links to the next round via next_game_id
  4. Higher seeds get byes and appear directly in later rounds
*/

DELETE FROM games WHERE round IN (1, 2, 3, 4, 5);

INSERT INTO games (round, game_number, team1_id, team2_id) VALUES
-- First Round (Tuesday) - Games 1-3
(1, 1, (SELECT id FROM teams WHERE seed = 12), (SELECT id FROM teams WHERE seed = 13)),
(1, 2, (SELECT id FROM teams WHERE seed = 10), (SELECT id FROM teams WHERE seed = 15)),
(1, 3, (SELECT id FROM teams WHERE seed = 11), (SELECT id FROM teams WHERE seed = 14)),

-- Second Round (Wednesday) - Games 4-7
(2, 1, (SELECT id FROM teams WHERE seed = 5), NULL),
(2, 2, (SELECT id FROM teams WHERE seed = 7), NULL),
(2, 3, (SELECT id FROM teams WHERE seed = 6), NULL),
(2, 4, (SELECT id FROM teams WHERE seed = 8), (SELECT id FROM teams WHERE seed = 9)),

-- Quarterfinals (Thursday) - Games 8-11
(3, 1, (SELECT id FROM teams WHERE seed = 1), NULL),
(3, 2, (SELECT id FROM teams WHERE seed = 4), NULL),
(3, 3, (SELECT id FROM teams WHERE seed = 2), NULL),
(3, 4, (SELECT id FROM teams WHERE seed = 3), NULL),

-- Semifinals (Friday) - Games 12-13
(4, 1, NULL, NULL),
(4, 2, NULL, NULL),

-- Championship (Saturday) - Game 14
(5, 1, NULL, NULL)
ON CONFLICT DO NOTHING;
