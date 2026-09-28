import { useEffect, useState } from 'react';
import { DollarSign, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';

const teamAbbreviations: Record<string, string> = {
  'Boston College': 'BC',
  California: 'CAL',
  Clemson: 'CLEM',
  Duke: 'DUKE',
  'Florida State': 'FSU',
  'Georgia Tech': 'GT',
  Louisville: 'LOU',
  'Miami (FL)': 'MIA',
  Miami: 'MIA',
  'NC State': 'NCST',
  'North Carolina': 'UNC',
  'Notre Dame': 'ND',
  Pittsburgh: 'PITT',
  SMU: 'SMU',
  Stanford: 'STAN',
  Syracuse: 'CUSE',
  Virginia: 'UVA',
  'Virginia Tech': 'VT',
  'Wake Forest': 'WF',
};

const pointValues = [1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 8, 8, 12];

const roundNames = [
  'Round 1',
  'Round 1',
  'Round 1',
  'Round 2',
  'Round 2',
  'Round 2',
  'Round 2',
  'Quarterfinals',
  'Quarterfinals',
  'Quarterfinals',
  'Quarterfinals',
  'Semifinals',
  'Semifinals',
  'Championship',
];

interface LeaderboardGame {
  id: string;
  round: number;
  game_number: number;
  winner_id: string | null;
  team1_id: string | null;
  team2_id: string | null;
}

interface LeaderboardPick {
  user_name: string;
  game_id: string;
  picked_team_id: string;
  points_earned: number | null;
}

interface LeaderboardTeam {
  id: string;
  name: string;
}

interface PlayerScore {
  userName: string;
  totalPoints: number;
  tiebreaker: number | null;
  gameScores: string[];
  gamePoints: number[];
  gameHasWinner: boolean[];
}

export default function Leaderboard() {
  const [playerScores, setPlayerScores] = useState<PlayerScore[]>([]);
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [totalPot, setTotalPot] = useState(0);
  const [adminTiebreaker, setAdminTiebreaker] = useState<number | null>(null);
  const [isTournamentComplete, setIsTournamentComplete] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const [usersRes, picksRes, gamesRes, teamsRes, paymentsRes, settingsRes] = await Promise.all([
        supabase.from('users').select('display_name, bracket_submitted, tiebreaker_score').eq('bracket_submitted', true),
        supabase.from('picks').select('user_name, game_id, picked_team_id, points_earned'),
        supabase.from('games').select('id, round, game_number, team1_id, team2_id, winner_id').order('round').order('game_number'),
        supabase.from('teams').select('id, name'),
        supabase.from('payments').select('amount').eq('paid', true),
        supabase.from('tournament_settings').select('tiebreaker_score').limit(1).maybeSingle(),
      ]);

      if (usersRes.error) throw usersRes.error;
      if (picksRes.error) throw picksRes.error;
      if (gamesRes.error) throw gamesRes.error;
      if (teamsRes.error) throw teamsRes.error;
      if (paymentsRes.error) throw paymentsRes.error;

      const users = usersRes.data || [];
      const picks = (picksRes.data || []) as LeaderboardPick[];
      const games = (gamesRes.data || []) as LeaderboardGame[];
      const teams = (teamsRes.data || []) as LeaderboardTeam[];
      const teamById = new Map(teams.map((team) => [team.id, team]));

      // Check if Championship game is concluded
      const championshipGame = games.find((g) => g.round === 5 && g.game_number === 1);
      const isComplete = !!championshipGame?.winner_id;
      setIsTournamentComplete(isComplete);

      const resolvedWinnerIds = games.map((game) => {
        if (game.winner_id) return game.winner_id;

        const laterGames = games.filter((candidate) => candidate.round > game.round);
        const advancingTeamIds = [game.team1_id, game.team2_id].filter((teamId): teamId is string =>
          !!teamId && laterGames.some((candidate) => candidate.team1_id === teamId || candidate.team2_id === teamId),
        );

        return advancingTeamIds.length === 1 ? advancingTeamIds[0] : null;
      });

      const scores: PlayerScore[] = users.map((user) => {
        const userPicks = picks.filter((pick) => pick.user_name === user.display_name);
        const gameScores = games.map((game) => {
          const pick = userPicks.find((candidate) => candidate.game_id === game.id);
          if (!pick) return '-';
          const team = teamById.get(pick.picked_team_id);
          return team ? (teamAbbreviations[team.name] || team.name) : '-';
        });
        const gamePoints = games.map((game, index) => {
          const pick = userPicks.find((candidate) => candidate.game_id === game.id);
          if (!pick || !resolvedWinnerIds[index]) return 0;
          return pick.picked_team_id === resolvedWinnerIds[index] ? pointValues[index] : 0;
        });
        const gameHasWinner = resolvedWinnerIds.map((winnerId) => !!winnerId);

        return {
          userName: user.display_name,
          totalPoints: gamePoints.reduce((sum, points) => sum + points, 0),
          tiebreaker: user.tiebreaker_score,
          gameScores,
          gamePoints,
          gameHasWinner,
        };
      });

      scores.sort((a, b) => b.totalPoints - a.totalPoints);
      setPlayerScores(scores);
      setTotalPlayers(users.length);
      setTotalPot((paymentsRes.data || []).reduce((sum, payment) => sum + Number(payment.amount), 0));
      setAdminTiebreaker(settingsRes.data?.tiebreaker_score ?? null);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-96 text-gray-600 font-semibold">Loading leaderboard...</div>;
  }

  const gamesCount = Math.min(playerScores[0]?.gameScores.length || pointValues.length, pointValues.length);
  const maxPoints = playerScores.length > 0 ? playerScores[0].totalPoints : 0;
  
  // Players tied for the highest points
  const topTiedPlayers = playerScores.filter((player) => player.totalPoints === maxPoints && maxPoints > 0);

  // Determine Winners (using tiebreaker if tournament is ended and there's a tie)
  let winningPlayers: PlayerScore[] = [];

  if (topTiedPlayers.length === 1) {
    winningPlayers = topTiedPlayers;
  } else if (topTiedPlayers.length > 1) {
    if (isTournamentComplete && adminTiebreaker != null) {
      const withTiebreakers = topTiedPlayers.filter((p) => p.tiebreaker != null);
      if (withTiebreakers.length > 0) {
        const minDiff = Math.min(...withTiebreakers.map((p) => Math.abs((p.tiebreaker as number) - adminTiebreaker)));
        winningPlayers = withTiebreakers.filter((p) => Math.abs((p.tiebreaker as number) - adminTiebreaker) === minDiff);
      } else {
        winningPlayers = topTiedPlayers;
      }
    } else {
      winningPlayers = topTiedPlayers;
    }
  }

  const winningNames = winningPlayers.map((p) => p.userName);
  const leaderNames = topTiedPlayers.map((p) => p.userName);
  const winnerCount = winningPlayers.length;
  const prizePerWinner = winnerCount > 0 ? totalPot / winnerCount : 0;

  // Track closest tiebreaker for green cell highlights
  const tiebreakerWinners = new Set<string>();
  if (adminTiebreaker != null && playerScores.length > 0) {
    const playersWithTiebreaker = playerScores.filter((player) => player.tiebreaker != null);
    if (playersWithTiebreaker.length > 0) {
      const minDiff = Math.min(...playersWithTiebreaker.map((player) => Math.abs((player.tiebreaker as number) - adminTiebreaker)));
      playersWithTiebreaker.forEach((player) => {
        if (Math.abs((player.tiebreaker as number) - adminTiebreaker) === minDiff) {
          tiebreakerWinners.add(player.userName);
        }
      });
    }
  }

  return (
    <div className="p-6 max-w-[1500px] mx-auto">
      {/* Top Stat Cards */}
      <div className="mb-6 flex flex-wrap gap-4 justify-center">
        <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-4 text-center min-w-48 shadow-sm">
          <div className="text-sm text-blue-700 font-medium mb-1">Total Players</div>
          <div className="text-3xl font-bold text-blue-900">{totalPlayers}</div>
        </div>

        <div className="bg-green-50 border-2 border-green-300 rounded-lg p-4 text-center min-w-48 shadow-sm">
          <DollarSign className="w-6 h-6 text-green-700 mx-auto mb-1" />
          <div className="text-sm text-green-700 font-medium mb-1">Total Pot</div>
          <div className="text-3xl font-bold text-green-900">${totalPot.toFixed(2)}</div>
        </div>

        {playerScores.length > 0 && maxPoints > 0 && (
          <div
            className={`border-2 rounded-lg p-4 text-center min-w-56 shadow-sm transition-all ${
              isTournamentComplete ? 'bg-amber-100 border-amber-400' : 'bg-yellow-50 border-yellow-300'
            }`}
          >
            <Trophy className={`w-6 h-6 mx-auto mb-1 ${isTournamentComplete ? 'text-amber-600' : 'text-yellow-700'}`} />
            
            {/* Dynamic Title: Leader(s) vs Winner(s) */}
            <div className="text-sm font-bold uppercase tracking-wider mb-1 text-yellow-800">
              {isTournamentComplete
                ? winnerCount > 1
                  ? 'Tournament Winners'
                  : 'Tournament Winner'
                : leaderNames.length > 1
                ? 'Current Leaders'
                : 'Current Leader'}
            </div>

            <div className="text-xl font-extrabold text-gray-900">
              {(isTournamentComplete ? winningNames : leaderNames).join(', ')}
            </div>
            
            <div className="text-sm font-semibold text-gray-700 mt-0.5">{maxPoints} pts</div>

            {/* Prize Won Display */}
            {isTournamentComplete && totalPot > 0 && (
              <div className="mt-2 pt-2 border-t border-amber-300/80">
                <span className="inline-block bg-green-600 text-white text-xs font-black px-2.5 py-1 rounded-full shadow-sm">
                  {winnerCount > 1
                    ? `Won $${prizePerWinner.toFixed(2)} each`
                    : `Won $${prizePerWinner.toFixed(2)}`}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Leaderboard Table */}
      <div className="bg-white rounded-lg shadow-lg overflow-hidden border border-gray-300">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[1250px]">
            <thead>
              <tr className="bg-yellow-100 text-gray-900">
                <th className="px-3 py-2 border border-gray-300 text-center font-bold">
                  Total<br />Points
                </th>
                <th className="px-4 py-2 border border-gray-300 text-left font-bold">Name</th>
                {Array.from({ length: gamesCount }, (_, index) => (
                  <th
                    key={index}
                    className={`px-3 py-2 border border-gray-300 text-center font-bold ${
                      index < 3
                        ? 'bg-blue-100'
                        : index < 7
                        ? 'bg-red-100'
                        : index < 11
                        ? 'bg-green-100'
                        : 'bg-orange-100'
                    }`}
                  >
                    Game {index + 1}
                  </th>
                ))}
                <th className="px-3 py-2 border border-gray-300 text-center font-bold">Tiebreaker</th>
              </tr>
            </thead>
            <tbody>
              {playerScores.map((player) => {
                const isWinnerOrLeader = isTournamentComplete
                  ? winningNames.includes(player.userName)
                  : leaderNames.includes(player.userName);
                const isTiebreakerWinner = tiebreakerWinners.has(player.userName);

                return (
                  <tr key={player.userName} className="bg-white hover:bg-gray-50/80 transition-colors">
                    <td
                      className={`px-3 py-2 border border-gray-300 text-center font-bold ${
                        isWinnerOrLeader ? 'bg-green-400 text-gray-900' : 'text-gray-900'
                      }`}
                    >
                      {player.totalPoints}
                    </td>
                    <td className="px-4 py-2 border border-gray-300 font-semibold text-gray-900 whitespace-nowrap">
                      {player.userName}
                      {isTournamentComplete && winningNames.includes(player.userName) && (
                        <span className="ml-2 text-xs font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                          Winner
                        </span>
                      )}
                    </td>
                    {player.gameScores.slice(0, gamesCount).map((team, index) => {
                      const hasWinner = player.gameHasWinner[index];
                      const earnedPoints = player.gamePoints[index];
                      let cellClass = 'text-gray-900';
                      if (hasWinner) {
                        cellClass = earnedPoints > 0 ? 'bg-green-400 text-gray-900 font-bold' : 'bg-red-400 text-gray-900';
                      } else if (team === '-') {
                        cellClass = 'text-gray-400';
                      }
                      return (
                        <td key={index} className={`px-3 py-2 border border-gray-300 text-center font-semibold ${cellClass}`}>
                          {team}
                        </td>
                      );
                    })}
                    <td
                      className={`px-3 py-2 border border-gray-300 text-center font-bold ${
                        isTiebreakerWinner ? 'bg-green-400 text-gray-900' : 'text-gray-900'
                      }`}
                    >
                      {player.tiebreaker ?? '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-yellow-100">
                <td className="px-3 py-2 border border-gray-300 font-bold text-gray-900" colSpan={2}>
                  Total Possible Points
                </td>
                {pointValues.slice(0, gamesCount).map((points, index) => (
                  <td key={index} className="px-3 py-2 border border-gray-300 text-center font-bold">
                    {points}
                  </td>
                ))}
                <td className="border border-gray-300"></td>
              </tr>
              <tr className="bg-gray-50">
                <th className="border border-gray-300"></th>
                <th className="border border-gray-300"></th>
                {roundNames.slice(0, gamesCount).map((name, index) => (
                  <th key={index} className="px-3 py-2 border border-gray-300 text-center text-sm font-bold text-gray-800">
                    {name}
                  </th>
                ))}
                <th className="border border-gray-300"></th>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {playerScores.length === 0 && <div className="text-center py-12 text-gray-500">No submitted brackets yet.</div>}
    </div>
  );
}