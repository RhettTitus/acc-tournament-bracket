import React, { useState, useEffect } from 'react';
import { supabase, Game, Team } from '../lib/supabase';
import { Trophy, Scale, CheckCircle, AlertCircle, Layers } from 'lucide-react';
import { Trophy, Scale, CheckCircle, Layers } from 'lucide-react';

interface OverlapBracketProps {
entry1: string;
@@ -32,14 +32,13 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
const loadData = async () => {
setLoading(true);
try {
      const cleanBase = entry1.replace(/\s+(1|2)$/, '').trim();
      const possibleNames = [entry1, entry2, cleanBase, `${cleanBase} 1`, `${cleanBase} 2`];

      const [gamesRes, teamsRes, picksRes, usersRes] = await Promise.all([
      const [gamesRes, teamsRes, p1Res, p2Res, u1Res, u2Res] = await Promise.all([
supabase.from('games').select('*').order('round').order('game_number'),
supabase.from('teams').select('*').order('rank'),
        supabase.from('picks').select('*').in('user_name', possibleNames),
        supabase.from('users').select('display_name, tiebreaker_score, bracket_submitted').in('display_name', possibleNames),
        supabase.from('picks').select('*').eq('user_name', entry1),
        supabase.from('picks').select('*').eq('user_name', entry2),
        supabase.from('users').select('display_name, tiebreaker_score, bracket_submitted').eq('display_name', entry1).maybeSingle(),
        supabase.from('users').select('display_name, tiebreaker_score, bracket_submitted').eq('display_name', entry2).maybeSingle(),
]);

if (gamesRes.error) throw gamesRes.error;
@@ -51,30 +50,23 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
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
      (p1Res.data || []).forEach((pick) => {
        p1Map.set(pick.game_id, pick.picked_team_id);
      });

      (p2Res.data || []).forEach((pick) => {
        p2Map.set(pick.game_id, pick.picked_team_id);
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
      if (u1Res.data) {
        setUser1Data({ tiebreaker: u1Res.data.tiebreaker_score ?? null, submitted: !!u1Res.data.bracket_submitted });
      }
      if (u2Res.data) {
        setUser2Data({ tiebreaker: u2Res.data.tiebreaker_score ?? null, submitted: !!u2Res.data.bracket_submitted });
      }
} catch (err) {
console.error('Error loading overlap data:', err);
} finally {
@@ -123,7 +115,7 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr

const r5g1 = getGame(5, 1);

  // Picked winners for entry 1 and entry 2
  // Picked winners for Bracket 1 and Bracket 2
const w1_r1g1 = getTeamById(r1g1 ? picks1.get(r1g1.id) : undefined);
const w2_r1g1 = getTeamById(r1g1 ? picks2.get(r1g1.id) : undefined);

@@ -198,7 +190,6 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
const slotW = 160;
const colX = [30, 240, 450, 660, 870];

  // Overlap Team Slot Renderer (Clean line + color-coded badges)
const OverlapTeamSlot = ({
x,
y,
@@ -214,7 +205,6 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
fixedTeam?: Team | null;
gameId?: string;
}) => {
    // 1. Fixed seeded team (Always known)
if (fixedTeam) {
const p1Selected = picks1.get(gameId || '') === fixedTeam.id;
const p2Selected = picks2.get(gameId || '') === fixedTeam.id;
@@ -260,7 +250,6 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
);
}

    // 2. Advancing slot (Displays Bracket 1 and Bracket 2 team picks)
const isAgree = team1 && team2 && team1.id === team2.id;
const t1 = team1 || null;
const t2 = team2 || null;
@@ -270,7 +259,6 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
<line x1={x} y1={y} x2={x + slotW} y2={y} stroke="#0038b8" strokeWidth="2.5" strokeLinecap="square" />
<foreignObject x={x} y={y - 28} width={slotW} height={28}>
{isAgree && t1 ? (
            // Both agree on the advancing team
<div className="w-full h-full flex items-center justify-between px-1.5 text-[12.5px] font-black uppercase tracking-tight rounded bg-green-100 text-green-950 select-none">
<span className="truncate">
<span className="font-extrabold mr-1">#{t1.rank}</span>
@@ -281,7 +269,6 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
</span>
</div>
) : (t1 || t2) ? (
            // Divergent picks: Displays both Bracket 1 and Bracket 2 selections
<div className="w-full h-full flex items-center justify-between px-1.5 text-[10.5px] font-black uppercase tracking-tight rounded bg-amber-50 text-slate-900 select-none">
<div className="flex flex-col justify-center leading-tight truncate w-full">
{t1 && (
@@ -443,7 +430,7 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr

</div>

      {/* 3. Divergent Games Table (Hedge Comparison) */}
      {/* 3. Divergent Games Table */}
<div className="bg-[#07132c] rounded-xl p-4 border border-blue-900/80 mb-6">
<div className="flex items-center justify-between mb-3">
<span className="text-sm font-extrabold text-white uppercase tracking-wide font-['Barlow_Condensed'] flex items-center gap-2">
@@ -455,7 +442,7 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
{divergentRows.length === 0 ? (
<div className="p-4 text-center text-green-300 bg-green-950/40 rounded-lg border border-green-800/60 flex items-center justify-center gap-2 text-xs font-bold">
<CheckCircle className="w-4 h-4 text-green-400" />
            Both of your brackets are 100% identical across all games!
            Both of your brackets are currently 100% identical across all games!
</div>
) : (
<div className="overflow-x-auto">
@@ -511,7 +498,7 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr
)}
</div>

      {/* 4. OVERLAID TOURNAMENT TREE (Visual Bracket #3) */}
      {/* 4. OVERLAID TOURNAMENT TREE */}
<div className="w-full bg-white rounded-xl p-3 sm:p-5 overflow-x-auto shadow-inner border border-gray-300 text-slate-900">

{/* Tree Legend Banner */}
@@ -570,7 +557,7 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr

<line x1={20} y1={55} x2={1220} y2={55} stroke="#e2e8f0" strokeWidth="2" />

            {/* ================= COLUMN 1: FIRST ROUND (All 6 seeds displayed) ================= */}
            {/* ================= COLUMN 1: FIRST ROUND ================= */}
<OverlapTeamSlot
x={colX[0]}
y={120}
@@ -802,15 +789,15 @@ export default function OverlapBracket({ entry1, entry2, bannerYear }: OverlapBr

<foreignObject x={1070} y={535} width={160} height={38}>
{champ1 && champ2 && champ1.id === champ2.id ? (
                // Both picked the same Champion
                // Both picked the same Champion -> Green
<div className="w-full h-full flex items-center justify-between px-1.5 text-[12px] font-black uppercase text-[#002f9e] bg-green-100 rounded">
<span className="truncate">#{champ1.rank} {champ1.name}</span>
<span className="text-[9.5px] font-black bg-green-600 text-white px-1.5 py-0.2 rounded ml-1">
#1 & #2
</span>
</div>
) : (champ1 || champ2) ? (
                // Different Champions Hedged
                // Different Champions Hedged -> Blue #1 vs Orange #2
<div className="w-full h-full flex flex-col justify-center px-1 text-[10px] font-black uppercase bg-amber-50 rounded">
{champ1 && (
<div className="flex items-center justify-between text-blue-700 font-extrabold">
