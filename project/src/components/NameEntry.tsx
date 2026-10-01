import React, { useState, useEffect } from 'react';
import { Trophy, ArrowRight, Layers, Users, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface NameEntryProps {
  onNameSubmit: (name: string, isNewUser?: boolean) => void;
}

export default function NameEntry({ onNameSubmit }: NameEntryProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // List of all existing players to display on the home screen
  const [allPlayers, setAllPlayers] = useState<string[]>([]);

  // Multi-bracket state
  const [existingEntries, setExistingEntries] = useState<string[]>([]);
  const [isReturningUser, setIsReturningUser] = useState(false);
  const [isNewUser, setIsNewUser] = useState(false);

  // Fetch all existing unique player base names when the page loads
  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const { data } = await supabase.from('users').select('display_name');
        if (data) {
          const baseNames = new Set<string>();
          data.forEach((u) => {
            const base = u.display_name.replace(/\s+(1|2)$/, '').trim();
            baseNames.add(base);
          });
          // Sort alphabetically
          const sorted = Array.from(baseNames).sort((a, b) => a.localeCompare(b));
          setAllPlayers(sorted);
        }
      } catch (err) {
        console.error('Error fetching players list:', err);
      }
    };
    fetchPlayers();
  }, []);

  // Filter the player list based on what is typed in the box
  const filteredPlayers = allPlayers.filter((p) => p.toLowerCase().includes(name.toLowerCase()));

  // Core function to check if a name is new or returning
  const checkUserStatus = async (playerName: string) => {
    const cleanName = playerName.trim();
    if (!cleanName) return;

    setLoading(true);
    setError('');
    setName(cleanName); // Update input field if clicked from list

    try {
      // Check database for existing entries matching "Name" or "Name 2"
      const { data: users, error: fetchError } = await supabase
        .from('users')
        .select('display_name')
        .or(`display_name.eq.${cleanName},display_name.eq.${cleanName} 1,display_name.eq.${cleanName} 2`);

      if (fetchError) throw fetchError;

      const foundNames = (users || []).map((u) => u.display_name);

      if (foundNames.length > 0) {
        setExistingEntries(foundNames);
        setIsReturningUser(true);
        setIsNewUser(false);
      } else {
        setIsNewUser(true);
        setIsReturningUser(false);
      }
    } catch (err) {
      console.error('Error checking user:', err);
      onNameSubmit(cleanName, false);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    checkUserStatus(name);
  };

  // Create 1 or 2 brackets for a NEW player
  const handleCreateNewBrackets = async (count: 1 | 2) => {
    const cleanName = name.trim();
    setLoading(true);
    setError('');

    const entriesToCreate = count === 1 ? [cleanName] : [cleanName, `${cleanName} 2`];

    try {
      const isAdminUser = cleanName.toLowerCase() === 'scott';
      for (const entryName of entriesToCreate) {
        await supabase.from('users').insert({
          display_name: entryName,
          is_admin: isAdminUser,
          bracket_submitted: false,
        });
        await supabase.from('payments').insert({
          user_name: entryName,
          amount: 5.0,
          paid: false,
        });
      }

      onNameSubmit(entriesToCreate[0], true);
    } catch (err) {
      console.error('Error creating user entries:', err);
      onNameSubmit(entriesToCreate[0], true);
    } finally {
      setLoading(false);
    }
  };

  // Add 2nd bracket for a RETURNING player
  const handleAddSecondBracket = async () => {
    const cleanName = name.trim();
    setLoading(true);
    setError('');

    try {
      const entry2 = `${cleanName} 2`;
      const isAdminUser = cleanName.toLowerCase() === 'scott';

      const { data: exist2 } = await supabase.from('users').select('id').eq('display_name', entry2).maybeSingle();
      if (!exist2) {
        await supabase.from('users').insert({
          display_name: entry2,
          is_admin: isAdminUser,
          bracket_submitted: false,
        });
        await supabase.from('payments').insert({
          user_name: entry2,
          amount: 5.0,
          paid: false,
        });
      }

      onNameSubmit(entry2, false);
    } catch (err) {
      console.error('Error adding 2nd bracket:', err);
      setError('Error creating second bracket.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetFlow = () => {
    setIsNewUser(false);
    setIsReturningUser(false);
    setExistingEntries([]);
    setError('');
    setName('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 border-2 border-orange-400">
        
        {/* Header Icon & Title */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-3 shadow-md">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">
            ACC Tournament Pool
          </h1>
          <p className="text-gray-600 text-sm">
            {isReturningUser
              ? 'Welcome back! Select your bracket:'
              : isNewUser
              ? 'Choose your bracket entries:'
              : 'Enter or select your name to get started'}
          </p>
        </div>

        {error && (
          <div className="p-3 mb-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm font-medium text-center">
            {error}
          </div>
        )}

        {/* STEP 1: INITIAL NAME INPUT & PLAYER LIST */}
        {!isNewUser && !isReturningUser && (
          <div className="space-y-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 font-bold text-lg text-center"
                  placeholder="Type your name here..."
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={loading || !name.trim()}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? 'Checking...' : 'Continue'}
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>

            {/* Scrollable list of existing players */}
            {allPlayers.length > 0 && (
              <div className="pt-5 border-t border-gray-200">
                <p className="text-xs font-extrabold text-gray-500 uppercase mb-3 tracking-wider text-center">
                  Or select your name:
                </p>
                <div className="max-h-48 overflow-y-auto grid grid-cols-2 gap-2 pr-1 custom-scrollbar">
                  {filteredPlayers.length > 0 ? (
                    filteredPlayers.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => checkUserStatus(p)}
                        disabled={loading}
                        className="p-2.5 text-sm font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 hover:text-blue-900 border border-blue-200 rounded-lg transition-colors text-center truncate shadow-sm active:scale-95"
                      >
                        {p}
                      </button>
                    ))
                  ) : (
                    <div className="col-span-2 text-sm text-gray-400 italic text-center py-4">
                      No players found matching "{name}"
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2A: NEW USER - CHOOSE 1 OR 2 BRACKETS */}
        {isNewUser && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
              <span className="text-xs font-semibold text-blue-700">New Player:</span>
              <div className="text-lg font-black text-blue-950">{name.trim()}</div>
            </div>

            <p className="text-xs font-bold text-gray-700 uppercase text-center">
              How many brackets would you like to enter?
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleCreateNewBrackets(1)}
                disabled={loading}
                className="p-4 border-2 border-gray-200 hover:border-blue-600 hover:bg-blue-50 rounded-xl text-center transition-all flex flex-col items-center justify-center gap-1 group"
              >
                <Users className="w-6 h-6 text-gray-400 group-hover:text-blue-600" />
                <span className="font-bold text-gray-900 text-sm">1 Bracket</span>
                <span className="text-xs font-semibold text-gray-500">$5.00</span>
              </button>

              <button
                type="button"
                onClick={() => handleCreateNewBrackets(2)}
                disabled={loading}
                className="p-4 border-2 border-orange-400 bg-orange-50/50 hover:bg-orange-50 rounded-xl text-center transition-all flex flex-col items-center justify-center gap-1 group shadow-sm"
              >
                <Layers className="w-6 h-6 text-orange-600" />
                <span className="font-bold text-gray-900 text-sm">2 Brackets</span>
                <span className="text-xs font-extrabold text-orange-600">$10.00</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetFlow}
              className="w-full text-xs text-gray-500 hover:text-gray-800 font-semibold py-1.5 text-center block"
            >
              ← Back to change name
            </button>
          </div>
        )}

        {/* STEP 2B: RETURNING USER - SELECT BRACKET TO VIEW/EDIT */}
        {isReturningUser && (
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
              <span className="text-xs font-bold text-green-700 uppercase">Welcome Back!</span>
              <div className="text-lg font-black text-gray-900">{name.trim()}</div>
            </div>

            <div className="space-y-2">
              {existingEntries.map((entryName, idx) => (
                <button
                  key={entryName}
                  type="button"
                  onClick={() => onNameSubmit(entryName, false)}
                  className="w-full p-3 bg-blue-50 hover:bg-blue-100 border-2 border-blue-300 rounded-xl font-bold text-blue-900 flex items-center justify-between transition-all"
                >
                  <span>{entryName}</span>
                  <span className="text-xs font-bold text-blue-600 bg-white px-2 py-0.5 rounded border border-blue-200">
                    Open Bracket #{idx + 1} →
                  </span>
                </button>
              ))}

              {/* Allow adding 2nd bracket if they currently only have 1 */}
              {existingEntries.length === 1 && (
                <button
                  type="button"
                  onClick={handleAddSecondBracket}
                  disabled={loading}
                  className="w-full p-3 bg-white hover:bg-orange-50 border-2 border-dashed border-orange-400 rounded-xl font-bold text-orange-700 flex items-center justify-center gap-1.5 transition-all text-xs uppercase mt-2"
                >
                  <UserPlus className="w-4 h-4" />
                  + Create 2nd Bracket ({name.trim()} 2)
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleResetFlow}
              className="w-full text-xs text-gray-500 hover:text-gray-800 font-semibold py-1.5 text-center block"
            >
              ← Enter a different name
            </button>
          </div>
        )}

        {/* Entry fee info footer */}
        <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-100">
          <p className="text-xs text-blue-800 font-bold mb-0.5">Entry Fee: $5.00 per bracket</p>
          <p className="text-xs text-blue-700">
            Maximum 2 brackets per player. Submit your picks before the deadline!
          </p>
        </div>

      </div>
    </div>
  );
}
