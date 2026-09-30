import React, { useState, useEffect } from 'react';
import { supabase, Game, Team } from '../lib/supabase';
import { Trophy, Scale, CheckCircle, AlertCircle, Layers } from 'lucide-react';

interface OverlapBracketProps {
  entry1: string;
  entry2: string;
  bannerYear: string;
}

const roundLabels: Record<number, string> = {
  1: 'First Round',
  2: 'Second Round',
  3: 'Quarterfinals',
  4: 'Semifinals',
  5: 'Championship',
};

export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBracketProps) {
  const [games, setGames] = useState<Game[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [picks1, setPicks1] = useState<Map<string, string>>(new Map());
  const [picks2, setPicks2] = useState<Map<string, string>>(new Map());
  const [user1Data, setUser1Data] = useState<{ tiebreaker: number | null; submitted: boolean }>({ tiebreaker: null, submitted: false });
  const [user2Data, setUser2Data] = useState<{ tiebreaker: number | null; submitted: boolean }>({ tiebreaker: null, submitted: false });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [entry1, entry2]);

  const loadData = async () => {
    setLoading(true);
    try {
      const cleanBase = entry1.replace(/\s+(1|2)$/, '').trim();
      const possibleNames = [entry1, entry2, cleanBase, `${cleanBase} 1`, `${cleanBase} 2`];

      const [gamesRes, teamsRes, picksRes, usersRes] = await Promise.all([
        supabase.from('games').select('*').order('round').order('game_number'),
        supabase.from('teams').select('*').order('rank'),
        supabase.from('picks').select('*').in('user_name', possibleNames),
        supabase.from('users').select('display_name, tiebreaker_score, bracket_submitted').in('display_name', possibleNames),
      ]);

      if (gamesRes.error) throw gamesRes.error;
      if (teamsRes.error) throw teamsRes.error;

      setGames(gamesRes.data || []);
      setTeams(teamsRes.data || []);

      const p1Map = new Map<string, string>();
      const p2Map = new Map<string, string>();

      (picksRes.data || []).forEach((pick) => {
        const uName = pick.user_name;
        // Bracket 1 picks (matches "Woody 1", "Woody", or entry1)
        if (uName === entry1 || uName === `${cleanBase} 1` || (uName === cleanBase && entry1 === cleanBase)) {
          p1Map.set(pick.game_id, pick.picked_team_id);
        }
        // Bracket 2 picks (matches "Woody 2" or entry2)
        if (uName === entry2 || uName === `${cleanBase} 2`) {
          p2Map.set(pick.game_id, pick.picked_team_id);
        }
      });

      setPicks1(p1Map);
      setPicks2(p2Map);

      (usersRes.data || []).forEach((u) => {
        const uName = u.display_name;
        if (uName === entry1 || uName === `${cleanBase} 1` || (uName === cleanBase && entry1 === cleanBase)) {
          setUser1Data({ tiebreaker: u.tiebreaker_score ?? null, submitted: !!u.bracket_submitted });
        }
        if (uName === entry2 || uName === `${cleanBase} 2`) {
          setUser2Data({ tiebreaker: u.tiebreaker_score ?? null, submitted: !!u.bracket_submitted });
        }
      });
    } catch (err) {
      console.error('Error loading overlap data:', err);
    } finally {
      setLoading(false);
    }
  };

  const getTeamById = (id: string | undefined): Team | null => {
    if (!id) return null;
    return teams.find((t) => t.id === id) || null;
  };

  const getTeamBySeed = (seed: number): Team | null => {
    return teams.find((t) => t.rank === seed) || null;
  };

  const getGame = (round: number, gameNumber: number): Game | undefined => {
    return games.find((g) => g.round === round && g.game_number === gameNumber);
  };

  if (loading) {
    return (
      <div className="bg-[#0b1b3d] rounded-2xl p-8 text-center text-blue-200 text-sm border border-blue-900/60">
        Loading overlap comparison bracket...
      </div>
    );
  }

  // Bracket games
  const r1g1 = getGame(1, 1);
  const r1g2 = getGame(1, 2);
  const r1g3 = getGame(1, 3);

  const r2g1 = getGame(2, 1);
  const r2g2 = getGame(2, 2);
  const r2g3 = getGame(2, 3);
  const r2g4 = getGame(2, 4);

  const r3g1 = getGame(3, 1);
  const r3g2 = getGame(3, 2);
  const r3g3 = getGame(3, 3);
  const r3g4 = getGame(3, 4);

  const r4g1 = getGame(4, 1);
  const r4g2 = getGame(4, 2);

  const r5g1 = getGame(5, 1);

  // Picked winners for entry 1 and entry 2
  const w1_r1g1 = getTeamById(r1g1 ? picks1.get(r1g1.id) : undefined);
  const w2_r1g1 = getTeamById(r1g1 ? picks2.get(r1g1.id) : undefined);

  const w1_r1g2 = getTeamById(r1g2 ? picks1.get(r1g2.id) : undefined);
  const w2_r1g2 = getTeamById(r1g2 ? picks2.get(r1g2.id) : undefined);

  const w1_r1g3 = getTeamById(r1g3 ? picks1.get(r1g3.id) : undefined);
  const w2_r1g3 = getTeamById(r1g3 ? picks2.get(r1g3.id) : undefined);

  const w1_r2g1 = getTeamById(r2g1 ? picks1.get(r2g1.id) : undefined);
  const w2_r2g1 = getTeamById(r2g1 ? picks2.get(r2g1.id) : undefined);

  const w1_r2g2 = getTeamById(r2g2 ? picks1.get(r2g2.id) : undefined);
  const w2_r2g2 = getTeamById(r2g2 ? picks2.get(r2g2.id) : undefined);

  const w1_r2g3 = getTeamById(r2g3 ? picks1.get(r2g3.id) : undefined);
  const w2_r2g3 = getTeamById(r2g3 ? picks2.get(r2g3.id) : undefined);

  const w1_r2g4 = getTeamById(r2g4 ? picks1.get(r2g4.id) : undefined);
  const w2_r2g4 = getTeamById(r2g4 ? picks2.get(r2g4.id) : undefined);

  const w1_r3g1 = getTeamById(r3g1 ? picks1.get(r3g1.id) : undefined);
  const w2_r3g1 = getTeamById(r3g1 ? picks2.get(r3g1.id) : undefined);

  const w1_r3g2 = getTeamById(r3g2 ? picks1.get(r3g2.id) : undefined);
  const w2_r3g2 = getTeamById(r3g2 ? picks2.get(r3g2.id) : undefined);

  const w1_r3g3 = getTeamById(r3g3 ? picks1.get(r3g3.id) : undefined);
  const w2_r3g3 = getTeamById(r3g3 ? picks2.get(r3g3.id) : undefined);

  const w1_r3g4 = getTeamById(r3g4 ? picks1.get(r3g4.id) : undefined);
  const w2_r3g4 = getTeamById(r3g4 ? picks2.get(r3g4.id) : undefined);

  const w1_r4g1 = getTeamById(r4g1 ? picks1.get(r4g1.id) : undefined);
  const w2_r4g1 = getTeamById(r4g1 ? picks2.get(r4g1.id) : undefined);

  const w1_r4g2 = getTeamById(r4g2 ? picks1.get(r4g2.id) : undefined);
  const w2_r4g2 = getTeamById(r4g2 ? picks2.get(r4g2.id) : undefined);

  const champ1 = getTeamById(r5g1 ? picks1.get(r5g1.id) : undefined);
  const champ2 = getTeamById(r5g1 ? picks2.get(r5g1.id) : undefined);

  // Calculate Agreement & Comparison Matrix Rows
  let totalCompared = 0;
  let matchingCount = 0;

  const comparisonRows = games.map((game, index) => {
    const p1 = getTeamById(picks1.get(game.id));
    const p2 = getTeamById(picks2.get(game.id));
    const isBothPicked = !!p1 && !!p2;
    const isMatch = isBothPicked && p1.id === p2.id;

    if (isBothPicked) {
      totalCompared++;
      if (isMatch) matchingCount++;
    }

    return {
      gameNumber: index + 1,
      round: game.round,
      roundLabel: roundLabels[game.round] || `Round ${game.round}`,
      p1,
      p2,
      isMatch,
    };
  });

  const agreementPct = totalCompared > 0 ? Math.round((matchingCount / totalCompared) * 100) : 0;
  const divergentRows = comparisonRows.filter((r) => !r.isMatch);

  // SVG Coordinates
  const slotW = 160;
  const colX = [30, 240, 450, 660, 870];

  // Overlap Team Slot Renderer (Clean line + color-coded badges)
  const OverlapTeamSlot = ({
    x,
    y,
    team1,
    team2,
    fixedTeam,
    gameId,
  }: {
    x: number;
    y: number;
    team1?: Team | null;
    team2?: Team | null;
    fixedTeam?: Team | null;
    gameId?: string;
  }) => {
    // 1. Fixed seeded team (Always known)
    if (fixedTeam) {
      const p1Selected = picks1.get(gameId || '') === fixedTeam.id;
      const p2Selected = picks2.get(gameId || '') === fixedTeam.id;
      const bothSelected = p1Selected && p2Selected;

      return (
        <g>
          <line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
          <foreignObject x={x} y={y - 28} width={slotW} height={28}>
            <div className={`w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded select-none ${
              bothSelected
                ? 'bg-green-100 text-green-950 font-black'
                : p1Selected
                ? 'bg-blue-100 text-[#002f9e]'
                : p2Selected
                ? 'bg-orange-100 text-orange-950'
                : 'text-[#0038b8]'
            }`}>
              <span className="truncate">
                <span className="font-extrabold mr-1">#{fixedTeam.rank}</span>
                <span>{fixedTeam.name}</span>
              </span>
              <div className="flex items-center gap-1 flex-shrink-0 ml-1">
                {bothSelected && (
                  <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.2 rounded shadow-xs">
                    #1 & #2
                  </span>
                )}
                {!bothSelected && p1Selected && (
                  <span className="text-[10px] font-black bg-blue-600 text-white px-1.5 py-0.2 rounded shadow-xs">
                    #1
                  </span>
                )}
                {!bothSelected && p2Selected && (
                  <span className="text-[10px] font-black bg-orange-600 text-white px-1.5 py-0.2 rounded shadow-xs">
                    #2
                  </span>
                )}
              </div>
            </div>
          </foreignObject>
        </g>
      );
    }

    // 2. Advancing slot (Displays Bracket 1 and Bracket 2 team picks)
    const isAgree = team1 && team2 && team1.id === team2.id;
    const t1 = team1 || null;
    const t2 = team2 || null;

    return (
      <g>
        <line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
        <foreignObject x={x} y={y - 28} width={slotW} height={28}>
          {isAgree && t1 ? (
            // Both agree on the advancing team
            <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded bg-green-100 text-green-950 select-none">
              <span className="truncate">
                <span className="font-extrabold mr-1">#{t1.rank}</span>
                <span>{t1.name}</span>
              </span>
              <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.2 rounded shadow-xs flex-shrink-0 ml-1">
                #1 & #2
              </span>
            </div>
          ) : (t1 || t2) ? (
            // Divergent picks: Displays both Bracket 1 and Bracket 2 selections
            <div className="w-full h-full flex items-center justify-between px-1.5 text-[10.5px] font-black uppercase tracking-tight rounded bg-amber-50 text-slate-900 select-none">
              <div className="flex flex-col justify-center leading-tight truncate w-full">
                {t1 && (
                  <div className="flex items-center justify-between text-blue-700 font-extrabold">
                    <span className="truncate">#{t1.rank} {t1.name}</span>
                    <span className="text-[8.5px] bg-blue-600 text-white px-1 py-0.1 rounded font-black ml-1">#1</span>
                  </div>
                )}
                {t2 && (
                  <div className="flex items-center justify-between text-orange-700 font-extrabold">
                    <span className="truncate">#{t2.rank} {t2.name}</span>
                    <span className="text-[8.5px] bg-orange-600 text-white px-1 py-0.1 rounded font-black ml-1">#2</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full h-full flex items-center px-1 text-xs text-gray-400 italic select-none">
              Pending Picks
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
    <div id="bracket-comparison" className="bg-[#0b1b3d] rounded-2xl shadow-2xl p-4 sm:p-7 border-2 border-orange-400 text-slate-100">
      
      {/* 1. Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-6 border-b border-blue-900/80">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-orange-500/20 border border-orange-400/50 flex items-center justify-center text-orange-400 flex-shrink-0">
            <Scale className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight font-['Barlow_Condensed']">
                BRACKET COMPARISON & DUAL OVERLAY
              </h2>
              <span className="text-xs font-black bg-orange-500 text-white px-2.5 py-0.5 rounded-full uppercase">
                Bracket #1 vs. #2
              </span>
            </div>
            <p className="text-xs text-blue-200 mt-0.5">
              Side-by-side breakdown and visual tree showing matching picks and divergent hedges.
            </p>
          </div>
        </div>

        {/* Agreement Rate Badge */}
        <div className="bg-[#07132c] border border-blue-900/80 px-4 py-2 rounded-xl text-center flex-shrink-0">
          <div className="text-[11px] font-bold text-orange-300 uppercase tracking-wider font-['Barlow_Condensed']">
            Agreement Rate
          </div>
          <div className="text-xl font-black text-white">
            {agreementPct}% Match
          </div>
          <div className="text-[10px] text-blue-300">
            {matchingCount} of {totalCompared} picks identical
          </div>
        </div>
      </div>

      {/* 2. Side-by-Side Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        
        {/* Bracket 1 Card */}
        <div className="bg-[#07132c] rounded-xl p-4 border border-blue-900/80 shadow-inner">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-blue-400 font-['Barlow_Condensed'] flex items-center gap-1.5">
              <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.2 rounded font-black">#1</span>
              Bracket #1 ({entry1})
            </span>
            {user1Data.submitted ? (
              <span className="text-[10px] font-bold bg-green-950 text-green-400 px-2 py-0.5 rounded border border-green-800">
                Submitted
              </span>
            ) : (
              <span className="text-[10px] font-bold bg-amber-950 text-amber-400 px-2 py-0.5 rounded border border-amber-800">
                In Progress
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mb-2">
            <Trophy className="w-5 h-5 text-yellow-400 flex-shrink-0" />
            <div className="font-black text-base sm:text-lg text-white truncate">
              {champ1 ? `#${champ1.rank} ${champ1.name}` : <span className="text-gray-400 italic text-sm">Champion: TBD</span>}
            </div>
          </div>

          <div className="text-xs text-blue-200">
            <span className="font-bold text-slate-400">Tiebreaker Score:</span>{' '}
            <span className="font-extrabold text-orange-400">{user1Data.tiebreaker ? `${user1Data.tiebreaker} pts` : 'Not entered'}</span>
          </div>
        </div>

        {/* Bracket 2 Card */}
        <div className="bg-[#07132c] rounded-xl p-4 border border-blue-900/80 shadow-inner">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-orange-400 font-['Barlow_Condensed'] flex items-center gap-1.5">
              <span className="bg-orange-600 text-white text-[10px] px-1.5 py-0.2 rounded font-black">#2</span>
              Bracket #2 ({entry2})
            </span>
            {user2Data.submitted ? (
              <span className="text-[10px] font-bold bg-green-950 text-green-400 px-2 py-0.5 rounded border border-green-800">
                Submitted
              </span>
            ) : (
              <span className="text-[10px] font-bold bg-amber-950 text-amber-400 px-2 py-0.5 rounded border border-amber-800">
                In Progress
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mb-2">
            <Trophy className="w-5 h-5 text-yellow-400 flex-shrink-0" />
            <div className="font-black text-base sm:text-lg text-white truncate">
              {champ2 ? `#${champ2.rank} ${champ2.name}` : <span className="text-gray-400 italic text-sm">Champion: TBD</span>}
            </div>
          </div>

          <div className="text-xs text-blue-200">
            <span className="font-bold text-slate-400">Tiebreaker Score:</span>{' '}
            <span className="font-extrabold text-orange-400">{user2Data.tiebreaker ? `${user2Data.tiebreaker} pts` : 'Not entered'}</span>
          </div>
        </div>

      </div>

      {/* 3. Divergent Games Table (Hedge Comparison) */}
      <div className="bg-[#07132c] rounded-xl p-4 border border-blue-900/80 mb-6">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-extrabold text-white uppercase tracking-wide font-['Barlow_Condensed'] flex items-center gap-2">
            <Layers className="w-4 h-4 text-orange-400" />
            Divergent Picks Comparison ({divergentRows.length} Differences)
          </span>
        </div>

        {divergentRows.length === 0 ? (
          <div className="p-4 text-center text-green-300 bg-green-950/40 rounded-lg border border-green-800/60 flex items-center justify-center gap-2 text-xs font-bold">
            <CheckCircle className="w-4 h-4 text-green-400" />
            Both of your brackets are 100% identical across all games!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-blue-900 text-blue-300 uppercase font-['Barlow_Condensed'] text-xs">
                  <th className="py-2 px-3">Game</th>
                  <th className="py-2 px-3">Round</th>
                  <th className="py-2 px-3 text-blue-300 font-bold">Bracket #1 Pick</th>
                  <th className="py-2 px-3 text-orange-300 font-bold">Bracket #2 Pick</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-950">
                {divergentRows.map((row) => (
                  <tr key={row.gameNumber} className="bg-orange-950/20 hover:bg-orange-950/40 transition-colors">
                    <td className="py-2.5 px-3 font-bold text-white">
                      Game {row.gameNumber}
                    </td>
                    <td className="py-2.5 px-3 text-blue-200">
                      {row.roundLabel}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-white">
                      {row.p1 ? (
                        <span>
                          <span className="text-blue-400 mr-1">#{row.p1.rank}</span>
                          {row.p1.name}
                        </span>
                      ) : (
                        <span className="text-gray-500 italic">TBD</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-white">
                      {row.p2 ? (
                        <span>
                          <span className="text-orange-400 mr-1">#{row.p2.rank}</span>
                          {row.p2.name}
                        </span>
                      ) : (
                        <span className="text-gray-500 italic">TBD</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-400 bg-orange-950/60 px-2 py-0.5 rounded border border-orange-700">
                        ⚡ Diff
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. OVERLAID TOURNAMENT TREE (Visual Bracket #3) */}
      <div className="w-full bg-white rounded-xl p-3 sm:p-5 overflow-x-auto shadow-inner border border-gray-300 text-slate-900">
        
        {/* Tree Legend Banner */}
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-gray-200 text-xs font-bold">
          <span className="font-extrabold uppercase text-gray-700 font-['Barlow_Condensed']">
            Overlay Bracket Tree View
          </span>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-[11px]">
              <span className="bg-green-600 text-white px-1.5 py-0.2 rounded text-[9.5px]">#1 & #2</span> Both Agree
            </span>
            <span className="flex items-center gap-1 text-[11px]">
              <span className="bg-blue-600 text-white px-1.5 py-0.2 rounded text-[9.5px]">#1</span> Bracket #1 Only
            </span>
            <span className="flex items-center gap-1 text-[11px]">
              <span className="bg-orange-600 text-white px-1.5 py-0.2 rounded text-[9.5px]">#2</span> Bracket #2 Only
            </span>
          </div>
        </div>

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

            <line x1={20} y1={55} x2={1220} y2={55} stroke="#e2e8f0" strokeWidth="2" />

            {/* ================= COLUMN 1: FIRST ROUND (All 6 seeds displayed) ================= */}
            <OverlapTeamSlot
              x={colX[0]}
              y={120}
              fixedTeam={getTeamBySeed(10)}
              gameId={r1g1?.id}
            />
            <OverlapTeamSlot
              x={colX[0]}
              y={240}
              fixedTeam={getTeamBySeed(15)}
              gameId={r1g1?.id}
            />
            {renderConnector(colX[0], 120, 240, colX[1])}

            <OverlapTeamSlot
              x={colX[0]}
              y={400}
              fixedTeam={getTeamBySeed(11)}
              gameId={r1g2?.id}
            />
            <OverlapTeamSlot
              x={colX[0]}
              y={520}
              fixedTeam={getTeamBySeed(14)}
              gameId={r1g2?.id}
            />
            {renderConnector(colX[0], 400, 520, colX[1])}

            <OverlapTeamSlot
              x={colX[0]}
              y={910}
              fixedTeam={getTeamBySeed(12)}
              gameId={r1g3?.id}
            />
            <OverlapTeamSlot
              x={colX[0]}
              y={1030}
              fixedTeam={getTeamBySeed(13)}
              gameId={r1g3?.id}
            />
            {renderConnector(colX[0], 910, 1030, colX[1])}

            {/* ================= COLUMN 2: SECOND ROUND ================= */}
            <OverlapTeamSlot
              x={colX[1]}
              y={180}
              team1={w1_r1g1}
              team2={w2_r1g1}
              gameId={r2g1?.id}
            />
            <OverlapTeamSlot
              x={colX[1]}
              y={300}
              fixedTeam={getTeamBySeed(7)}
              gameId={r2g1?.id}
            />
            {renderConnector(colX[1], 180, 300, colX[2])}

            <OverlapTeamSlot
              x={colX[1]}
              y={460}
              team1={w1_r1g2}
              team2={w2_r1g2}
              gameId={r2g2?.id}
            />
            <OverlapTeamSlot
              x={colX[1]}
              y={580}
              fixedTeam={getTeamBySeed(6)}
              gameId={r2g2?.id}
            />
            {renderConnector(colX[1], 460, 580, colX[2])}

            <OverlapTeamSlot
              x={colX[1]}
              y={710}
              fixedTeam={getTeamBySeed(8)}
              gameId={r2g3?.id}
            />
            <OverlapTeamSlot
              x={colX[1]}
              y={830}
              fixedTeam={getTeamBySeed(9)}
              gameId={r2g3?.id}
            />
            {renderConnector(colX[1], 710, 830, colX[2])}

            <OverlapTeamSlot
              x={colX[1]}
              y={970}
              team1={w1_r1g3}
              team2={w2_r1g3}
              gameId={r2g4?.id}
            />
            <OverlapTeamSlot
              x={colX[1]}
              y={1090}
              fixedTeam={getTeamBySeed(5)}
              gameId={r2g4?.id}
            />
            {renderConnector(colX[1], 970, 1090, colX[2])}

            {/* ================= COLUMN 3: QUARTERFINALS ================= */}
            <OverlapTeamSlot
              x={colX[2]}
              y={110}
              fixedTeam={getTeamBySeed(2)}
              gameId={r3g1?.id}
            />
            <OverlapTeamSlot
              x={colX[2]}
              y={240}
              team1={w1_r2g1}
              team2={w2_r2g1}
              gameId={r3g1?.id}
            />
            {renderConnector(colX[2], 110, 240, colX[3])}

            <OverlapTeamSlot
              x={colX[2]}
              y={390}
              fixedTeam={getTeamBySeed(3)}
              gameId={r3g2?.id}
            />
            <OverlapTeamSlot
              x={colX[2]}
              y={520}
              team1={w1_r2g2}
              team2={w2_r2g2}
              gameId={r3g2?.id}
            />
            {renderConnector(colX[2], 390, 520, colX[3])}

            <OverlapTeamSlot
              x={colX[2]}
              y={640}
              fixedTeam={getTeamBySeed(1)}
              gameId={r3g3?.id}
            />
            <OverlapTeamSlot
              x={colX[2]}
              y={770}
              team1={w1_r2g3}
              team2={w2_r2g3}
              gameId={r3g3?.id}
            />
            {renderConnector(colX[2], 640, 770, colX[3])}

            <OverlapTeamSlot
              x={colX[2]}
              y={900}
              fixedTeam={getTeamBySeed(4)}
              gameId={r3g4?.id}
            />
            <OverlapTeamSlot
              x={colX[2]}
              y={1030}
              team1={w1_r2g4}
              team2={w2_r2g4}
              gameId={r3g4?.id}
            />
            {renderConnector(colX[2], 900, 1030, colX[3])}

            {/* ================= COLUMN 4: SEMIFINALS ================= */}
            <OverlapTeamSlot
              x={colX[3]}
              y={175}
              team1={w1_r3g1}
              team2={w2_r3g1}
              gameId={r4g1?.id}
            />
            <OverlapTeamSlot
              x={colX[3]}
              y={455}
              team1={w1_r3g2}
              team2={w2_r3g2}
              gameId={r4g1?.id}
            />
            {renderConnector(colX[3], 175, 455, colX[4])}

            <OverlapTeamSlot
              x={colX[3]}
              y={705}
              team1={w1_r3g3}
              team2={w2_r3g3}
              gameId={r4g2?.id}
            />
            <OverlapTeamSlot
              x={colX[3]}
              y={965}
              team1={w1_r3g4}
              team2={w2_r3g4}
              gameId={r4g2?.id}
            />
            {renderConnector(colX[3], 705, 965, colX[4])}

            {/* ================= COLUMN 5: CHAMPIONSHIP ================= */}
            <OverlapTeamSlot
              x={colX[4]}
              y={315}
              team1={w1_r4g1}
              team2={w2_r4g1}
              gameId={r5g1?.id}
            />
            <OverlapTeamSlot
              x={colX[4]}
              y={835}
              team1={w1_r4g2}
              team2={w2_r4g2}
              gameId={r5g1?.id}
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

            {/* ================= OVERLAP CHAMPION FINISH LINE ================= */}
            <line x1={1070} y1={575} x2={1220} y2={575} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
            
            <foreignObject x={1070} y={535} width={160} height={38}>
              {champ1 && champ2 && champ1.id === champ2.id ? (
                // Both picked the same Champion
                <div className="w-full h-full flex items-center justify-between px-1.5 text-[12px] font-black uppercase text-[#002f9e] bg-green-100 rounded">
                  <span className="truncate">#{champ1.rank} {champ1.name}</span>
                  <span className="text-[9.5px] font-black bg-green-600 text-white px-1.5 py-0.2 rounded ml-1">
                    #1 & #2
                  </span>
                </div>
              ) : (champ1 || champ2) ? (
                // Different Champions Hedged
                <div className="w-full h-full flex flex-col justify-center px-1 text-[10px] font-black uppercase bg-amber-50 rounded">
                  {champ1 && (
                    <div className="flex items-center justify-between text-blue-700 font-extrabold">
                      <span className="truncate">#{champ1.rank} {champ1.name}</span>
                      <span className="text-[8.5px] bg-blue-600 text-white px-1 py-0.1 rounded">#1</span>
                    </div>
                  )}
                  {champ2 && (
                    <div className="flex items-center justify-between text-orange-700 font-extrabold mt-0.5">
                      <span className="truncate">#{champ2.rank} {champ2.name}</span>
                      <span className="text-[8.5px] bg-orange-600 text-white px-1 py-0.1 rounded">#2</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full h-full flex items-center px-1 text-xs text-gray-400 italic">
                  TBD
                </div>
              )}
            </foreignObject>

            <text
              x={1145}
              y={600}
              textAnchor="middle"
              fill="#0038b8"
              fontSize="14"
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
