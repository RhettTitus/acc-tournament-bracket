/*
  # Setup Bracket Game Links

  1. Updates all games with proper next_game_id references
  2. Links First Round winners to Second Round games
  3. Links Second Round winners to Quarterfinal games
  4. Links Quarterfinal winners to Semifinal games
  5. Links Semifinal winners to Championship game
  
  ## Game IDs by Round:
  - First Round: games 1-3 (12v13, 10v15, 11v14)
  - Second Round: games 4-7 (winner 1 v 5, winner 2 v 7, winner 3 v 6, 8 v 9)
  - Quarterfinals: games 8-11 (1 v winner 7, 4 v winner 1, 2 v winner 2, 3 v winner 3)
  - Semifinals: games 12-13 (winner QF1 v winner QF2, winner QF3 v winner QF4)
  - Championship: game 14 (winner SF1 v winner SF2)
*/

-- Update Second Round to link from First Round
UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 2 AND game_number = 1) 
WHERE round = 1 AND game_number = 1;

UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 2 AND game_number = 2)
WHERE round = 1 AND game_number = 2;

UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 2 AND game_number = 3)
WHERE round = 1 AND game_number = 3;

-- Update Quarterfinals to link from Second Round
UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 3 AND game_number = 2)
WHERE round = 2 AND game_number = 1;

UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 3 AND game_number = 3)
WHERE round = 2 AND game_number = 2;

UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 3 AND game_number = 4)
WHERE round = 2 AND game_number = 3;

UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 3 AND game_number = 1)
WHERE round = 2 AND game_number = 4;

-- Update Semifinals to link from Quarterfinals
UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 4 AND game_number = 1)
WHERE round = 3 AND game_number IN (1, 2);

UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 4 AND game_number = 2)
WHERE round = 3 AND game_number IN (3, 4);

-- Update Championship to link from Semifinals
UPDATE games SET next_game_id = (SELECT id FROM games WHERE round = 5 AND game_number = 1)
WHERE round = 4;
