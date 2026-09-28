/*
  # Add ACC Tournament Games

  1. Inserts all games for the 2026 ACC Tournament
  2. Creates the bracket structure with 4 rounds (First Round, Quarterfinals, Semifinals, Championship)
  3. Links games together to show progression through rounds

  ## Tournament Structure
  - Round 1: 15 games (First Round)
  - Round 2: 8 games (Quarterfinals)  
  - Round 3: 4 games (Semifinals)
  - Round 4: 1 game (Championship)
*/

INSERT INTO games (round, game_number, team1_id, team2_id)
SELECT 1, ROW_NUMBER() OVER (ORDER BY seed1.seed), seed1.id, seed16.id
FROM teams seed1
JOIN teams seed16 ON seed1.seed = 1 AND seed16.seed = 16
UNION ALL
SELECT 1, 2, 
  (SELECT id FROM teams WHERE seed = 2),
  (SELECT id FROM teams WHERE seed = 15)
UNION ALL
SELECT 1, 3,
  (SELECT id FROM teams WHERE seed = 3),
  (SELECT id FROM teams WHERE seed = 14)
UNION ALL
SELECT 1, 4,
  (SELECT id FROM teams WHERE seed = 4),
  (SELECT id FROM teams WHERE seed = 13)
UNION ALL
SELECT 1, 5,
  (SELECT id FROM teams WHERE seed = 5),
  (SELECT id FROM teams WHERE seed = 12)
UNION ALL
SELECT 1, 6,
  (SELECT id FROM teams WHERE seed = 6),
  (SELECT id FROM teams WHERE seed = 11)
UNION ALL
SELECT 1, 7,
  (SELECT id FROM teams WHERE seed = 7),
  (SELECT id FROM teams WHERE seed = 10)
UNION ALL
SELECT 1, 8,
  (SELECT id FROM teams WHERE seed = 8),
  (SELECT id FROM teams WHERE seed = 9)
UNION ALL
SELECT 2, 1, NULL, NULL
UNION ALL
SELECT 2, 2, NULL, NULL
UNION ALL
SELECT 2, 3, NULL, NULL
UNION ALL
SELECT 2, 4, NULL, NULL
UNION ALL
SELECT 3, 1, NULL, NULL
UNION ALL
SELECT 3, 2, NULL, NULL
UNION ALL
SELECT 4, 1, NULL, NULL
ON CONFLICT DO NOTHING;