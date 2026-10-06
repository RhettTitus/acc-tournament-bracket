import React, { useState, useEffect } from 'react';
import { supabase, Game, Team } from '../lib/supabase';
import { Trophy, Scale, CheckCircle, Layers } from 'lucide-react';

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

    // Live Real-Time Listener: Auto-refreshes overlap bracket whenever picks change!
    const channel = supabase
      .channel('overlap_realtime_sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'picks' },
        () => {
          loadData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users' },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [entry1, entry2]);

  const loadData = async () => {
    setLoading(true);
    try {
      const cleanBase = entry1.replace(/\s+(1|2)$/, '').trim();
      const b1Names = Array.from(new Set([entry1.trim(), `${cleanBase} 1`, cleanBase]));
      const b2Names = Array.from(new Set([entry2.trim(), `${cleanBase} 2`])).filter((n) => n === `${cleanBase} 2` || n === entry2.trim());

      const [gamesRes, teamsRes, p1Res, p2Res, u1Res, u2Res] = await Promise.all([
        supabase.from('games').select('*').order('round').order('game_number'),
        supabase.from('teams').select('*'),
        supabase.from('picks').select('*').in('user_name', b1Names),
        supabase.from('picks').select('*').in('user_name', b2Names),
        supabase.from('users').select('display_name, tiebreaker_score, bracket_submitted').in('display_name', b1Names).maybeSingle(),
        supabase.from('users').select('display_name, tiebreaker_score, bracket_submitted').in('display_name', b2Names).maybeSingle(),
      ]);

      if (gamesRes.error) throw gamesRes.error;
      if (teamsRes.error) throw teamsRes.error;

      // Deduplicate to strictly 14 tournament games
      const uniqueGameMap = new Map<string, Game>();
      (gamesRes.data || []).forEach((g) => {
        const key = `${g.round}-${g.game_number}`;
        if (!uniqueGameMap.has(key)) {
          uniqueGameMap.set(key, g);
        }
      });
      setGames(Array.from(uniqueGameMap.values()));

      // Load teams sorted strictly by rank
      const loadedTeams = teamsRes.data || [];
      loadedTeams.sort((a, b) => (Number(a.rank) || 0) - (Number(b.rank) || 0));
      setTeams(loadedTeams);

      // Map picks strictly for Bracket 1 and Bracket 2 independently
      const p1Map = new Map<string, string>();
      const p2Map = new Map<string, string>();

      (p1Res.data || []).forEach((pick) => p1Map.set(pick.game_id, pick.picked_team_id));
      (p2Res.data || []).forEach((pick) => p2Map.set(pick.game_id, pick.picked_team_id));

      setPicks1(p1Map);
      setPicks2(p2Map);

      if (u1Res.data) {
        setUser1Data({ tiebreaker: u1Res.data.tiebreaker_score ?? null, submitted: !!u1Res.data.bracket_submitted });
      }
      if (u2Res.data) {
        setUser2Data({ tiebreaker: u2Res.data.tiebreaker_score ?? null, submitted: !!u2Res.data.bracket_submitted });
      }
    } catch (err) {
      console.error('Error loading overlap comparison data:', err);
    } finally {
      setLoading(false);
    }
  };

  const getTeamById = (id: string | undefined): Team | null => {
    if (!id) return null;
    return teams.find((t) => t.id === id) || null;
  };

  const getTeamByRank = (rankNum: number): Team | null => {
    return teams.find((t) => Number(t.rank) === Number(rankNum)) || null;
  };

  const getGame = (round: number, gameNumber: number): Game | undefined => {
    return games.find((g) => Number(g.round) === Number(round) && Number(g.game_number) === Number(gameNumber));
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

  // Exact Seed Lookups
  const seed10 = getTeamByRank(10);
  const seed15 = getTeamByRank(15);
  const seed11 = getTeamByRank(11);
  const seed14 = getTeamByRank(14);
  const seed12 = getTeamByRank(12);
  const seed13 = getTeamByRank(13);

  const seed7 = getTeamByRank(7);
  const seed6 = getTeamByRank(6);
  const seed8 = getTeamByRank(8);
  const seed9 = getTeamByRank(9);
  const seed5 = getTeamByRank(5);

  const seed2 = getTeamByRank(2);
  const seed3 = getTeamByRank(3);
  const seed1 = getTeamByRank(1);
  const seed4 = getTeamByRank(4);

  // Picked winners for Bracket 1 and Bracket 2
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

  // Calculate Agreement Rate & Divergent Games Matrix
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
    // 1. Fixed seeded team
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
              <span className="truncate mr-1">
                <span className="font-extrabold mr-1">#{fixedTeam.rank}</span>
                <span>{fixedTeam.name}</span>
              </span>
              <div className="flex items-center gap-1 flex-shrink-0">
                {bothSelected && (
                  <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm">
                    #1 & #2
                  </span>
                )}
                {!bothSelected && p1Selected && (
                  <span className="text-[10px] font-black bg-blue-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm">
                    #1
                  </span>
                )}
                {!bothSelected && p2Selected && (
                  <span className="text-[10px] font-black bg-orange-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm">
                    #2
                  </span>
                )}
              </div>
            </div>
          </foreignObject>
        </g>
      );
    }

    // 2. Advancing slots
    const isAgree = team1 && team2 && team1.id === team2.id;
    const t1 = team1 || null;
    const t2 = team2 || null;

    return (
      <g>
        <line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
        
        {isAgree && t1 ? (
          // MATCHING PICKS: Single green block on top of the line
          <foreignObject x={x} y={y - 28} width={slotW} height={28}>
            <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded bg-green-100 text-green-950 select-none">
              <span className="truncate mr-1">
                <span className="font-extrabold mr-1">#{t1.rank}</span>
                <span>{t1.name}</span>
              </span>
              <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm flex-shrink-0">
                #1 & #2
              </span>
            </div>
          </foreignObject>
        ) : (t1 || t2) ? (
          // DIVERGENT PICKS: Bracket 1 on Top of line (Blue #1), Bracket 2 below line (Orange #2)
          <>
            {t1 && (
              <foreignObject x={x} y={y - 28} width={slotW} height={28}>
                <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded bg-blue-100 text-blue-900 select-none">
                  <span className="truncate mr-1">
                    <span className="font-extrabold mr-1">#{t1.rank}</span>
                    <span>{t1.name}</span>
                  </span>
                  <span className="text-[10px] font-black bg-blue-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm flex-shrink-0">
                    #1
                  </span>
                </div>
              </foreignObject>
            )}
            {t2 && (
              <foreignObject x={x} y={y} width={slotW} height={28}>
                <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded bg-orange-100 text-orange-950 select-none mt-[2px]">
                  <span className="truncate mr-1">
                    <span className="font-extrabold mr-1">#{t2.rank}</span>
                    <span>{t2.name}</span>
                  </span>
                  <span className="text-[10px] font-black bg-orange-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm flex-shrink-0">
                    #2
                  </span>
                </div>
              </foreignObject>
            )}
          </>
        ) : (
          <foreignObject x={x} y={y - 28} width={slotW} height={28}>
            <div className="w-full h-full flex items-center px-1 text-xs text-slate-300 italic select-none">
              —
            </div>
          </foreignObject>
        )}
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
    <div id="overlap-bracket" className="bg-[#0b1b3d] rounded-2xl shadow-2xl p-4 sm:p-7 border-2 border-orange-400 text-slate-100 mt-10">
      
      {/* 1. Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-6 border-b border-blue-900/80">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-orange-500/20 border border-orange-400/50 flex items-center justify-center text-orange-400 flex-shrink-0">
            <Scale className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight font-['Barlow_Condensed']">
                OVERLAP BRACKET COMPARISON
              </h2>
              <span className="text-xs font-black bg-orange-500 text-white px-2.5 py-0.5 rounded-full uppercase">
                Bracket #1 vs. #2
              </span>
            </div>
            <p className="text-xs text-blue-200 mt-0.5">
              Side-by-side comparison matrix and unified tree showing matching picks and divergent hedges.
            </p>
          </div>
        </div>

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

      {/* 3. Divergent Games Table */}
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
            Both of your brackets are currently 100% identical across all games!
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
                    <td className="py-2.5 px-3 font-bold text-white">Game {row.gameNumber}</td>
                    <td className="py-2.5 px-3 text-blue-200">{row.roundLabel}</td>
                    <td className="py-2.5 px-3 font-bold text-white">
                      {row.p1 ? <span><span className="text-blue-400 mr-1">#{row.p1.rank}</span>{row.p1.name}</span> : <span className="text-gray-500 italic">—</span>}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-white">
                      {row.p2 ? <span><span className="text-orange-400 mr-1">#{row.p2.rank}</span>{row.p2.name}</span> : <span className="text-gray-500 italic">—</span>}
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

      {/* 4. OVERLAID TOURNAMENT TREE */}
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
            viewBox="0 0 1240 1120"
            preserveAspectRatio="xMidYMid meet"
          >
            {['FIRST ROUND', 'SECOND ROUND', 'QUARTERFINALS', 'SEMIFINALS', 'CHAMPIONSHIP'].map(
              (title, idx) => (
                <g key={idx}>
                  <rect x={colX[idx] + 5} y={10} width={150} height={28} rx={14} fill="#ffffff" stroke="#f97316" strokeWidth="2" />
                  <text x={colX[idx] + 80} y={28} textAnchor="middle" fill="#0038b8" fontSize="11.5" fontWeight="900" letterSpacing="0.5" alignmentBaseline="middle">{title}</text>
                </g>
              )
            )}

            <line x1={20} y1={50} x2={1220} y2={50} stroke="#f1f5f9" strokeWidth="2" />

            {/* ================= COLUMN 1: FIRST ROUND ================= */}
            <OverlapTeamSlot x={colX[0]} y={70} fixedTeam={seed10} gameId={r1g1?.id} />
            <OverlapTeamSlot x={colX[0]} y={190} fixedTeam={seed15} gameId={r1g1?.id} />
            {renderConnector(colX[0], 70, 190, colX[1])}

            <OverlapTeamSlot x={colX[0]} y={350} fixedTeam={seed11} gameId={r1g2?.id} />
            <OverlapTeamSlot x={colX[0]} y={470} fixedTeam={seed14} gameId={r1g2?.id} />
            {renderConnector(colX[0], 350, 470, colX[1])}

            <OverlapTeamSlot x={colX[0]} y={860} fixedTeam={seed12} gameId={r1g3?.id} />
            <OverlapTeamSlot x={colX[0]} y={980} fixedTeam={seed13} gameId={r1g3?.id} />
            {renderConnector(colX[0], 860, 980, colX[1])}

            {/* ================= COLUMN 2: SECOND ROUND ================= */}
            <OverlapTeamSlot x={colX[1]} y={130} team1={w1_r1g1} team2={w2_r1g1} gameId={r2g1?.id} />
            <OverlapTeamSlot x={colX[1]} y={250} fixedTeam={seed7} gameId={r2g1?.id} />
            {renderConnector(colX[1], 130, 250, colX[2])}

            <OverlapTeamSlot x={colX[1]} y={410} team1={w1_r1g2} team2={w2_r1g2} gameId={r2g2?.id} />
            <OverlapTeamSlot x={colX[1]} y={530} fixedTeam={seed6} gameId={r2g2?.id} />
            {renderConnector(colX[1], 410, 530, colX[2])}

            <OverlapTeamSlot x={colX[1]} y={660} fixedTeam={seed8} gameId={r2g3?.id} />
            <OverlapTeamSlot x={colX[1]} y={780} fixedTeam={seed9} gameId={r2g3?.id} />
            {renderConnector(colX[1], 660, 780, colX[2])}

            <OverlapTeamSlot x={colX[1]} y={920} team1={w1_r1g3} team2={w2_r1g3} gameId={r2g4?.id} />
            <OverlapTeamSlot x={colX[1]} y={1040} fixedTeam={seed5} gameId={r2g4?.id} />
            {renderConnector(colX[1], 920, 1040, colX[2])}

            {/* ================= COLUMN 3: QUARTERFINALS ================= */}
            <OverlapTeamSlot x={colX[2]} y={60} fixedTeam={seed2} gameId={r3g1?.id} />
            <OverlapTeamSlot x={colX[2]} y={190} team1={w1_r2g1} team2={w2_r2g1} gameId={r3g1?.id} />
            {renderConnector(colX[2], 60, 190, colX[3])}

            <OverlapTeamSlot x={colX[2]} y={340} fixedTeam={seed3} gameId={r3g2?.id} />
            <OverlapTeamSlot x={colX[2]} y={470} team1={w1_r2g2} team2={w2_r2g2} gameId={r3g2?.id} />
            {renderConnector(colX[2], 340, 470, colX[3])}

            <OverlapTeamSlot x={colX[2]} y={590} fixedTeam={seed1} gameId={r3g3?.id} />
            <OverlapTeamSlot x={colX[2]} y={720} team1={w1_r2g3} team2={w2_r2g3} gameId={r3g3?.id} />
            {renderConnector(colX[2], 590, 720, colX[3])}

            <OverlapTeamSlot x={colX[2]} y={850} fixedTeam={seed4} gameId={r3g4?.id} />
            <OverlapTeamSlot x={colX[2]} y={980} team1={w1_r2g4} team2={w2_r2g4} gameId={r3g4?.id} />
            {renderConnector(colX[2], 850, 980, colX[3])}

            {/* ================= COLUMN 4: SEMIFINALS ================= */}
            <OverlapTeamSlot x={colX[3]} y={125} team1={w1_r3g1} team2={w2_r3g1} gameId={r4g1?.id} />
            <OverlapTeamSlot x={colX[3]} y={405} team1={w1_r3g2} team2={w2_r3g2} gameId={r4g1?.id} />
            {renderConnector(colX[3], 125, 405, colX[4])}

            <OverlapTeamSlot x={colX[3]} y={655} team1={w1_r3g3} team2={w2_r3g3} gameId={r4g2?.id} />
            <OverlapTeamSlot x={colX[3]} y={915} team1={w1_r3g4} team2={w2_r3g4} gameId={r4g2?.id} />
            {renderConnector(colX[3], 655, 915, colX[4])}

            {/* ================= COLUMN 5: CHAMPIONSHIP ================= */}
            <OverlapTeamSlot x={colX[4]} y={265} team1={w1_r4g1} team2={w2_r4g1} gameId={r5g1?.id} />
            <OverlapTeamSlot x={colX[4]} y={785} team1={w1_r4g2} team2={w2_r4g2} gameId={r5g1?.id} />
            {renderConnector(colX[4], 265, 785, 1070)}

            <text x={colX[4] + 80} y={510} textAnchor="middle" fill="#0038b8" fontSize="16" fontWeight="900" letterSpacing="1">CHAMPIONSHIP</text>

            <line x1={1070} y1={525} x2={1220} y2={525} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
            
            <foreignObject x={1070} y={497} width={150} height={28}>
              {champ1 && champ2 && champ1.id === champ2.id ? (
                <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase text-green-950 bg-green-100 rounded">
                  <span className="truncate"><span className="font-extrabold mr-1">#{champ1.rank}</span><span>{champ1.name}</span></span>
                  <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.2 rounded ml-1">#1 & #2</span>
                </div>
              ) : (champ1 || champ2) ? (
                <>
                  {champ1 && (
                    <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase text-blue-900 bg-blue-50 rounded border-b border-blue-200">
                      <span className="truncate"><span className="font-extrabold mr-1">#{champ1.rank}</span><span>{champ1.name}</span></span>
                      <span className="text-[10px] font-black bg-blue-600 text-white px-1.5 py-0.2 rounded ml-1">#1</span>
                    </div>
                  )}
                  {champ2 && (
                    <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase text-orange-900 bg-orange-50 rounded mt-[2px]">
                      <span className="truncate"><span className="font-extrabold mr-1">#{champ2.rank}</span><span>{champ2.name}</span></span>
                      <span className="text-[10px] font-black bg-orange-600 text-white px-1.5 py-0.2 rounded ml-1">#2</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex items-center px-1 text-xs text-gray-400 italic">—</div>
              )}
            </foreignObject>

            <text x={1145} y={550} textAnchor="middle" fill="#0038b8" fontSize="15" fontWeight="900" letterSpacing="0.5">ACC CHAMPION</text>
          </svg>
        </div>
      </div>

    </div>
  );
}
