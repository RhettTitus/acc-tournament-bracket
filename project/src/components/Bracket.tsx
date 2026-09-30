import React, { useState, useEffect } from 'react';
import { supabase, Game, Team } from '../lib/supabase';
import { Check, Lock, CheckCircle, Info } from 'lucide-react';

interface BracketProps {
  isLocked: boolean;
  userName: string;
  bannerYear: string;
  entryNumber?: number;
  totalEntries?: number;
}

export default function Bracket({ isLocked, userName, bannerYear, entryNumber, totalEntries }: BracketProps) {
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
      setSubmitMessage({ type: 'success', text: `Bracket #${entryNumber || 1} submitted successfully! Your picks are locked in.` });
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
      setSubmitMessage({ type: 'success', text: `Bracket #${entryNumber || 1} unlocked! You can now make changes.` });
    } catch (error) {
      console.error('Error unsubmitting bracket:', error);
      setSubmitMessage({ type: 'error', text: 'Error unlocking bracket. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-gray-400 font-semibold">Loading bracket...</div>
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

  // SVG Grid Coordinates (With spacing buffer)
  const slotW = 160;
  const colX = [30, 240, 450, 660, 870];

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
        
        {/* Clickable Team Name */}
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
    <div id={`bracket-${userName.replace(/\s+/g, '-')}`} className="bg-[#0b1b3d] rounded-2xl shadow-xl p-4 sm:p-6 border border-blue-900/60 mb-8 text-slate-100">
      
      {/* 1. Header Badge: Shows "#1 Bracket 1" or "#2 Bracket 2" */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-blue-900/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-400/50 flex items-center justify-center text-orange-400 font-black text-lg">
            #{entryNumber || 1}
          </div>
          <div>
            <h2 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
              <span>Bracket #{entryNumber || 1}</span>
              {totalEntries && totalEntries > 1 && (
                <span className="text-xs font-bold text-orange-400 bg-orange-950/60 px-2.5 py-0.5 rounded-full border border-orange-500/30">
                  Entry {entryNumber} of {totalEntries}
                </span>
              )}
            </h2>
            <p className="text-xs text-blue-200">
              {bracketSubmitted ? 'Bracket picks locked in' : 'Click teams on the tree below to make your picks'}
            </p>
          </div>
        </div>

        {/* Lock / Submitted Status */}
        <div>
          {isLocked ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-red-950/60 text-red-300 border border-red-800">
              <Lock className="w-3.5 h-3.5" /> Brackets Locked
            </span>
          ) : bracketSubmitted ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-green-950/60 text-green-300 border border-green-800">
              <CheckCircle className="w-3.5 h-3.5" /> Submitted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-amber-950/60 text-amber-300 border border-amber-800">
              In Progress (Not Submitted)
            </span>
          )}
        </div>
      </div>

      {submitMessage && (
        <div
          className={`mb-4 rounded-lg p-3 text-center text-sm font-semibold border ${
            submitMessage.type === 'success'
              ? 'bg-green-950/80 border-green-700 text-green-200'
              : 'bg-red-950/80 border-red-700 text-red-200'
          }`}
        >
          {submitMessage.text}
        </div>
      )}

      {/* 2. Lined Tournament Tree SVG (Placed directly under the title) */}
      <div className="w-full bg-white rounded-xl p-3 sm:p-5 overflow-x-auto shadow-inner border border-gray-300 text-slate-900 mb-6">
        <div className="w-full min-w-[800px]">
          <svg
            className="w-full h-auto block"
            viewBox="0 0 1240 1180"
            preserveAspectRatio="xMidYMid meet"
          >
            {/* Round Pill Headers */}
            {['FIRST ROUND', 'SECOND ROUND', 'QUARTERFINALS', 'SEMIFINALS', 'CHAMPIONSHIP'].map(
              (title, idx) => (
                <g key={idx}>
                  <rect
                    x={colX[idx] + 5}
                    y={15}
                    width={150}
                    height={28}
                    rx={14}
                    fill="#ffffff"
                    stroke="#f97316"
                    strokeWidth="2"
                  />
                  <text
                    x={colX[idx] + 80}
                    y={33}
                    textAnchor="middle"
                    fill="#0038b8"
                    fontSize="11.5"
                    fontWeight="900"
                    letterSpacing="0.5"
                    alignmentBaseline="middle"
                  >
                    {title}
                  </text>
                </g>
              )
            )}

            {/* Divider Line */}
            <line x1={20} y1={55} x2={1220} y2={55} stroke="#e2e8f0" strokeWidth="2" />

            {/* ================= COLUMN 1: FIRST ROUND ================= */}
            <SvgTeamSlot
              x={colX[0]}
              y={120}
              team={getTeamBySeed(10)}
              gameId={r1g1?.id}
              isSelected={winnerR1G1?.rank === 10}
            />
            <SvgTeamSlot
              x={colX[0]}
              y={240}
              team={getTeamBySeed(15)}
              gameId={r1g1?.id}
              isSelected={winnerR1G1?.rank === 15}
            />
            {renderConnector(colX[0], 120, 240, colX[1])}

            <SvgTeamSlot
              x={colX[0]}
              y={400}
              team={getTeamBySeed(11)}
              gameId={r1g2?.id}
              isSelected={winnerR1G2?.rank === 11}
            />
            <SvgTeamSlot
              x={colX[0]}
              y={520}
              team={getTeamBySeed(14)}
              gameId={r1g2?.id}
              isSelected={winnerR1G2?.rank === 14}
            />
            {renderConnector(colX[0], 400, 520, colX[1])}

            <SvgTeamSlot
              x={colX[0]}
              y={910}
              team={getTeamBySeed(12)}
              gameId={r1g3?.id}
              isSelected={winnerR1G3?.rank === 12}
            />
            <SvgTeamSlot
              x={colX[0]}
              y={1030}
              team={getTeamBySeed(13)}
              gameId={r1g3?.id}
              isSelected={winnerR1G3?.rank === 13}
            />
            {renderConnector(colX[0], 910, 1030, colX[1])}

            {/* ================= COLUMN 2: SECOND ROUND ================= */}
            <SvgTeamSlot
              x={colX[1]}
              y={180}
              team={winnerR1G1}
              gameId={r2g1?.id}
              isSelected={winnerR2G1?.id === winnerR1G1?.id && !!winnerR1G1}
            />
            <SvgTeamSlot
              x={colX[1]}
              y={300}
              team={getTeamBySeed(7)}
              gameId={r2g1?.id}
              isSelected={winnerR2G1?.rank === 7}
            />
            {renderConnector(colX[1], 180, 300, colX[2])}

            <SvgTeamSlot
              x={colX[1]}
              y={460}
              team={winnerR1G2}
              gameId={r2g2?.id}
              isSelected={winnerR2G2?.id === winnerR1G2?.id && !!winnerR1G2}
            />
            <SvgTeamSlot
              x={colX[1]}
              y={580}
              team={getTeamBySeed(6)}
              gameId={r2g2?.id}
              isSelected={winnerR2G2?.rank === 6}
            />
            {renderConnector(colX[1], 460, 580, colX[2])}

            <SvgTeamSlot
              x={colX[1]}
              y={710}
              team={getTeamBySeed(8)}
              gameId={r2g3?.id}
              isSelected={winnerR2G3?.rank === 8}
            />
            <SvgTeamSlot
              x={colX[1]}
              y={830}
              team={getTeamBySeed(9)}
              gameId={r2g3?.id}
              isSelected={winnerR2G3?.rank === 9}
            />
            {renderConnector(colX[1], 710, 830, colX[2])}

            <SvgTeamSlot
              x={colX[1]}
              y={970}
              team={winnerR1G3}
              gameId={r2g4?.id}
              isSelected={winnerR2G4?.id === winnerR1G3?.id && !!winnerR1G3}
            />
            <SvgTeamSlot
              x={colX[1]}
              y={1090}
              team={getTeamBySeed(5)}
              gameId={r2g4?.id}
              isSelected={winnerR2G4?.rank === 5}
            />
            {renderConnector(colX[1], 970, 1090, colX[2])}

            {/* ================= COLUMN 3: QUARTERFINALS ================= */}
            <SvgTeamSlot
              x={colX[2]}
              y={110}
              team={getTeamBySeed(2)}
              gameId={r3g1?.id}
              isSelected={winnerR3G1?.rank === 2}
            />
            <SvgTeamSlot
              x={colX[2]}
              y={240}
              team={winnerR2G1}
              gameId={r3g1?.id}
              isSelected={winnerR3G1?.id === winnerR2G1?.id && !!winnerR2G1}
            />
            {renderConnector(colX[2], 110, 240, colX[3])}

            <SvgTeamSlot
              x={colX[2]}
              y={390}
              team={getTeamBySeed(3)}
              gameId={r3g2?.id}
              isSelected={winnerR3G2?.rank === 3}
            />
            <SvgTeamSlot
              x={colX[2]}
              y={520}
              team={winnerR2G2}
              gameId={r3g2?.id}
              isSelected={winnerR3G2?.id === winnerR2G2?.id && !!winnerR2G2}
            />
            {renderConnector(colX[2], 390, 520, colX[3])}

            <SvgTeamSlot
              x={colX[2]}
              y={640}
              team={getTeamBySeed(1)}
              gameId={r3g3?.id}
              isSelected={winnerR3G3?.rank === 1}
            />
            <SvgTeamSlot
              x={colX[2]}
              y={770}
              team={winnerR2G3}
              gameId={r3g3?.id}
              isSelected={winnerR3G3?.id === winnerR2G3?.id && !!winnerR2G3}
            />
            {renderConnector(colX[2], 640, 770, colX[3])}

            <SvgTeamSlot
              x={colX[2]}
              y={900}
              team={getTeamBySeed(4)}
              gameId={r3g4?.id}
              isSelected={winnerR3G4?.rank === 4}
            />
            <SvgTeamSlot
              x={colX[2]}
              y={1030}
              team={winnerR2G4}
              gameId={r3g4?.id}
              isSelected={winnerR3G4?.id === winnerR2G4?.id && !!winnerR2G4}
            />
            {renderConnector(colX[2], 900, 1030, colX[3])}

            {/* ================= COLUMN 4: SEMIFINALS ================= */}
            <SvgTeamSlot
              x={colX[3]}
              y={175}
              team={winnerR3G1}
              gameId={r4g1?.id}
              isSelected={winnerR4G1?.id === winnerR3G1?.id && !!winnerR3G1}
            />
            <SvgTeamSlot
              x={colX[3]}
              y={455}
              team={winnerR3G2}
              gameId={r4g1?.id}
              isSelected={winnerR4G1?.id === winnerR3G2?.id && !!winnerR3G2}
            />
            {renderConnector(colX[3], 175, 455, colX[4])}

            <SvgTeamSlot
              x={colX[3]}
              y={705}
              team={winnerR3G3}
              gameId={r4g2?.id}
              isSelected={winnerR4G2?.id === winnerR3G3?.id && !!winnerR3G3}
            />
            <SvgTeamSlot
              x={colX[3]}
              y={965}
              team={winnerR3G4}
              gameId={r4g2?.id}
              isSelected={winnerR4G2?.id === winnerR3G4?.id && !!winnerR3G4}
            />
            {renderConnector(colX[3], 705, 965, colX[4])}

            {/* ================= COLUMN 5: CHAMPIONSHIP ================= */}
            <SvgTeamSlot
              x={colX[4]}
              y={315}
              team={winnerR4G1}
              gameId={r5g1?.id}
              isSelected={champion?.id === winnerR4G1?.id && !!winnerR4G1}
            />
            <SvgTeamSlot
              x={colX[4]}
              y={835}
              team={winnerR4G2}
              gameId={r5g1?.id}
              isSelected={champion?.id === winnerR4G2?.id && !!winnerR4G2}
            />
            {renderConnector(colX[4], 315, 835, 1070)}

            {/* Center "CHAMPIONSHIP" text */}
            <text
              x={colX[4] + 80}
              y={560}
              textAnchor="middle"
              fill="#0038b8"
              fontSize="16"
              fontWeight="900"
              letterSpacing="1"
            >
              CHAMPIONSHIP
            </text>

            {/* ================= ACC CHAMPION FINISH LINE ================= */}
            <line x1={1070} y1={575} x2={1220} y2={575} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
            
            <foreignObject x={1070} y={545} width={150} height={28}>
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

            <text
              x={1145}
              y={600}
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

      {/* 3. Tiebreaker & Submission Controls (Placed under the bracket tree) */}
      <div className="bg-[#07132c] rounded-xl p-4 mb-3 border border-blue-900/60 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex-1 w-full">
          <label className="block text-xs font-extrabold text-orange-300 uppercase tracking-wider mb-1 font-['Barlow_Condensed']">
            Championship Game Total Points Tiebreaker:
          </label>
          <input
            type="number"
            value={tiebreaker}
            onChange={(e) => handleTiebreakerChange(e.target.value === '' ? '' : parseInt(e.target.value))}
            disabled={isLocked || bracketSubmitted}
            className="w-full sm:w-64 px-3 py-1.5 border-2 border-blue-900 rounded-lg focus:ring-2 focus:ring-orange-500 disabled:opacity-50 font-bold text-sm bg-[#0a1b3f] text-white"
            placeholder="e.g. 145"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button
            onClick={handleSubmitBracket}
            disabled={isLocked || bracketSubmitted || submitting}
            className={`px-5 py-2 rounded-lg font-bold text-sm uppercase tracking-wider transition-all whitespace-nowrap shadow font-['Barlow_Condensed'] ${
              bracketSubmitted
                ? 'bg-green-700 text-white cursor-default opacity-80'
                : 'bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed'
            }`}
          >
            {bracketSubmitted ? 'Submitted' : submitting ? 'Submitting...' : 'Submit Bracket'}
          </button>
          <button
            onClick={handleUnsubmitBracket}
            disabled={isLocked || !bracketSubmitted || submitting}
            className={`px-4 py-2 rounded-lg font-bold text-sm uppercase tracking-wider transition-all whitespace-nowrap shadow font-['Barlow_Condensed'] ${
              !bracketSubmitted || isLocked
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                : 'bg-amber-600 text-white hover:bg-amber-500'
            }`}
          >
            Change Picks
          </button>
        </div>
      </div>

      {/* 4. Tiebreaker Rules Box (Placed directly under the Tiebreaker input) */}
      <div className="bg-[#07132c]/90 border border-blue-900/60 rounded-xl p-3.5 text-xs text-blue-200">
        <h4 className="font-extrabold text-orange-300 uppercase tracking-wider mb-1.5 font-['Barlow_Condensed'] flex items-center gap-1.5 text-xs sm:text-sm">
          <Info className="w-4 h-4 text-orange-400 flex-shrink-0" />
          Tiebreaker Rules
        </h4>
        <ol className="space-y-1.5 list-decimal list-inside font-medium leading-relaxed text-slate-300 pl-1">
          <li>
            If a player's tiebreaker score <strong className="text-white">exactly matches</strong> the actual score, that player wins. If two or more players <strong className="text-white">both guess the exact score</strong>, they split the pot equally.
          </li>
          <li>
            If no player has an exact match, the winner is the player whose tiebreaker score is <strong className="text-white">closest to the actual score</strong> (whether higher or lower).
          </li>
          <li>
            If two or more players tie with the same closest tiebreaker score, the pot will be <strong className="text-white">split equally</strong> among those players.
          </li>
        </ol>
      </div>

    </div>
  );
}
