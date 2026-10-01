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
    if (fixedTeam) {
      const p1Selected = picks1.get(gameId || '') === fixedTeam.id;
      const p2Selected = picks2.get(gameId || '') === fixedTeam.id;
      const bothSelected = p1Selected && p2Selected;

      return (
        <g>
          <line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
          <foreignObject x={x} y={y - 28} width={slotW} height={28}>
            <div className={`w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded select-none ${
              bothSelected ? 'bg-green-100 text-green-950' : p1Selected ? 'bg-blue-100 text-[#002f9e]' : p2Selected ? 'bg-orange-100 text-orange-950' : 'text-[#0038b8]'
            }`}>
              <span className="truncate mr-1">
                <span className="font-extrabold mr-1">#{fixedTeam.rank || fixedTeam.seed}</span>
                <span>{fixedTeam.name}</span>
              </span>
              <div className="flex items-center gap-1 flex-shrink-0">
                {bothSelected && <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm">#1 & #2</span>}
                {!bothSelected && p1Selected && <span className="text-[10px] font-black bg-blue-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm">#1</span>}
                {!bothSelected && p2Selected && <span className="text-[10px] font-black bg-orange-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm">#2</span>}
              </div>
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
        <foreignObject x={x} y={y - 28} width={slotW} height={28}>
          {isAgree && t1 ? (
            <div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded bg-green-100 text-green-950 select-none">
              <span className="truncate mr-1">
                <span className="font-extrabold mr-1">#{t1.rank || t1.seed}</span>
                <span>{t1.name}</span>
              </span>
              <span className="text-[10px] font-black bg-green-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm flex-shrink-0">
                #1 & #2
              </span>
            </div>
          ) : (t1 || t2) ? (
            <div className="w-full h-full flex flex-col justify-center px-1 text-[11px] font-black uppercase tracking-tight bg-amber-50 text-slate-900 rounded select-none py-0.5">
              {t1 && (
                <div className="flex items-center justify-between text-blue-700 w-full mb-[1px]">
                  <span className="truncate">#{t1.rank || t1.seed} {t1.name}</span>
                  <span className="text-[9px] bg-blue-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm flex-shrink-0 ml-1">#1</span>
                </div>
              )}
              {t2 && (
                <div className="flex items-center justify-between text-orange-700 w-full mt-[1px] border-t border-amber-200/50 pt-[1px]">
                  <span className="truncate">#{t2.rank || t2.seed} {t2.name}</span>
                  <span className="text-[9px] bg-orange-600 text-white px-1.5 py-0.5 rounded-sm leading-none shadow-sm flex-shrink-0 ml-1">#2</span>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full h-full flex items-center px-1 text-xs text-slate-300 italic select-none">
              —
            </div>
          )}
        </foreignObject>
      </g>
    );
  };
