import React, { useState, useEffect } from 'react';
import { supabase, Game, Team } from '../lib/supabase';
import { Check, Lock, CheckCircle } from 'lucide-react';

interface BracketProps {
  isLocked: boolean;
  userName: string;
  bannerYear: string;
}

export default function Bracket({ isLocked, userName, bannerYear }: BracketProps) {
  const [games, setGames] = useState<Game[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [picks, setPicks] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [tiebreaker, setTiebreaker] = useState<number | ''>('');
  const [bracketSubmitted, setBracketSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadBracketData();
  }, [userName, isLocked]);

  const loadBracketData = async () => {
    setLoading(true);
    try {
      const [gamesRes, teamsRes, picksRes, userRes] = await Promise.all([
        supabase.from('games').select('*').order('round').order('game_number'),
        supabase.from('teams').select('*').order('seed'),
        supabase.from('picks').select('*').eq('user_name', userName),
        supabase.from('users').select('tiebreaker_score, bracket_submitted').eq('display_name', userName).maybeSingle(),
      ]);

      if (gamesRes.error) throw gamesRes.error;
      if (teamsRes.error) throw teamsRes.error;

      setGames(gamesRes.data || []);
      setTeams(teamsRes.data || []);

      const picksMap = new Map<string, string>();
      (picksRes.data || []).forEach((pick) => {
        picksMap.set(pick.game_id, pick.picked_team_id);
      });
      setPicks(picksMap);

      if (userRes.data) {
        setTiebreaker(userRes.data.tiebreaker_score ?? '');
        setBracketSubmitted(userRes.data.bracket_submitted ?? false);
      }
    } catch (error) {
      console.error('Error loading bracket:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTeamById = (id: string | null): Team | null => {
    if (!id) return null;
    return teams.find((t) => t.id === id) || null;
  };

  const getTeamBySeed = (seed: number): Team | null => {
    return teams.find((t) => t.rank === seed) || null;
  };

  const getPickedTeamForGame = (gameId: string | undefined): Team | null => {
    if (!gameId) return null;
    const pickedTeamId = picks.get(gameId);
    return pickedTeamId ? getTeamById(pickedTeamId) : null;
  };

  const getGameByRoundAndNumber = (round: number, gameNumber: number): Game | undefined => {
    return games.find((g) => g.round === round && g.game_number === gameNumber);
  };

  const handleTeamSelection = async (gameId: string | undefined, teamId: string | undefined) => {
    if (!gameId || !teamId || isLocked || bracketSubmitted) return;

    const newPicks = new Map(picks);
    newPicks.set(gameId, teamId);
    setPicks(newPicks);

    try {
      const existingPick = await supabase
        .from('picks')
        .select('id')
        .eq('game_id', gameId)
        .eq('user_name', userName)
        .maybeSingle();

      if (existingPick.data) {
        await supabase
          .from('picks')
          .update({ picked_team_id: teamId, updated_at: new Date().toISOString() })
          .eq('id', existingPick.data.id);
      } else {
        await supabase.from('picks').insert({ user_name: userName, game_id: gameId, picked_team_id: teamId });
      }
    } catch (error) {
      console.error('Error saving pick:', error);
    }
  };

  const handleTiebreakerChange = async (value: number | '') => {
    setTiebreaker(value);
    if (isLocked || value === '') return;

    try {
      await supabase.from('users').update({ tiebreaker_score: value }).eq('display_name', userName);
    } catch (error) {
      console.error('Error saving tiebreaker:', error);
    }
  };

  const handleSubmitBracket = async () => {
    if (isLocked || bracketSubmitted) return;

    const totalGames = games.length;
    const pickedGames = picks.size;

    if (totalGames === 0) {
      setSubmitMessage({ type: 'error', text: 'Tournament bracket is not available yet.' });
      return;
    }

    if (pickedGames < totalGames) {
      setSubmitMessage({
        type: 'error',
        text: `Please complete all ${totalGames} game picks before submitting (${pickedGames}/${totalGames} picked).`,
      });
      return;
    }

    if (tiebreaker === '') {
      setSubmitMessage({ type: 'error', text: 'Please enter a tiebreaker final score before submitting.' });
      return;
    }

    setSubmitting(true);
    setSubmitMessage(null);

    try {
      const { error } = await supabase
        .from('users')
        .update({ bracket_submitted: true, tiebreaker_score: tiebreaker })
        .eq('display_name', userName);

      if (error) throw error;

      setBracketSubmitted(true);
      setSubmitMessage({ type: 'success', text: 'Bracket submitted successfully! Your picks are locked in.' });
    } catch (error) {
      console.error('Error submitting bracket:', error);
      setSubmitMessage({ type: 'error', text: 'Error submitting bracket. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnsubmitBracket = async () => {
    if (isLocked) return;

    setSubmitting(true);
    setSubmitMessage(null);

    try {
      const { error } = await supabase
        .from('users')
        .update({ bracket_submitted: false })
        .eq('display_name', userName);

      if (error) throw error;

      setBracketSubmitted(false);
      setSubmitMessage({ type: 'success', text: 'Bracket unsubmitted! You can now make changes to your picks.' });
    } catch (error) {
      console.error('Error unsubmitting bracket:', error);
      setSubmitMessage({ type: 'error', text: 'Error unsubmitting bracket. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-96">
        <div className="text-gray-600 font-semibold">Loading bracket...</div>
      </div>
    );
  }

  // Games
  const r1g1 = getGameByRoundAndNumber(1, 1);
  const r1g2 = getGameByRoundAndNumber(1, 2);
  const r1g3 = getGameByRoundAndNumber(1, 3);

  const r2g1 = getGameByRoundAndNumber(2, 1);
  const r2g2 = getGameByRoundAndNumber(2, 2);
  const r2g3 = getGameByRoundAndNumber(2, 3);
  const r2g4 = getGameByRoundAndNumber(2, 4);

  const r3g1 = getGameByRoundAndNumber(3, 1);
  const r3g2 = getGameByRoundAndNumber(3, 2);
  const r3g3 = getGameByRoundAndNumber(3, 3);
  const r3g4 = getGameByRoundAndNumber(3, 4);

  const r4g1 = getGameByRoundAndNumber(4, 1);
  const r4g2 = getGameByRoundAndNumber(4, 2);

  const r5g1 = getGameByRoundAndNumber(5, 1);

  // Picked Winners
  const winnerR1G1 = getPickedTeamForGame(r1g1?.id);
  const winnerR1G2 = getPickedTeamForGame(r1g2?.id);
  const winnerR1G3 = getPickedTeamForGame(r1g3?.id);

  const winnerR2G1 = getPickedTeamForGame(r2g1?.id);
  const winnerR2G2 = getPickedTeamForGame(r2g2?.id);
  const winnerR2G3 = getPickedTeamForGame(r2g3?.id);
  const winnerR2G4 = getPickedTeamForGame(r2g4?.id);

  const winnerR3G1 = getPickedTeamForGame(r3g1?.id);
  const winnerR3G2 = getPickedTeamForGame(r3g2?.id);
  const winnerR3G3 = getPickedTeamForGame(r3g3?.id);
  const winnerR3G4 = getPickedTeamForGame(r3g4?.id);

  const winnerR4G1 = getPickedTeamForGame(r4g1?.id);
  const winnerR4G2 = getPickedTeamForGame(r4g2?.id);

  const champion = getPickedTeamForGame(r5g1?.id);

  // Layout Dimensions
  const slotW = 160;
  const colX = [30, 240, 450, 660, 870];

  // Component to render a team sitting directly ON the underline
  const SvgTeamSlot = ({
    x,
    y,
    team,
    gameId,
    isSelected,
  }: {
    x: number;
    y: number;
    team: Team | null;
    gameId?: string;
    isSelected?: boolean;
  }) => {
    return (
      <g>
        {/* Horizontal Line Under Team */}
        <line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
        
        {/* Clickable Team Name sitting right on the line */}
        <foreignObject x={x} y={y - 28} width={slotW} height={28}>
          {team ? (
            <button
              type="button"
              onClick={() => gameId && handleTeamSelection(gameId, team.id)}
              disabled={isLocked || bracketSubmitted || !gameId}
              className={`w-full h-full flex items-center justify-between px-1 text-[13px] font-black uppercase transition-colors tracking-tight select-none ${
                isSelected
                  ? 'bg-blue-100/80 text-[#002f9e]'
                  : 'text-[#0038b8] hover:bg-blue-50/70'
              } ${isLocked || bracketSubmitted || !gameId ? 'cursor-not-allowed opacity-90' : 'cursor-pointer'}`}
            >
              <span className="truncate">
                <span className="font-extrabold mr-1">#{team.rank}</span>
                <span>{team.name}</span>
              </span>
              {isSelected && <Check className="w-3.5 h-3.5 text-[#002f9e] flex-shrink-0 ml-1" />}
            </button>
          ) : (
            <div className="w-full h-full flex items-center px-1 text-xs text-gray-400 italic select-none">
              TBD
            </div>
          )}
        </foreignObject>
      </g>
    );
  };

  // Function to render the smooth curved bracket tree connectors
  const renderConnector = (x1: number, y1: number, y2: number, nextX: number) => {
    const startX = x1 + slotW;
    const connectorX = startX + 22;
    const midY = (y1 + y2) / 2;
    const r = 12;

    return (
      <path
        d={`
          M ${startX} ${y1} 
          H ${connectorX - r} 
          Q ${connectorX} ${y1} ${connectorX} ${y1 + r} 
          V ${midY - r} 
          Q ${connectorX} ${midY} ${connectorX + r} ${midY} 
          H ${nextX}
          M ${startX} ${y2} 
          H ${connectorX - r} 
          Q ${connectorX} ${y2} ${connectorX} ${y2 - r} 
          V ${midY + r} 
          Q ${connectorX} ${midY} ${connectorX + r} ${midY} 
          H ${nextX}
        `}
        fill="none"
        stroke="#0038b8"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    );
  };

  return (
    <div className="p-4 md:p-8 bg-white min-h-screen text-slate-900">
      
      {/* Status Alerts */}
      {isLocked && (
        <div className="mb-6 bg-red-50 border-2 border-red-300 rounded-lg p-4 text-center max-w-4xl mx-auto flex items-center justify-center gap-2">
          <Lock className="w-5 h-5 text-red-700" />
          <p className="text-red-800 font-semibold">Bracket is locked! No more changes allowed.</p>
        </div>
      )}

      {bracketSubmitted && !isLocked && (
        <div className="mb-6 bg-green-50 border-2 border-green-300 rounded-lg p-4 text-center max-w-4xl mx-auto flex items-center justify-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-700" />
          <p className="text-green-800 font-semibold">
            Your bracket has been submitted! To make changes, click the "Change Picks" button below.
          </p>
        </div>
      )}

      {submitMessage && (
        <div
          className={`mb-6 rounded-lg p-4 text-center max-w-4xl mx-auto border-2 ${
            submitMessage.type === 'success'
              ? 'bg-green-50 border-green-300 text-green-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          <p className="font-semibold">{submitMessage.text}</p>
        </div>
      )}

      {/* Submission Card */}
      <div className="bg-slate-50 rounded-xl shadow-sm p-6 mb-8 max-w-3xl mx-auto border border-gray-200">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Player Name:</label>
            <input
              type="text"
              value={userName}
              disabled
              className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-900 font-bold text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
              Tiebreaker (Championship Game Final Score):
            </label>
            <div className="flex gap-2 flex-wrap">
              <input
                type="number"
                value={tiebreaker}
                onChange={(e) => handleTiebreakerChange(e.target.value === '' ? '' : parseInt(e.target.value))}
                disabled={isLocked || bracketSubmitted}
                className="flex-1 min-w-40 px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:opacity-50 font-bold text-sm bg-white"
                placeholder="e.g. 145"
              />
              <button
                onClick={handleSubmitBracket}
                disabled={isLocked || bracketSubmitted || submitting}
                className={`px-6 py-2 rounded-lg font-bold transition-all whitespace-nowrap shadow ${
                  bracketSubmitted
                    ? 'bg-green-600 text-white cursor-default'
                    : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed'
                }`}
              >
                {bracketSubmitted ? 'Submitted' : submitting ? 'Submitting...' : 'Submit Bracket'}
              </button>
              <button
                onClick={handleUnsubmitBracket}
                disabled={isLocked || !bracketSubmitted || submitting}
                className={`px-6 py-2 rounded-lg font-bold transition-all whitespace-nowrap shadow ${
                  !bracketSubmitted || isLocked
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-amber-500 text-white hover:bg-amber-600'
                }`}
              >
                Change Picks
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* TOURNAMENT BRACKET TREE */}
      <div className="overflow-x-auto pb-12">
        <div className="min-w-[1240px] mx-auto bg-white p-4">
          
          {/* Round Pill Headers (Days removed) */}
          <div className="flex gap-[50px] mb-8 pb-3 border-b border-gray-100 pl-8">
            {['FIRST ROUND', 'SECOND ROUND', 'QUARTERFINALS', 'SEMIFINALS', 'CHAMPIONSHIP'].map(
              (title, idx) => (
                <div key={idx} className="w-[160px] text-center flex-shrink-0">
                  <div className="inline-block border-2 border-orange-400 rounded-full px-4 py-1 bg-white shadow-sm">
                    <span className="font-black text-[#0038b8] text-xs tracking-wide">
                      {title}
                    </span>
                  </div>
                </div>
              )
            )}
          </div>

          {/* SVG Canvas with Connected Bracket Lines */}
          <svg className="w-[1240px] h-[1120px]" viewBox="0 0 1240 1120">
            
            {/* ================= COLUMN 1: FIRST ROUND ================= */}
            {/* R1 G1: #10 Stanford (y=70) vs #15 Pitt (y=190) -> meets at y=130 */}
            <SvgTeamSlot
              x={colX[0]}
              y={70}
              team={getTeamBySeed(10)}
              gameId={r1g1?.id}
              isSelected={winnerR1G1?.rank === 10}
            />
            <SvgTeamSlot
              x={colX[0]}
              y={190}
              team={getTeamBySeed(15)}
              gameId={r1g1?.id}
              isSelected={winnerR1G1?.rank === 15}
            />
            {renderConnector(colX[0], 70, 190, colX[1])}

            {/* R1 G2: #11 SMU (y=350) vs #14 Syracuse (y=470) -> meets at y=410 */}
            <SvgTeamSlot
              x={colX[0]}
              y={350}
              team={getTeamBySeed(11)}
              gameId={r1g2?.id}
              isSelected={winnerR1G2?.rank === 11}
            />
            <SvgTeamSlot
              x={colX[0]}
              y={470}
              team={getTeamBySeed(14)}
              gameId={r1g2?.id}
              isSelected={winnerR1G2?.rank === 14}
            />
            {renderConnector(colX[0], 350, 470, colX[1])}

            {/* R1 G3: #12 Virginia Tech (y=860) vs #13 Wake Forest (y=980) -> meets at y=920 */}
            <SvgTeamSlot
              x={colX[0]}
              y={860}
              team={getTeamBySeed(12)}
              gameId={r1g3?.id}
              isSelected={winnerR1G3?.rank === 12}
            />
            <SvgTeamSlot
              x={colX[0]}
              y={980}
              team={getTeamBySeed(13)}
              gameId={r1g3?.id}
              isSelected={winnerR1G3?.rank === 13}
            />
            {renderConnector(colX[0], 860, 980, colX[1])}

            {/* ================= COLUMN 2: SECOND ROUND ================= */}
            {/* R2 G1: Winner R1G1 (y=130) vs #7 NC State (y=250) -> meets at y=190 */}
            <SvgTeamSlot
              x={colX[1]}
              y={130}
              team={winnerR1G1}
              gameId={r2g1?.id}
              isSelected={winnerR2G1?.id === winnerR1G1?.id && !!winnerR1G1}
            />
            <SvgTeamSlot
              x={colX[1]}
              y={250}
              team={getTeamBySeed(7)}
              gameId={r2g1?.id}
              isSelected={winnerR2G1?.rank === 7}
            />
            {renderConnector(colX[1], 130, 250, colX[2])}

            {/* R2 G2: Winner R1G2 (y=410) vs #6 Louisville (y=530) -> meets at y=470 */}
            <SvgTeamSlot
              x={colX[1]}
              y={410}
              team={winnerR1G2}
              gameId={r2g2?.id}
              isSelected={winnerR2G2?.id === winnerR1G2?.id && !!winnerR1G2}
            />
            <SvgTeamSlot
              x={colX[1]}
              y={530}
              team={getTeamBySeed(6)}
              gameId={r2g2?.id}
              isSelected={winnerR2G2?.rank === 6}
            />
            {renderConnector(colX[1], 410, 530, colX[2])}

            {/* R2 G3: #8 Florida State (y=660) vs #9 California (y=780) -> meets at y=720 */}
            <SvgTeamSlot
              x={colX[1]}
              y={660}
              team={getTeamBySeed(8)}
              gameId={r2g3?.id}
              isSelected={winnerR2G3?.rank === 8}
            />
            <SvgTeamSlot
              x={colX[1]}
              y={780}
              team={getTeamBySeed(9)}
              gameId={r2g3?.id}
              isSelected={winnerR2G3?.rank === 9}
            />
            {renderConnector(colX[1], 660, 780, colX[2])}

            {/* R2 G4: Winner R1G3 (y=920) vs #5 Clemson (y=1040) -> meets at y=980 */}
            <SvgTeamSlot
              x={colX[1]}
              y={920}
              team={winnerR1G3}
              gameId={r2g4?.id}
              isSelected={winnerR2G4?.id === winnerR1G3?.id && !!winnerR1G3}
            />
            <SvgTeamSlot
              x={colX[1]}
              y={1040}
              team={getTeamBySeed(5)}
              gameId={r2g4?.id}
              isSelected={winnerR2G4?.rank === 5}
            />
            {renderConnector(colX[1], 920, 1040, colX[2])}

            {/* ================= COLUMN 3: QUARTERFINALS ================= */}
            {/* QF 1: #2 Virginia (y=60) vs Winner R2G1 (y=190) -> meets at y=125 */}
            <SvgTeamSlot
              x={colX[2]}
              y={60}
              team={getTeamBySeed(2)}
              gameId={r3g1?.id}
              isSelected={winnerR3G1?.rank === 2}
            />
            <SvgTeamSlot
              x={colX[2]}
              y={190}
              team={winnerR2G1}
              gameId={r3g1?.id}
              isSelected={winnerR3G1?.id === winnerR2G1?.id && !!winnerR2G1}
            />
            {renderConnector(colX[2], 60, 190, colX[3])}

            {/* QF 2: #3 Miami (y=340) vs Winner R2G2 (y=470) -> meets at y=405 */}
            <SvgTeamSlot
              x={colX[2]}
              y={340}
              team={getTeamBySeed(3)}
              gameId={r3g2?.id}
              isSelected={winnerR3G2?.rank === 3}
            />
            <SvgTeamSlot
              x={colX[2]}
              y={470}
              team={winnerR2G2}
              gameId={r3g2?.id}
              isSelected={winnerR3G2?.id === winnerR2G2?.id && !!winnerR2G2}
            />
            {renderConnector(colX[2], 340, 470, colX[3])}

            {/* QF 3: #1 Duke (y=590) vs Winner R2G3 (y=720) -> meets at y=655 */}
            <SvgTeamSlot
              x={colX[2]}
              y={590}
              team={getTeamBySeed(1)}
              gameId={r3g3?.id}
              isSelected={winnerR3G3?.rank === 1}
            />
            <SvgTeamSlot
              x={colX[2]}
              y={720}
              team={winnerR2G3}
              gameId={r3g3?.id}
              isSelected={winnerR3G3?.id === winnerR2G3?.id && !!winnerR2G3}
            />
            {renderConnector(colX[2], 590, 720, colX[3])}

            {/* QF 4: #4 North Carolina (y=850) vs Winner R2G4 (y=980) -> meets at y=915 */}
            <SvgTeamSlot
              x={colX[2]}
              y={850}
              team={getTeamBySeed(4)}
              gameId={r3g4?.id}
              isSelected={winnerR3G4?.rank === 4}
            />
            <SvgTeamSlot
              x={colX[2]}
              y={980}
              team={winnerR2G4}
              gameId={r3g4?.id}
              isSelected={winnerR3G4?.id === winnerR2G4?.id && !!winnerR2G4}
            />
            {renderConnector(colX[2], 850, 980, colX[3])}

            {/* ================= COLUMN 4: SEMIFINALS ================= */}
            {/* Semifinal 1: Winner QF1 (y=125) vs Winner QF2 (y=405) -> meets at y=265 */}
            <SvgTeamSlot
              x={colX[3]}
              y={125}
              team={winnerR3G1}
              gameId={r4g1?.id}
              isSelected={winnerR4G1?.id === winnerR3G1?.id && !!winnerR3G1}
            />
            <SvgTeamSlot
              x={colX[3]}
              y={405}
              team={winnerR3G2}
              gameId={r4g1?.id}
              isSelected={winnerR4G1?.id === winnerR3G2?.id && !!winnerR3G2}
            />
            {renderConnector(colX[3], 125, 405, colX[4])}

            {/* Semifinal 2: Winner QF3 (y=655) vs Winner QF4 (y=915) -> meets at y=785 */}
            <SvgTeamSlot
              x={colX[3]}
              y={655}
              team={winnerR3G3}
              gameId={r4g2?.id}
              isSelected={winnerR4G2?.id === winnerR3G3?.id && !!winnerR3G3}
            />
            <SvgTeamSlot
              x={colX[3]}
              y={915}
              team={winnerR3G4}
              gameId={r4g2?.id}
              isSelected={winnerR4G2?.id === winnerR3G4?.id && !!winnerR3G4}
            />
            {renderConnector(colX[3], 655, 915, colX[4])}

            {/* ================= COLUMN 5: CHAMPIONSHIP ================= */}
            {/* Championship: Winner Semi 1 (y=265) vs Winner Semi 2 (y=785) -> meets at y=525 */}
            <SvgTeamSlot
              x={colX[4]}
              y={265}
              team={winnerR4G1}
              gameId={r5g1?.id}
              isSelected={champion?.id === winnerR4G1?.id && !!winnerR4G1}
            />
            <SvgTeamSlot
              x={colX[4]}
              y={785}
              team={winnerR4G2}
              gameId={r5g1?.id}
              isSelected={champion?.id === winnerR4G2?.id && !!winnerR4G2}
            />
            {renderConnector(colX[4], 265, 785, 1070)}

            {/* Center "CHAMPIONSHIP" title near the bracket fork */}
            <text
              x={colX[4] + 80}
              y={510}
              textAnchor="middle"
              fill="#0038b8"
              fontSize="16"
              fontWeight="900"
              letterSpacing="1"
            >
              CHAMPIONSHIP
            </text>

            {/* ================= ACC CHAMPION FINISH LINE ================= */}
            {/* Line extending right for Champion */}
            <line x1={1070} y1={525} x2={1220} y2={525} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
            
            {/* Champion Team sitting ON the line */}
            <foreignObject x={1070} y={495} width={150} height={28}>
              <div className="w-full h-full flex items-center px-1 text-[13px] font-black uppercase text-[#002f9e] select-none">
                {champion ? (
                  <span className="truncate">
                    <span className="font-extrabold mr-1">#{champion.rank}</span>
                    <span>{champion.name}</span>
                  </span>
                ) : (
                  <span className="text-gray-400 italic text-xs">TBD</span>
                )}
              </div>
            </foreignObject>

            {/* "ACC CHAMPION" Label underneath the line */}
            <text
              x={1145}
              y={550}
              textAnchor="middle"
              fill="#0038b8"
              fontSize="15"
              fontWeight="900"
              letterSpacing="0.5"
            >
              ACC CHAMPION
            </text>

          </svg>

        </div>
      </div>

    </div>
  );
}