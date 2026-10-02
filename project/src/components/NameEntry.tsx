import React, { useState, useEffect } from 'react';
import { Trophy, ArrowRight, UserCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface NameEntryProps {
  onNameSubmit: (name: string, isNewUser?: boolean, isAdminLogin?: boolean) => void;
  isLocked?: boolean;
}

export default function NameEntry({ onNameSubmit }: NameEntryProps) {
  const [name, setName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [error, setError] = useState('');
  const [allPlayers, setAllPlayers] = useState<string[]>([]);

  // Load registered player names for the quick-tap list
  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const { data } = await supabase.from('users').select('display_name');
        if (data && Array.isArray(data)) {
          const baseNames = new Set<string>();
          data.forEach((u) => {
            if (u?.display_name) {
              const base = u.display_name.replace(/\s+(1|2)$/, '').trim();
              baseNames.add(base);
            }
          });
          setAllPlayers(Array.from(baseNames).sort((a, b) => a.localeCompare(b)));
        }
      } catch (err) {
        // Silently ignore if offline
      }
    };
    fetchPlayers();
  }, []);

  const filteredPlayers = allPlayers.filter((p) => p.toLowerCase().includes(name.toLowerCase()));

  // 1. Direct submit (Zero DB blockers)
  const handlePlayerSubmit = (e: React.FormEvent | string) => {
    if (typeof e !== 'string') e.preventDefault();
    const cleanName = (typeof e === 'string' ? e : name).trim();
    if (!cleanName) return;

    if (cleanName.toLowerCase() === 'scott') {
      setIsAdminMode(true);
      setName('Scott');
      return;
    }

    onNameSubmit(cleanName, false, false);
  };

  // 2. Admin Submit
  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().toLowerCase() === 'scott' && adminPassword === 'acc') {
      onNameSubmit('Scott', false, true);
    } else {
      setError('Invalid admin credentials.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 sm:p-8 border-2 border-orange-400">
        
        {/* Header Title */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 bg-blue-600 rounded-full mb-3 shadow-md">
            <Trophy className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-1 tracking-tight">
            ACC Tournament Pool
          </h1>
          <p className="text-gray-600 text-xs sm:text-sm">
            {isAdminMode ? 'Administrator Login' : 'Enter or select your name to begin'}
          </p>
        </div>

        {error && (
          <div className="p-3 mb-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-xs font-semibold text-center">
            {error}
          </div>
        )}

        {!isAdminMode ? (
          <div className="space-y-6">
            <form onSubmit={handlePlayerSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1 text-center">
                  Your Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 font-bold text-base text-center"
                  placeholder="e.g. John Smith"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={!name.trim()}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                Continue to Bracket <ArrowRight className="w-5 h-5" />
              </button>
            </form>

            {/* Alphabetical list of registered players */}
            {allPlayers.length > 0 && (
              <div className="pt-4 border-t border-gray-200">
                <p className="text-xs font-extrabold text-gray-500 uppercase mb-2.5 tracking-wider text-center flex items-center justify-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-blue-600" />
                  Registered Players ({allPlayers.length}):
                </p>
                <div className="max-h-44 overflow-y-auto grid grid-cols-2 gap-2 pr-1">
                  {filteredPlayers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePlayerSubmit(p)}
                      className="p-2.5 text-xs sm:text-sm font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 hover:text-blue-950 border border-blue-200 rounded-lg transition-colors text-center truncate shadow-xs active:scale-95"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => {
                setIsAdminMode(true);
                setName('Scott');
                setAdminPassword('');
                setError('');
              }}
              className="w-full mt-2 text-xs font-bold text-blue-600 hover:underline block text-center"
            >
              Admin Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Admin Username</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-xl font-bold text-gray-900"
                placeholder="Scott"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Admin Password</label>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-xl font-bold text-gray-900"
                placeholder="Enter admin password"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl shadow-md"
            >
              Admin Login
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAdminMode(false);
                setName('');
                setAdminPassword('');
                setError('');
              }}
              className="w-full text-xs text-blue-600 font-bold mt-2 hover:underline block text-center"
            >
              ← Back to Player Login
            </button>
          </form>
        )}

        {/* Entry fee info footer */}
        <div className="mt-6 p-3.5 bg-blue-50 rounded-xl border border-blue-100 text-center">
          <p className="text-xs text-blue-900 font-bold mb-0.5">Entry Fee: $5.00 per bracket</p>
          <p className="text-[11px] text-blue-700">
            Maximum 2 brackets per player. Submit your picks before the deadline!
          </p>
        </div>

      </div>
    </div>
  );
}
