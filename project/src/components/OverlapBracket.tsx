import React, { useState, useEffect } from 'react';
import { supabase, Game, Team } from '../lib/supabase';
import { Trophy, Scale, Check, CheckCircle, Layers } from 'lucide-react';

interface OverlapBracketProps {
  entry1: string;
  entry2: string;
  bannerYear: string;
}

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
      const [gamesRes, teamsRes, picksRes, usersRes] = await Promise.all([
        supabase.from('games').select('*').order('round').order('game_number'),
        supabase.from('teams').select('*').order('seed'),
        supabase.from('picks').select('*').in('user_name', [entry1, entry2]),
        supabase.from('users').select('display_name, tiebreaker_score, bracket_submitted').in('display_name', [entry1, entry2]),
      ]);

      if (gamesRes.error) throw gamesRes.error;
      if (teamsRes.error) throw teamsRes.error;

      setGames(gamesRes.data || []);
      setTeams(teamsRes.data || []);

      const p1Map = new Map<string, string>();
      const p2Map = new Map<string, string>();

      (picksRes.data || []).forEach((pick) => {
        if (pick.user_name === entry1) p1Map.set(pick.game_id, pick.picked_team_id);
        if (pick.user_name === entry2) p2Map.set(pick.game_id, pick.picked_team_id);
      });

      setPicks1(p1Map);
      setPicks2(p2Map);

      (usersRes.data || []).forEach((u) => {
        if (u.display_name === entry1) {
          setUser1Data({ tiebreaker: u.tiebreaker_score ?? null, submitted: !!u.bracket_submitted });
        }
        if (u.display_name === entry2) {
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

  // Calculate Agreement Rate
  let totalPicked = 0;
  let matchingPicks = 0;

  games.forEach((g) => {
    const p1 = picks1.get(g.id);
    const p2 = picks2.get(g.id);
    if (p1 && p2) {
      totalPicked++;
      if (p1 === p2) matchingPicks++;
    }
  });

  const agreementPct = totalPicked > 0 ? Math.round((matchingPicks / totalPicked) * 100) : 0;

  // Layout Dimensions
  const slotW = 160;
  const colX = [30, 240, 450, 660, 870];

  // Overlap Slot Component with Badges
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
    // If it's a fixed team (Round 1 or fixed seed)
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

    // Advancing Team Slots (which might diverge)
    const isAgree = team1 && team2 && team1.id === team2.id;
    const hasAny = team1 || team2;

    return (
      <g>
        <line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
        <foreignObject x={x} y={y - 28} width={slotW} height={28}>
          {isAgree && team1 ? (
            // Both picked the same advancing team
            <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded bg-green-100 text-green-950 select-none">
              <span className="truncate">
                <span className="font-extrabold mr-1">#{team1.rank}</span>
                <span>{team1.name}</span>
              </span>
              <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.2 rounded shadow-xs flex-shrink-0 ml-1">
                #1 & #2
              </span>
            </div>
          ) : hasAny ? (
            // Divergent picks: Show both teams
            <div className="w-full h-full flex items-center justify-between px-1 text-[11px] font-black uppercase tracking-tight rounded bg-amber-50 text-slate-900 select-none">
              <div className="flex flex-col justify-center leading-none truncate pr-1">
                {team1 ? (
                  <span className="text-blue-700 truncate font-extrabold text-[10.5px]">
                    <span className="text-[9px] bg-blue-600 text-white px-1 py-0.2 rounded font-black mr-0.5">#1</span>
                    #{team1.rank} {team1.name}
                  </span>
                ) : (
                  <span className="text-gray-400 text-[10px] italic">#1: TBD</span>
                )}
                {team2 ? (
                  <span className="text-orange-700 truncate font-extrabold text-[10.5px] mt-0.5">
                    <span className="text-[9px] bg-orange-600 text-white px-1 py-0.2 rounded font-black mr-0.5">#2</span>
                    #{team2.rank} {team2.name}
                  </span>
                ) : (
                  <span className="text-gray-400 text-[10px] italic mt-0.5">#2: TBD</span>
                )}
              </div>
            </div>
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
    <div id="bracket-comparison" className="bg-[#0b1b3d] rounded-2xl shadow-2xl p-4 sm:p-6 border-2 border-orange-400 text-slate-100">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-5 border-b border-blue-900/80">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-orange-500/20 border border-orange-400/50 flex items-center justify-center text-orange-400 flex-shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight font-['Barlow_Condensed']">
                OVERLAP COMPARISON BRACKET
              </h2>
              <span className="text-xs font-black bg-orange-500 text-white px-2.5 py-0.5 rounded-full uppercase">
                Dual Overlay
              </span>
            </div>
            <p className="text-xs text-blue-200 mt-0.5">
              Both brackets overlaid on a single tree to visualize matching picks and divergent hedges.
            </p>
          </div>
        </div>

        {/* Agreement Rate Pill */}
        <div className="bg-[#07132c] border border-blue-900/80 px-4 py-2 rounded-xl text-center flex-shrink-0">
          <div className="text-[11px] font-bold text-orange-300 uppercase tracking-wider font-['Barlow_Condensed']">
            Agreement Rate
          </div>
          <div className="text-lg font-black text-white">
            {agreementPct}% Match
          </div>
          <div className="text-[10px] text-blue-300">
            {matchingPicks} of {totalPicked} picks identical
          </div>
        </div>
      </div>

      {/* Legend & Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
        
        {/* Legend */}
        <div className="bg-[#07132c] rounded-xl p-3.5 border border-blue-900/60 flex flex-col justify-center">
          <span className="text-xs font-extrabold uppercase tracking-wider text-orange-300 mb-2 font-['Barlow_Condensed']">
            Tree Color Legend:
          </span>
          <div className="space-y-1.5 text-xs font-bold">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.5 rounded">#1 & #2</span>
              <span className="text-slate-200">Both Brackets Agree</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black bg-blue-600 text-white px-1.5 py-0.5 rounded">#1</span>
              <span className="text-slate-200">{entry1} Pick Only</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black bg-orange-600 text-white px-1.5 py-0.5 rounded">#2</span>
              <span className="text-slate-200">{entry2} Pick Only</span>
            </div>
          </div>
        </div>

        {/* Entry 1 Card */}
        <div className="bg-[#07132c] rounded-xl p-3.5 border border-blue-900/60 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-400 font-['Barlow_Condensed']">
                Bracket #1: {entry1}
              </span>
              {user1Data.submitted && (
                <span className="text-[10px] font-bold text-green-400 bg-green-950 px-1.5 py-0.2 rounded border border-green-800">
                  Locked
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 font-black text-sm text-white truncate my-1">
              <Trophy className="w-4 h-4 text-yellow-400 flex-shrink-0" />
              <span>{champ1 ? `#${champ1.rank} ${champ1.name}` : 'Champion: TBD'}</span>
            </div>
          </div>
          <div className="text-xs text-blue-200 mt-1">
            <span className="font-bold text-slate-400">Tiebreaker:</span>{' '}
            <span className="font-bold text-orange-300">{user1Data.tiebreaker ? `${user1Data.tiebreaker} pts` : 'None'}</span>
          </div>
        </div>

        {/* Entry 2 Card */}
        <div className="bg-[#07132c] rounded-xl p-3.5 border border-blue-900/60 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-orange-400 font-['Barlow_Condensed']">
                Bracket #2: {entry2}
              </span>
              {user2Data.submitted && (
                <span className="text-[10px] font-bold text-green-400 bg-green-950 px-1.5 py-0.2 rounded border border-green-800">
                  Locked
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 font-black text-sm text-white truncate my-1">
              <Trophy className="w-4 h-4 text-yellow-400 flex-shrink-0" />
              <span>{champ2 ? `#${champ2.rank} ${champ2.name}` : 'Champion: TBD'}</span>
            </div>
          </div>
          <div className="text-xs text-blue-200 mt-1">
            <span className="font-bold text-slate-400">Tiebreaker:</span>{' '}
            <span className="font-bold text-orange-300">{user2Data.tiebreaker ? `${user2Data.tiebreaker} pts` : 'None'}</span>
          </div>
        </div>

      </div>

      {/* OVERLAID TOURNAMENT TREE */}
      <div className="w-full bg-white rounded-xl p-3 sm:p-5 overflow-x-auto shadow-inner border border-gray-300 text-slate-900">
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

            {/* ================= COLUMN 1: FIRST ROUND ================= */}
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
                <div className="w-full h-full flex items-center justify-between px-1 text-[12px] font-black uppercase text-[#002f9e] bg-green-100 rounded">
                  <span className="truncate">#{champ1.rank} {champ1.name}</span>
                  <span className="text-[9.5px] font-black bg-green-600 text-white px-1.5 py-0.2 rounded ml-1">
                    #1 & #2
                  </span>
                </div>
              ) : (champ1 || champ2) ? (
                // Different Champions Hedged
                <div className="w-full h-full flex flex-col justify-center px-1 text-[10px] font-black uppercase bg-amber-50 rounded">
                  {champ1 && (
                    <span className="text-blue-700 truncate">
                      <span className="text-[8.5px] bg-blue-600 text-white px-1 py-0.1 rounded mr-0.5">#1</span>
                      #{champ1.rank} {champ1.name}
                    </span>
                  )}
                  {champ2 && (
                    <span className="text-orange-700 truncate mt-0.5">
                      <span className="text-[9px] bg-orange-600 text-white px-1 py-0.1 rounded mr-0.5">#2</span>
                      #{champ2.rank} {champ2.name}
                    </span>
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
