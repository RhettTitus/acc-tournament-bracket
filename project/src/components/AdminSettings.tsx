import { useState, useEffect } from 'react';
import { supabase, TournamentSettings, Team, Game } from '../lib/supabase';
import { Settings, Save, Calendar, Edit2, Users, Trash2, AlertTriangle, RefreshCw, Trophy, CheckCircle } from 'lucide-react';

interface AdminSettingsProps {
  isAdmin: boolean;
}

// Maps which game advances to which next round game slot
const ADVANCEMENT_MAP: Record<string, { nextRound: number; nextGameNumber: number; slot: 'team1_id' | 'team2_id' }> = {
  // Round 1 -> Round 2
  '1-1': { nextRound: 2, nextGameNumber: 1, slot: 'team2_id' },
  '1-2': { nextRound: 2, nextGameNumber: 2, slot: 'team2_id' },
  '1-3': { nextRound: 2, nextGameNumber: 4, slot: 'team2_id' },

  // Round 2 -> Round 3
  '2-1': { nextRound: 3, nextGameNumber: 1, slot: 'team2_id' },
  '2-2': { nextRound: 3, nextGameNumber: 2, slot: 'team2_id' },
  '2-3': { nextRound: 3, nextGameNumber: 3, slot: 'team2_id' },
  '2-4': { nextRound: 3, nextGameNumber: 4, slot: 'team2_id' },

  // Round 3 -> Round 4 (Semifinals)
  '3-1': { nextRound: 4, nextGameNumber: 1, slot: 'team1_id' },
  '3-2': { nextRound: 4, nextGameNumber: 1, slot: 'team2_id' },
  '3-3': { nextRound: 4, nextGameNumber: 2, slot: 'team1_id' },
  '3-4': { nextRound: 4, nextGameNumber: 2, slot: 'team2_id' },

  // Round 4 -> Round 5 (Championship)
  '4-1': { nextRound: 5, nextGameNumber: 1, slot: 'team1_id' },
  '4-2': { nextRound: 5, nextGameNumber: 1, slot: 'team2_id' },
};

export default function AdminSettings({ isAdmin }: AdminSettingsProps) {
  const [settings, setSettings] = useState<TournamentSettings | null>(null);
  const [bannerYear, setBannerYear] = useState('');
  const [deadline, setDeadline] = useState('');
  const [teams, setTeams] = useState<Team[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'settings' | 'teams' | 'games' | 'players' | 'reset'>('settings');
  const [bulkRanks, setBulkRanks] = useState<Record<string, number | ''>>({});
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [editingWinner, setEditingWinner] = useState('');
  const [players, setPlayers] = useState<Array<{ id: string; display_name: string; is_admin: boolean; created_at: string }>>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const [seedsSaved, setSeedsSaved] = useState(false);
  const [bracketGenerated, setBracketGenerated] = useState(false);
  const [tiebreakerScore, setTiebreakerScore] = useState<number | ''>('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [settingsRes, teamsRes, gamesRes, playersRes] = await Promise.all([
        supabase.from('tournament_settings').select('*').limit(1).maybeSingle(),
        supabase.from('teams').select('*').order('rank'),
        supabase.from('games').select('*').order('round').order('game_number'),
        supabase.from('users').select('*').order('created_at'),
      ]);

      if (settingsRes.error) throw settingsRes.error;
      if (teamsRes.error) throw teamsRes.error;
      if (gamesRes.error) throw gamesRes.error;
      if (playersRes.error) throw playersRes.error;

      if (settingsRes.data) {
        setSettings(settingsRes.data);
        setBannerYear(settingsRes.data.banner_year);
        const deadlineDate = new Date(settingsRes.data.deadline);
        setDeadline(deadlineDate.toISOString().slice(0, 16));
        setTiebreakerScore(settingsRes.data.tiebreaker_score ?? '');
      }

      setTeams(teamsRes.data || []);
      const rankMap: Record<string, number | ''> = {};
      (teamsRes.data || []).forEach((team) => {
        rankMap[team.id] = team.rank ?? '';
      });
      setBulkRanks(rankMap);
      setGames(gamesRes.data || []);
      setBracketGenerated((gamesRes.data || []).length > 0);
      setPlayers(playersRes.data || []);
    } catch (error) {
      console.error('Error loading data:', error);
      setMessage('Error loading data');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!isAdmin || !settings) {
      setMessage('Only administrators can update settings');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('tournament_settings')
        .update({
          banner_year: bannerYear,
          deadline: new Date(deadline).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', settings.id);

      if (error) throw error;
      setMessage('Settings saved successfully!');
      await loadData();
    } catch (error) {
      console.error('Error saving settings:', error);
      setMessage('Error saving settings');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAllRanks = async () => {
    setSaving(true);
    setMessage('');
    try {
      await supabase.from('teams').update({ rank: null }).neq('id', '00000000-0000-0000-0000-000000000000');

      for (const [teamId, rank] of Object.entries(bulkRanks)) {
        if (rank !== '' && rank !== null) {
          const { error } = await supabase.from('teams').update({ rank }).eq('id', teamId);
          if (error) throw error;
        }
      }

      setMessage('All team seeds saved successfully!');
      setSeedsSaved(true);
      await loadData();
    } catch (error) {
      console.error('Error saving rankings:', error);
      setMessage('Error saving team seeds');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateBracket = async () => {
    try {
      setSaving(true);
      setMessage('Generating ACC bracket...');

      const rankedTeams = teams.filter((t) => t.rank).sort((a, b) => (a.rank || 0) - (b.rank || 0));

      if (rankedTeams.length < 15) {
        setMessage('ACC tournament requires at least 15 ranked teams. Only ' + rankedTeams.length + ' teams have seeds assigned.');
        setSaving(false);
        return;
      }

      await supabase.from('games').delete().neq('id', '');

      const allGames: any[] = [];

      const seed1 = rankedTeams[0];
      const seed2 = rankedTeams[1];
      const seed3 = rankedTeams[2];
      const seed4 = rankedTeams[3];
      const seed5 = rankedTeams[4];
      const seed6 = rankedTeams[5];
      const seed7 = rankedTeams[6];
      const seed8 = rankedTeams[7];
      const seed9 = rankedTeams[8];
      const seed10 = rankedTeams[9];
      const seed11 = rankedTeams[10];
      const seed12 = rankedTeams[11];
      const seed13 = rankedTeams[12];
      const seed14 = rankedTeams[13];
      const seed15 = rankedTeams[14];

      // Round 1
      allGames.push({ round: 1, game_number: 1, team1_id: seed10.id, team2_id: seed15.id, winner_id: null });
      allGames.push({ round: 1, game_number: 2, team1_id: seed11.id, team2_id: seed14.id, winner_id: null });
      allGames.push({ round: 1, game_number: 3, team1_id: seed12.id, team2_id: seed13.id, winner_id: null });

      // Round 2 (advancing spots are TBD null)
      allGames.push({ round: 2, game_number: 1, team1_id: seed7.id, team2_id: null, winner_id: null });
      allGames.push({ round: 2, game_number: 2, team1_id: seed6.id, team2_id: null, winner_id: null });
      allGames.push({ round: 2, game_number: 3, team1_id: seed8.id, team2_id: seed9.id, winner_id: null });
      allGames.push({ round: 2, game_number: 4, team1_id: seed5.id, team2_id: null, winner_id: null });

      // Round 3 (advancing spots are TBD null)
      allGames.push({ round: 3, game_number: 1, team1_id: seed2.id, team2_id: null, winner_id: null });
      allGames.push({ round: 3, game_number: 2, team1_id: seed3.id, team2_id: null, winner_id: null });
      allGames.push({ round: 3, game_number: 3, team1_id: seed1.id, team2_id: null, winner_id: null });
      allGames.push({ round: 3, game_number: 4, team1_id: seed4.id, team2_id: null, winner_id: null });

      // Round 4 (Semifinals - TBD null)
      allGames.push({ round: 4, game_number: 1, team1_id: null, team2_id: null, winner_id: null });
      allGames.push({ round: 4, game_number: 2, team1_id: null, team2_id: null, winner_id: null });

      // Round 5 (Championship - TBD null)
      allGames.push({ round: 5, game_number: 1, team1_id: null, team2_id: null, winner_id: null });

      const { error } = await supabase.from('games').insert(allGames);
      if (error) throw error;

      setMessage('ACC bracket generated successfully with unplayed games set to TBD!');
      setBracketGenerated(true);
      await loadData();
    } catch (error) {
      console.error('Error generating bracket:', error);
      setMessage('Error generating bracket');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWinner = async (game: Game) => {
    try {
      setSaving(true);
      const newWinnerId = editingWinner || null;

      // 1. Update this game's winner
      const { error: gameError } = await supabase
        .from('games')
        .update({ winner_id: newWinnerId })
        .eq('id', game.id);

      if (gameError) throw gameError;

      // 2. Automatically advance the winner to the next round slot (or reset to TBD if cleared)
      const nextMapping = ADVANCEMENT_MAP[`${game.round}-${game.game_number}`];
      if (nextMapping) {
        const nextGame = games.find(
          (g) => g.round === nextMapping.nextRound && g.game_number === nextMapping.nextGameNumber
        );

        if (nextGame) {
          const updatePayload: Record<string, any> = {
            [nextMapping.slot]: newWinnerId,
          };

          // If winner was cleared/changed, also clear downstream winner if it depended on the previous team
          if (nextGame.winner_id && nextGame.winner_id !== newWinnerId) {
            if (game.winner_id === nextGame.winner_id) {
              updatePayload.winner_id = null;
            }
          }

          const { error: nextError } = await supabase
            .from('games')
            .update(updatePayload)
            .eq('id', nextGame.id);

          if (nextError) throw nextError;
        }
      }

      setMessage(
        newWinnerId
          ? 'Winner saved! Next round matchup updated.'
          : 'Game result cleared. Next round reset to TBD.'
      );
      setEditingGameId(null);
      await loadData();
    } catch (error) {
      console.error('Error saving game winner:', error);
      setMessage('Error saving game winner');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTiebreaker = async () => {
    if (!isAdmin || !settings) {
      setMessage('Only administrators can update settings');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('tournament_settings')
        .update({
          tiebreaker_score: tiebreakerScore === '' ? null : tiebreakerScore,
          updated_at: new Date().toISOString(),
        })
        .eq('id', settings.id);

      if (error) throw error;
      setMessage('Tiebreaker score saved successfully!');
      await loadData();
    } catch (error) {
      console.error('Error saving tiebreaker:', error);
      setMessage('Error saving tiebreaker score');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAdmin = async (playerId: string, currentAdmin: boolean) => {
    try {
      const { error } = await supabase.from('users').update({ is_admin: !currentAdmin }).eq('id', playerId);
      if (error) throw error;
      setMessage(`Admin status updated.`);
      await loadData();
    } catch (error) {
      console.error('Error toggling admin:', error);
      setMessage(`Error updating admin status: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleDeletePlayer = async (playerId: string, playerName: string, isAdmin: boolean) => {
    const warning = isAdmin
      ? `${playerName} is an admin. Are you sure you want to delete this admin account and all their bracket picks? This cannot be undone.`
      : `Are you sure you want to delete ${playerName} and all their bracket picks? This cannot be undone.`;
    if (!confirm(warning)) {
      return;
    }

    try {
      await supabase.from('picks').delete().eq('user_name', playerName);
      await supabase.from('payments').delete().eq('user_name', playerName);
      const { error } = await supabase.from('users').delete().eq('id', playerId);

      if (error) throw error;
      setMessage(`Player "${playerName}" deleted successfully.`);
      await loadData();
    } catch (error) {
      console.error('Error deleting player:', error);
      setMessage(`Error deleting player: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleResetTournament = async () => {
    setSaving(true);
    setMessage('');
    try {
      await supabase.from('picks').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('payments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('users').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('games').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('teams').update({ rank: null }).neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('users').update({ bracket_submitted: false, tiebreaker_score: null }).neq('id', '00000000-0000-0000-0000-000000000000');

      setMessage('Tournament reset complete. All players, picks, payments, games, and team rankings have been cleared.');
      setConfirmReset(false);
      await loadData();
    } catch (error) {
      console.error('Error resetting tournament:', error);
      setMessage('Error resetting tournament');
    } finally {
      setSaving(false);
    }
  };

  const getTeam = (teamId: string | null): Team | null => {
    if (!teamId) return null;
    return teams.find((t) => t.id === teamId) || null;
  };

  if (!isAdmin) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="bg-red-50 border-2 border-red-300 rounded-lg p-6 text-center">
          <p className="text-red-800 font-semibold">
            Access Denied: Administrator privileges required
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-96">
        <div className="text-gray-600">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-6">
          <Settings className="w-6 h-6 text-blue-600" />
          <h2 className="text-2xl font-bold text-gray-900">Admin Settings</h2>
        </div>

        <div className="flex gap-2 mb-6 flex-wrap">
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
              activeTab === 'settings'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            Tournament Settings
          </button>
          <button
            onClick={() => setActiveTab('teams')}
            className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
              activeTab === 'teams'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            Teams & Ranking
          </button>
          <button
            onClick={() => setActiveTab('games')}
            className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
              activeTab === 'games'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            Bracket Games (Results)
          </button>
          <button
            onClick={() => setActiveTab('players')}
            className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
              activeTab === 'players'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            Manage Players
          </button>
          <button
            onClick={() => setActiveTab('reset')}
            className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
              activeTab === 'reset'
                ? 'bg-red-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            Reset Tournament
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`mb-6 p-4 rounded-lg ${
            message.includes('Error')
              ? 'bg-red-50 border border-red-300 text-red-800'
              : 'bg-green-50 border border-green-300 text-green-800'
          }`}
        >
          {message}
        </div>
      )}

      {/* TOURNAMENT SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-lg shadow-lg p-6 space-y-6">
          <div>
            <label htmlFor="bannerYear" className="block text-sm font-semibold text-gray-700 mb-2">
              Tournament Year
            </label>
            <input
              id="bannerYear"
              type="text"
              value={bannerYear}
              onChange={(e) => setBannerYear(e.target.value)}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="e.g., 2026"
            />
            <p className="mt-1 text-sm text-gray-500">Year displayed throughout the tournament (header, championship box, footer)</p>
          </div>

          <div>
            <label htmlFor="deadline" className="block text-sm font-semibold text-gray-700 mb-2">
              <Calendar className="w-4 h-4 inline mr-1" />
              Bracket Submission Deadline (EST)
            </label>
            <input
              id="deadline"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="mt-1 text-sm text-gray-500">Set the exact date and time when brackets lock. Timezone: EST</p>
          </div>

          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Save className="w-5 h-5" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>

          <div className="mt-6 bg-blue-50 border border-blue-300 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-2">Current Settings</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>
                <strong>Tournament Year:</strong> {settings?.banner_year}
              </li>
              <li>
                <strong>Deadline:</strong>{' '}
                {settings?.deadline
                  ? new Date(settings.deadline).toLocaleString('en-US', {
                      timeZone: 'America/New_York',
                      dateStyle: 'full',
                      timeStyle: 'short',
                    })
                  : 'Not set'}
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* TEAMS TAB */}
      {activeTab === 'teams' && (
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Assign Team Seeds</h3>
          <p className="text-gray-600 mb-4">
            Select a seed number (1-{teams.length}) for each team. Each seed can only be assigned once. Save all seeds at once when finished.
          </p>
          <div className="overflow-x-auto mb-6">
            <table className="w-full">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Team Name</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Seed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {[...teams].sort((a, b) => a.name.localeCompare(b.name)).map((team, index) => {
                  const currentRank = bulkRanks[team.id] ?? '';
                  const usedSeeds = new Set<number>();
                  Object.entries(bulkRanks).forEach(([id, rank]) => {
                    if (rank !== '' && id !== team.id) {
                      usedSeeds.add(rank);
                    }
                  });
                  return (
                    <tr key={team.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="px-4 py-3 text-gray-900">{team.name}</td>
                      <td className="px-4 py-3">
                        <select
                          value={currentRank}
                          onChange={(e) => {
                            const val = e.target.value === '' ? '' : parseInt(e.target.value);
                            setBulkRanks({ ...bulkRanks, [team.id]: val });
                            setSeedsSaved(false);
                          }}
                          className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">-</option>
                          {Array.from({ length: teams.length }, (_, i) => i + 1).map((n) => (
                            <option key={n} value={n} disabled={usedSeeds.has(n)}>
                              {n}{usedSeeds.has(n) ? ' (taken)' : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleSaveAllRanks}
              disabled={saving || seedsSaved}
              className={`flex-1 font-semibold py-3 px-6 rounded-lg transition-colors ${
                seedsSaved
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 disabled:cursor-not-allowed'
              }`}
            >
              {saving ? 'Saving...' : seedsSaved ? 'All Seeds Saved' : 'Save All Seeds'}
            </button>
            <button
              onClick={handleGenerateBracket}
              disabled={saving}
              className="flex-1 font-semibold py-3 px-6 rounded-lg bg-green-600 hover:bg-green-700 text-white transition-colors disabled:opacity-50"
            >
              {saving ? 'Generating...' : 'Generate Bracket with TBDs'}
            </button>
          </div>
        </div>
      )}

      {/* GAMES (RESULTS) TAB - NO 18-TEAM DROPDOWNS */}
      {activeTab === 'games' && (
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="mb-4">
            <h3 className="text-lg font-bold text-gray-900">Record Game Results</h3>
            <p className="text-sm text-gray-600">
              Select the winner between the 2 playing teams. The winner will automatically advance to the next round.
            </p>
          </div>

          {games.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No games created yet. Assign team seeds and generate the bracket.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {games.map((game) => {
                const team1 = getTeam(game.team1_id);
                const team2 = getTeam(game.team2_id);
                const winner = getTeam(game.winner_id);
                const isReady = !!team1 && !!team2; // True only when both teams are known (not TBD)
                const isChampionship = game.round === 5 && game.game_number === 1;

                return (
                  <div
                    key={game.id}
                    className={`border-2 rounded-lg p-4 transition-all ${
                      isChampionship ? 'border-yellow-400 bg-yellow-50/30' : 'border-gray-200 bg-white'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 text-sm">
                          Round {game.round} - Game {game.game_number}
                          {isChampionship && ' (Championship)'}
                        </span>
                        {winner && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-green-700 bg-green-100 px-2.5 py-0.5 rounded-full">
                            <CheckCircle className="w-3.5 h-3.5" />
                            {isChampionship ? `Champion: ${winner.name}` : `Winner: ${winner.name}`}
                          </span>
                        )}
                      </div>

                      {/* Only allow editing when both teams are determined */}
                      {isReady ? (
                        editingGameId !== game.id && (
                          <button
                            onClick={() => {
                              setEditingGameId(game.id);
                              setEditingWinner(game.winner_id || '');
                            }}
                            className="flex items-center gap-1 px-3 py-1 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded text-sm font-medium transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                            {winner ? 'Change Winner' : 'Set Winner'}
                          </button>
                        )
                      ) : (
                        <span className="text-xs text-gray-400 italic bg-gray-100 px-2.5 py-1 rounded">
                          Waiting on prior game results (TBD)
                        </span>
                      )}
                    </div>

                    {/* MATCHUP DISPLAY */}
                    <div className="flex items-center justify-between py-2 px-4 bg-gray-50 rounded-lg border border-gray-200 mb-2">
                      <div className="text-center flex-1">
                        <p className={`font-bold ${team1 ? 'text-gray-900' : 'text-gray-400 italic'}`}>
                          {team1 ? team1.name : 'TBD'}
                        </p>
                        {team1 && <p className="text-xs text-gray-500 font-semibold">#{team1.rank}</p>}
                      </div>

                      <span className="text-gray-400 font-bold px-4 text-xs">VS</span>

                      <div className="text-center flex-1">
                        <p className={`font-bold ${team2 ? 'text-gray-900' : 'text-gray-400 italic'}`}>
                          {team2 ? team2.name : 'TBD'}
                        </p>
                        {team2 && <p className="text-xs text-gray-500 font-semibold">#{team2.rank}</p>}
                      </div>
                    </div>

                    {/* EDIT BOX: ONLY CONTAINS THE WINNER DROPDOWN WITH THE 2 PLAYING TEAMS */}
                    {editingGameId === game.id && (
                      <div className="mt-3 p-4 bg-blue-50/50 rounded-lg border border-blue-200 space-y-3">
                        <div>
                          <label className="block text-sm font-bold text-gray-800 mb-1">
                            Choose Game Winner:
                          </label>
                          <select
                            value={editingWinner}
                            onChange={(e) => setEditingWinner(e.target.value)}
                            className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-semibold bg-white"
                          >
                            <option value="">-- Not Decided Yet (In Progress) --</option>
                            {team1 && (
                              <option value={team1.id}>
                                #{team1.rank} {team1.name}
                              </option>
                            )}
                            {team2 && (
                              <option value={team2.id}>
                                #{team2.rank} {team2.name}
                              </option>
                            )}
                          </select>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => handleSaveWinner(game)}
                            disabled={saving}
                            className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-colors disabled:opacity-50"
                          >
                            {saving ? 'Saving...' : 'Save & Advance Winner'}
                          </button>
                          <button
                            onClick={() => setEditingGameId(null)}
                            disabled={saving}
                            className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded-lg font-medium transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Championship Tiebreaker Score */}
          {games.length > 0 && (
            <div className="mt-8 border-2 border-yellow-300 rounded-lg p-5 bg-yellow-50">
              <h4 className="font-bold text-gray-900 mb-1">Official Championship Tiebreaker Score</h4>
              <p className="text-sm text-gray-600 mb-3">
                Set the actual final championship game score used for the tiebreaker. Players whose tiebreaker guess is closest to this number win ties.
              </p>
              <div className="flex gap-2 items-center">
                <input
                  type="number"
                  value={tiebreakerScore}
                  onChange={(e) => setTiebreakerScore(e.target.value === '' ? '' : parseInt(e.target.value))}
                  className="flex-1 px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter final championship score"
                />
                <button
                  onClick={handleSaveTiebreaker}
                  disabled={saving}
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? 'Saving...' : 'Save Tiebreaker'}
                </button>
              </div>
              {settings?.tiebreaker_score != null && (
                <p className="text-sm text-green-700 font-semibold mt-2">
                  Current tiebreaker score: {settings.tiebreaker_score}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* MANAGE PLAYERS TAB */}
      {activeTab === 'players' && (
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-bold text-gray-900">Manage Players</h3>
          </div>
          <p className="text-gray-600 mb-4">
            Remove a player and all their associated bracket picks and payment records. This is useful if someone made a mistake when entering their name.
          </p>
          {players.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No players have joined yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Player Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Role</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Joined</th>
                    <th className="px-4 py-3 text-center font-semibold text-gray-700">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {players.map((player, index) => (
                    <tr key={player.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="px-4 py-3 font-semibold text-gray-900">{player.display_name}</td>
                      <td className="px-4 py-3">
                        {player.is_admin ? (
                          <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold">
                            <Settings className="w-3 h-3" />
                            Admin
                          </span>
                        ) : (
                          <span className="text-gray-600 text-sm">Player</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {new Date(player.created_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleToggleAdmin(player.id, player.is_admin)}
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                              player.is_admin
                                ? 'bg-blue-100 hover:bg-blue-200 text-blue-800'
                                : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                            }`}
                          >
                            <Settings className="w-4 h-4" />
                            {player.is_admin ? 'Demote' : 'Promote'}
                          </button>
                          <button
                            onClick={() => handleDeletePlayer(player.id, player.display_name, player.is_admin)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium transition-colors bg-red-100 hover:bg-red-200 text-red-800"
                          >
                            <Trash2 className="w-4 h-4" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* RESET TOURNAMENT TAB */}
      {activeTab === 'reset' && (
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h3 className="text-lg font-bold text-gray-900">Reset Tournament</h3>
          </div>
          <p className="text-gray-600 mb-4">
            This will permanently delete <strong>all players, bracket picks, payment records, and generated games</strong>, and reset all team rankings back to "-".
            Use this when starting a fresh tournament for a new year. Team data and tournament settings will be preserved.
          </p>

          <div className="bg-red-50 border-2 border-red-300 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-red-900 mb-1">Warning: This action cannot be undone.</p>
                <p className="text-sm text-red-700">
                  All player entries, picks, and payments will be permanently removed. Make sure you have finished settling the current tournament before resetting.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
              <Users className="w-5 h-5 text-gray-600 mx-auto mb-1" />
              <div className="text-2xl font-bold text-gray-900">{players.length}</div>
              <div className="text-xs text-gray-500">Players</div>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
              <Trophy className="w-5 h-5 text-gray-600 mx-auto mb-1" />
              <div className="text-2xl font-bold text-gray-900">{games.length}</div>
              <div className="text-xs text-gray-500">Games</div>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
              <Settings className="w-5 h-5 text-gray-600 mx-auto mb-1" />
              <div className="text-2xl font-bold text-gray-900">{teams.length}</div>
              <div className="text-xs text-gray-500">Teams (kept)</div>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
              <Calendar className="w-5 h-5 text-gray-600 mx-auto mb-1" />
              <div className="text-2xl font-bold text-gray-900">{settings?.banner_year || '-'}</div>
              <div className="text-xs text-gray-500">Year (kept)</div>
            </div>
          </div>

          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Trash2 className="w-5 h-5" />
              Reset Tournament Data
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-center font-semibold text-red-900">Are you absolutely sure? Type-confirm below.</p>
              <div className="flex gap-3">
                <button
                  onClick={handleResetTournament}
                  disabled={saving}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <RefreshCw className={`w-5 h-5 ${saving ? 'animate-spin' : ''}`} />
                  {saving ? 'Resetting...' : 'Yes, Delete Everything'}
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  disabled={saving}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}