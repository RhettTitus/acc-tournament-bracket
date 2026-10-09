import React, { useState, useEffect } from 'react';
import { supabase, Game, Team } from '../lib/supabase';
import { Trophy, Scale, CheckCircle, Layers, RefreshCw, Printer } from 'lucide-react';

interface OverlapBracketProps {
  entry1: string;
  entry2: string;
  bannerYear: string;
}

const roundLabels: Record<number, string> = {
  1: 'First Round', 2: 'Second Round', 3: 'Quarterfinals', 4: 'Semifinals', 5: 'Championship',
};

export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBracketProps) {
  const [games, setGames] = useState<Game[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [picks1, setPicks1] = useState<Map<string, string>>(new Map());
  const [picks2, setPicks2] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    loadData();
  }, [entry1, entry2]);

  const loadData = async () => {
    setLoading(true);
    await fetchData();
    setLoading(false);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchData();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const fetchData = async () => {
    try {
      const [gamesRes, teamsRes, p1Res, p2Res] = await Promise.all([
        supabase.from('games').select('*').order('round').order('game_number'),
        supabase.from('teams').select('*'),
        supabase.from('picks').select('*').eq('user_name', entry1.trim()),
        supabase.from('picks').select('*').eq('user_name', entry2.trim()),
      ]);

      if (gamesRes.error) throw gamesRes.error;
      if (teamsRes.error) throw teamsRes.error;

      const uniqueGameMap = new Map<string, Game>();
      (gamesRes.data || []).forEach((g) => {
        const key = `${g.round}-${g.game_number}`;
        if (!uniqueGameMap.has(key)) uniqueGameMap.set(key, g);
      });
      setGames(Array.from(uniqueGameMap.values()));

      const loadedTeams = teamsRes.data || [];
      loadedTeams.sort((a, b) => (Number(a.rank) || 0) - (Number(b.rank) || 0));
      setTeams(loadedTeams);

      const p1Map = new Map<string, string>();
      const p2Map = new Map<string, string>();

      (p1Res.data || []).forEach((pick) => p1Map.set(pick.game_id, pick.picked_team_id));
      (p2Res.data || []).forEach((pick) => p2Map.set(pick.game_id, pick.picked_team_id));

      if (p2Map.size === 0 && p1Map.size > 0) {
        p1Map.forEach((val, key) => p2Map.set(key, val));
      }

      setPicks1(p1Map);
      setPicks2(p2Map);
    } catch (err) {
      console.error('Error loading overlap data:', err);
    }
  };

  const getTeamById = (id: string | undefined): Team | null => teams.find((t) => t.id === id) || null;
  const getTeamByRank = (rankNum: number): Team | null => teams.find((t) => Number(t.rank) === Number(rankNum)) || null;
  const getGame = (round: number, gameNumber: number): Game | undefined => games.find((g) => g.round === round && g.game_number === gameNumber);

  if (loading && games.length === 0) {
    return <div className="bg-[#0b1b3d] rounded-2xl p-8 text-center text-blue-200 text-sm border border-blue-900/60">Loading overlap comparison bracket...</div>;
  }

  const r1g1 = getGame(1, 1); const r1g2 = getGame(1, 2); const r1g3 = getGame(1, 3);
  const r2g1 = getGame(2, 1); const r2g2 = getGame(2, 2); const r2g3 = getGame(2, 3); const r2g4 = getGame(2, 4);
  const r3g1 = getGame(3, 1); const r3g2 = getGame(3, 2); const r3g3 = getGame(3, 3); const r3g4 = getGame(3, 4);
  const r4g1 = getGame(4, 1); const r4g2 = getGame(4, 2);
  const r5g1 = getGame(5, 1);

  const seed10 = getTeamByRank(10); const seed15 = getTeamByRank(15);
  const seed11 = getTeamByRank(11); const seed14 = getTeamByRank(14);
  const seed12 = getTeamByRank(12); const seed13 = getTeamByRank(13);
  const seed7 = getTeamByRank(7); const seed6 = getTeamByRank(6);
  const seed8 = getTeamByRank(8); const seed9 = getTeamByRank(9);
  const seed5 = getTeamByRank(5);
  const seed2 = getTeamByRank(2); const seed3 = getTeamByRank(3);
  const seed1 = getTeamByRank(1); const seed4 = getTeamByRank(4);

  const w1_r1g1 = getTeamById(r1g1 ? picks1.get(r1g1.id) : undefined); const w2_r1g1 = getTeamById(r1g1 ? picks2.get(r1g1.id) : undefined);
  const w1_r1g2 = getTeamById(r1g2 ? picks1.get(r1g2.id) : undefined); const w2_r1g2 = getTeamById(r1g2 ? picks2.get(r1g2.id) : undefined);
  const w1_r1g3 = getTeamById(r1g3 ? picks1.get(r1g3.id) : undefined); const w2_r1g3 = getTeamById(r1g3 ? picks2.get(r1g3.id) : undefined);
  const w1_r2g1 = getTeamById(r2g1 ? picks1.get(r2g1.id) : undefined); const w2_r2g1 = getTeamById(r2g1 ? picks2.get(r2g1.id) : undefined);
  const w1_r2g2 = getTeamById(r2g2 ? picks1.get(r2g2.id) : undefined); const w2_r2g2 = getTeamById(r2g2 ? picks2.get(r2g2.id) : undefined);
  const w1_r2g3 = getTeamById(r2g3 ? picks1.get(r2g3.id) : undefined); const w2_r2g3 = getTeamById(r2g3 ? picks2.get(r2g3.id) : undefined);
  const w1_r2g4 = getTeamById(r2g4 ? picks1.get(r2g4.id) : undefined); const w2_r2g4 = getTeamById(r2g4 ? picks2.get(r2g4.id) : undefined);
  const w1_r3g1 = getTeamById(r3g1 ? picks1.get(r3g1.id) : undefined); const w2_r3g1 = getTeamById(r3g1 ? picks2.get(r3g1.id) : undefined);
  const w1_r3g2 = getTeamById(r3g2 ? picks1.get(r3g2.id) : undefined); const w2_r3g2 = getTeamById(r3g2 ? picks2.get(r3g2.id) : undefined);
  const w1_r3g3 = getTeamById(r3g3 ? picks1.get(r3g3.id) : undefined); const w2_r3g3 = getTeamById(r3g3 ? picks2.get(r3g3.id) : undefined);
  const w1_r3g4 = getTeamById(r3g4 ? picks1.get(r3g4.id) : undefined); const w2_r3g4 = getTeamById(r3g4 ? picks2.get(r3g4.id) : undefined);
  const w1_r4g1 = getTeamById(r4g1 ? picks1.get(r4g1.id) : undefined); const w2_r4g1 = getTeamById(r4g1 ? picks2.get(r4g1.id) : undefined);
  const w1_r4g2 = getTeamById(r4g2 ? picks1.get(r4g2.id) : undefined); const w2_r4g2 = getTeamById(r4g2 ? picks2.get(r4g2.id) : undefined);

  const champ1 = getTeamById(r5g1 ? picks1.get(r5g1.id) : undefined); const champ2 = getTeamById(r5g1 ? picks2.get(r5g1.id) : undefined);

  let totalCompared = 0;
  let matchingCount = 0;

  games.forEach((game) => {
    const p1 = getTeamById(picks1.get(game.id));
    const p2 = getTeamById(picks2.get(game.id));
    const isBothPicked = !!p1 && !!p2;
    const isMatch = isBothPicked && p1.id === p2.id;
    if (isBothPicked) { totalCompared++; if (isMatch) matchingCount++; }
  });

  const agreementPct = totalCompared > 0 ? Math.round((matchingCount / totalCompared) * 100) : 0;

  const slotW = 160;
  const colX = [30, 240, 450, 660, 870];

  const OverlapTeamSlot = ({ x, y, team1, team2, fixedTeam }: { x: number; y: number; team1?: Team | null; team2?: Team | null; fixedTeam?: Team | null; }) => {
    if (fixedTeam) {
      return (
        <g>
          <line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
          <foreignObject x={x} y={y - 28} width={slotW} height={28}>
            <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-bold uppercase tracking-tight select-none text-[#0038b8]">
              <span className="truncate"><span className="font-extrabold mr-1">#{fixedTeam.rank || fixedTeam.seed}</span><span>{fixedTeam.name}</span></span>
            </div>
          </foreignObject>
        </g>
      );
    }

    const isAgree = team1 && team2 && team1.id === team2.id;
    const t1 = team1 || null;
    const t2 = team2 || null;

    return (
      <g>
        <line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
        {isAgree && t1 ? (
          <foreignObject x={x} y={y - 28} width={slotW} height={28}>
            <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-bold uppercase tracking-tight rounded bg-green-100 text-green-950 select-none border border-green-300">
              <span className="truncate"><span className="font-extrabold mr-1">#{t1.rank || t1.seed}</span><span>{t1.name}</span></span>
              <span className="text-[10px] font-black bg-green-700 text-white px-1.5 py-0.5 rounded-sm flex-shrink-0 ml-1">#1 & #2</span>
            </div>
          </foreignObject>
        ) : (t1 || t2) ? (
          <>
            {t1 && (
              <foreignObject x={x} y={y - 28} width={slotW} height={28}>
                <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-bold uppercase tracking-tight rounded bg-blue-50 text-blue-900 select-none border border-blue-200">
                  <span className="truncate"><span className="font-extrabold mr-1">#{t1.rank || t1.seed}</span><span>{t1.name}</span></span>
                  <span className="text-[10px] font-black bg-blue-600 text-white px-1.5 py-0.5 rounded-sm flex-shrink-0 ml-1">#1</span>
                </div>
              </foreignObject>
            )}
            {t2 && (
              <foreignObject x={x} y={y} width={slotW} height={28}>
                <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-bold uppercase tracking-tight rounded bg-orange-50 text-orange-950 select-none mt-[2px] border border-orange-200">
                  <span className="truncate"><span className="font-extrabold mr-1">#{t2.rank || t2.seed}</span><span>{t2.name}</span></span>
                  <span className="text-[10px] font-black bg-orange-600 text-white px-1.5 py-0.5 rounded-sm flex-shrink-0 ml-1">#2</span>
                </div>
              </foreignObject>
            )}
          </>
        ) : (
          <foreignObject x={x} y={y - 28} width={slotW} height={28}>
            <div className="w-full h-full flex items-center px-1 text-xs text-gray-400 italic select-none">—</div>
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
        d={`M ${startX} ${y1} H ${connectorX - r} Q ${connectorX} ${y1} ${connectorX} ${y1 + r} V ${midY - r} Q ${connectorX} ${midY} ${connectorX + r} ${midY} H ${nextX} M ${startX} ${y2} H ${connectorX - r} Q ${connectorX} ${y2} ${connectorX} ${y2 - r} V ${midY + r} Q ${connectorX} ${midY} ${connectorX + r} ${midY} H ${nextX}`}
        fill="none" stroke="#0038b8" strokeWidth="2.5" strokeLinecap="round"
      />
    );
  };

  return (
    <div id="overlap-bracket" style={{ pageBreakAfter: 'always' }} className="bg-[#0b1b3d] rounded-2xl shadow-2xl p-4 sm:p-7 border-2 border-orange-400 text-slate-100 mt-10 print:bg-white print:text-black print:border-none print:shadow-none print:p-0 print:m-0 print:block print:w-full">
      
      <style type="text/css" media="print">
        {`
          @page { size: landscape; margin: 0.2in; }
          html, body { background: white !important; color: black !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; width: 100%; height: 100%; }
          header, nav, footer, .print\\:hidden { display: none !important; }
          #overlap-bracket { display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; width: 100vw !important; height: 100vh !important; page-break-after: always !important; page-break-inside: avoid !important; }
          #overlap-bracket .w-full.bg-white { border: none !important; box-shadow: none !important; padding: 0 !important; margin: auto !important; display: flex !important; justify-content: center !important; align-items: center !important; width: 100% !important; }
          #overlap-bracket svg { max-width: 100% !important; max-height: 95vh !important; width: auto !important; height: auto !important; margin: auto !important; }
        `}
      </style>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-6 border-b border-blue-900/80 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-orange-500/20 border border-orange-400/50 flex items-center justify-center text-orange-400 flex-shrink-0"><Scale className="w-6 h-6" /></div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight font-['Barlow_Condensed']">OVERLAP BRACKET COMPARISON</h2>
              <span className="text-xs font-black bg-orange-500 text-white px-2.5 py-0.5 rounded-full uppercase">Bracket #1 vs. #2</span>
            </div>
            <p className="text-xs text-blue-200 mt-0.5">Side-by-side comparison matrix and unified tree showing matching picks and divergent hedges.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={handleRefresh} disabled={isRefreshing} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-800/80 hover:bg-blue-700 text-blue-100 border border-blue-600 rounded-lg text-xs font-bold transition-all shadow-sm">
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} /> Run Bracket Comparison
          </button>
          <button onClick={() => window.print()} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 rounded-lg text-xs font-bold transition-all shadow-sm">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>

        <div className="bg-[#07132c] border border-blue-900/80 px-4 py-2 rounded-xl text-center flex-shrink-0">
          <div className="text-[11px] font-bold text-orange-300 uppercase tracking-wider font-['Barlow_Condensed']">Agreement Rate</div>
          <div className="text-xl font-black text-white">{agreementPct}% Match</div>
          <div className="text-[10px] text-blue-300">{matchingCount} of {totalCompared} picks identical</div>
        </div>
      </div>

      <div className="w-full bg-white rounded-xl p-3 sm:p-5 overflow-x-auto shadow-inner border border-gray-300 text-slate-900 print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:h-[90vh] print:flex print:items-center print:justify-center print:overflow-hidden">
        <div className="w-full min-w-[800px] print:min-w-0 print:h-full print:w-full print:flex print:justify-center">
          <svg className="w-full h-auto block print:max-h-[90vh] print:max-w-full" viewBox="0 0 1240 1220" preserveAspectRatio="xMidYMid meet">
            <text x="620" y="5" textAnchor="middle" fill="#0038b8" fontSize="32" fontWeight="900" className="hidden print:block">Overlap Comparison - {entry1} & {entry2}</text>
            {['FIRST ROUND', 'SECOND ROUND', 'QUARTERFINALS', 'SEMIFINALS', 'CHAMPIONSHIP'].map((title, idx) => (
              <g key={idx} transform="translate(0, 25)">
                <rect x={colX[idx] + 5} y={15} width={150} height={32} rx={16} fill="#ffffff" stroke="#f97316" strokeWidth="2" />
                <text x={colX[idx] + 80} y={32} textAnchor="middle" fill="#0038b8" fontSize="11" fontWeight="900" letterSpacing="0.3" alignmentBaseline="middle">{title}</text>
              </g>
            ))}
            <line x1={20} y1={90} x2={1220} y2={90} stroke="#f1f5f9" strokeWidth="2" />
            <OverlapTeamSlot x={colX[0]} y={105} fixedTeam={seed10} />
            <OverlapTeamSlot x={colX[0]} y={225} fixedTeam={seed15} />
            {renderConnector(colX[0], 105, 225, colX[1])}
            <OverlapTeamSlot x={colX[0]} y={385} fixedTeam={seed11} />
            <OverlapTeamSlot x={colX[0]} y={505} fixedTeam={seed14} />
            {renderConnector(colX[0], 385, 505, colX[1])}
            <OverlapTeamSlot x={colX[0]} y={895} fixedTeam={seed12} />
            <OverlapTeamSlot x={colX[0]} y={1015} fixedTeam={seed13} />
            {renderConnector(colX[0], 895, 1015, colX[1])}
            <OverlapTeamSlot x={colX[1]} y={165} team1={w1_r1g1} team2={w2_r1g1} />
            <OverlapTeamSlot x={colX[1]} y={285} fixedTeam={seed7} />
            {renderConnector(colX[1], 165, 285, colX[2])}
            <OverlapTeamSlot x={colX[1]} y={445} team1={w1_r1g2} team2={w2_r1g2} />
            <OverlapTeamSlot x={colX[1]} y={565} fixedTeam={seed6} />
            {renderConnector(colX[1], 445, 565, colX[2])}
            <OverlapTeamSlot x={colX[1]} y={695} fixedTeam={seed8} />
            <OverlapTeamSlot x={colX[1]} y={815} fixedTeam={seed9} />
            {renderConnector(colX[1], 695, 815, colX[2])}
            <OverlapTeamSlot x={colX[1]} y={955} team1={w1_r1g3} team2={w2_r1g3} />
            <OverlapTeamSlot x={colX[1]} y={1075} fixedTeam={seed5} />
            {renderConnector(colX[1], 955, 1075, colX[2])}
            <OverlapTeamSlot x={colX[2]} y={95} fixedTeam={seed2} />
            <OverlapTeamSlot x={colX[2]} y={225} team1={w1_r2g1} team2={w2_r2g1} />
            {renderConnector(colX[2], 95, 225, colX[3])}
            <OverlapTeamSlot x={colX[2]} y={375} fixedTeam={seed3} />
            <OverlapTeamSlot x={colX[2]} y={505} team1={w1_r2g2} team2={w2_r2g2} />
            {renderConnector(colX[2], 375, 505, colX[3])}
            <OverlapTeamSlot x={colX[2]} y={625} fixedTeam={seed1} />
            <OverlapTeamSlot x={colX[2]} y={755} team1={w1_r2g3} team2={w2_r2g3} />
            {renderConnector(colX[2], 625, 755, colX[3])}
            <OverlapTeamSlot x={colX[2]} y={885} fixedTeam={seed4} />
            <OverlapTeamSlot x={colX[2]} y={1015} team1={w1_r2g4} team2={w2_r2g4} />
            {renderConnector(colX[2], 885, 1015, colX[3])}
            <OverlapTeamSlot x={colX[3]} y={160} team1={w1_r3g1} team2={w2_r3g1} />
            <OverlapTeamSlot x={colX[3]} y={440} team1={w1_r3g2} team2={w2_r3g2} />
            {renderConnector(colX[3], 160, 440, colX[4])}
            <OverlapTeamSlot x={colX[3]} y={690} team1={w1_r3g3} team2={w2_r3g3} />
            <OverlapTeamSlot x={colX[3]} y={950} team1={w1_r3g4} team2={w2_r3g4} />
            {renderConnector(colX[3], 690, 950, colX[4])}
            <OverlapTeamSlot x={colX[4]} y={300} team1={w1_r4g1} team2={w2_r4g1} />
            <OverlapTeamSlot x={colX[4]} y={820} team1={w1_r4g2} team2={w2_r4g2} />
            {renderConnector(colX[4], 300, 820, 1070)}
            <text x={colX[4] + 80} y={530} textAnchor="middle" fill="#0038b8" fontSize="16" fontWeight="900" letterSpacing="1">CHAMPIONSHIP</text>
            <line x1={1070} y1={545} x2={1220} y2={545} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
            {champ1 && champ2 && champ1.id === champ2.id ? (
              <foreignObject x={1070} y={517} width={150} height={28}>
                <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase text-green-950 bg-green-100 rounded border border-green-300">
                  <span className="truncate mr-1"><span className="font-extrabold mr-1">#{champ1.rank || champ1.seed}</span><span>{champ1.name}</span></span>
                  <span className="text-[10px] font-black bg-green-700 text-white px-1.5 py-0.5 rounded-sm flex-shrink-0 ml-1">#1 & #2</span>
                </div>
              </foreignObject>
            ) : (champ1 || champ2) ? (
              <>
                {champ1 && (
                  <foreignObject x={1070} y={517 - 28} width={150} height={28}>
                    <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase text-blue-900 bg-blue-50 rounded border border-blue-200">
                      <span className="truncate mr-1"><span className="font-extrabold mr-1">#{champ1.rank || champ1.seed}</span><span>{champ1.name}</span></span>
                      <span className="text-[10px] font-black bg-blue-600 text-white px-1.5 py-0.5 rounded-sm flex-shrink-0 ml-1">#1</span>
                    </div>
                  </foreignObject>
                )}
                {champ2 && (
                  <foreignObject x={1070} y={545} width={150} height={28}>
                    <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase text-orange-900 bg-orange-50 rounded mt-[2px] border border-orange-200">
                      <span className="truncate mr-1"><span className="font-extrabold mr-1">#{champ2.rank || champ2.seed}</span><span>{champ2.name}</span></span>
                      <span className="text-[10px] font-black bg-orange-600 text-white px-1.5 py-0.5 rounded-sm flex-shrink-0 ml-1">#2</span>
                    </div>
                  </foreignObject>
                )}
              </>
            ) : (
              <foreignObject x={1070} y={517 - 28} width={150} height={28}>
                <div className="w-full h-full flex items-center px-1 text-xs text-slate-300 italic">—</div>
              </foreignObject>
            )}
            <text x={1145} y={595} textAnchor="middle" fill="#0038b8" fontSize="14" fontWeight="900" letterSpacing="0.5">ACC CHAMPION</text>
          </svg>
        </div>
      </div>
    </div>
  );
}
