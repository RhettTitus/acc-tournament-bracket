import React, { useState } from 'react';
import { Trophy, Users, Layers, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface NameEntryProps {
  onNameSubmit: (name: string, allEntries?: string[]) => void;
}

export default function NameEntry({ onNameSubmit }: NameEntryProps) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // States for 1 vs 2 bracket selection
  const [isNewUserStep, setIsNewUserStep] = useState(false);
  const [isReturningUserStep, setIsReturningUserStep] = useState(false);
  const [existingEntries, setExistingEntries] = useState<string[]>([]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    if (!cleanName) return;

    // 1. Admin Login Mode (Preserved from your original)
    if (isAdminMode) {
      if (cleanName === 'Scott' && password === 'acc') {
        onNameSubmit('Scott', ['Scott']);
      } else {
        setError('Invalid admin credentials');
      }
      return;
    }

    // 2. Player Mode: Check if player already exists in Supabase
    setLoading(true);
    try {
      const { data: users, error: fetchError } = await supabase
        .from('users')
        .select('display_name')
        .or(`display_name.eq.${cleanName},display_name.eq.${cleanName} 1,display_name.eq.${cleanName} 2`);

      if (fetchError) throw fetchError;

      const foundNames = (users || []).map((u) => u.display_name);

      if (foundNames.length > 0) {
        // Returning player: let them choose which entry to view/edit
        setExistingEntries(foundNames);
        setIsReturningUserStep(true);
      } else {
        // New player: ask if they want 1 or 2 brackets
        setIsNewUserStep(true);
      }
    } catch (err) {
      console.error('Error checking user:', err);
      // Fallback: continue directly if network error
      onNameSubmit(cleanName, [cleanName]);
    } finally {
      setLoading(false);
    }
  };

  // New Player creates 1 or 2 brackets
  const handleCreateBrackets = async (count: 1 | 2) => {
    const cleanName = name.trim();
    setLoading(true);
    setError('');

    const entries = count === 1 ? [cleanName] : [`${cleanName} 1`, `${cleanName} 2`];

    try {
      for (const entryName of entries) {
        await supabase.from('users').insert({
          display_name: entryName,
          is_admin: cleanName.toLowerCase() === 'scott',
          bracket_submitted: false,
        });
        await supabase.from('payments').insert({
          user_name: entryName,
          amount: 5.0,
          paid: false,
        });
      }

      onNameSubmit(entries[0], entries);
    } catch (err) {
      console.error('Error creating user:', err);
      onNameSubmit(cleanName, [cleanName]);
    } finally {
      setLoading(false);
    }
  };

  // Returning Player with 1 bracket adds a 2nd bracket
  const handleAddSecondBracket = async () => {
    const cleanName = name.trim();
    setLoading(true);
    setError('');

    try {
      const existing = existingEntries[0];
      let entry1 = existing;
      const entry2 = `${cleanName} 2`;

      // If existing is just "Woody", rename it to "Woody 1"
      if (existing === cleanName) {
        entry1 = `${cleanName} 1`;
        await supabase.from('users').update({ display_name: entry1 }).eq('display_name', cleanName);
        await supabase.from('picks').update({ user_name: entry1 }).eq('user_name', cleanName);
        await supabase.from('payments').update({ user_name: entry1 }).eq('user_name', cleanName);
      }

      // Create entry 2
      await supabase.from('users').insert({
        display_name: entry2,
        is_admin: cleanName.toLowerCase() === 'scott',
        bracket_submitted: false,
      });
      await supabase.from('payments').insert({
        user_name: entry2,
        amount: 5.0,
        paid: false,
      });

      const updated = [entry1, entry2];
      onNameSubmit(entry2, updated);
    } catch (err) {
      console.error('Error adding 2nd bracket:', err);
      setError('Error creating second bracket.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setIsNewUserStep(false);
    setIsReturningUserStep(false);
    setExistingEntries([]);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4 shadow-md">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">ACC Tournament Bracket</h1>
          <p className="text-gray-600">
            {isAdminMode ? 'Admin Login' : 'Enter your name to get started'}
          </p>
        </div>

        {/* STEP 1: ORIGINAL NAME & ADMIN LOGIN FORM */}
        {!isNewUserStep && !isReturningUserStep && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                {isAdminMode ? 'Username' : 'Your Name'}
              </label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-medium text-gray-900"
                placeholder={isAdminMode ? 'Username' : 'e.g. Woody'}
                autoFocus
              />
            </div>

            {isAdminMode && (
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900"
                  placeholder="Enter password"
                />
              </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition-colors shadow disabled:opacity-50"
            >
              {loading ? 'Checking...' : isAdminMode ? 'Admin Login' : 'Continue to Bracket'}
            </button>
          </form>
        )}

        {/* STEP 2A: NEW USER - CHOOSE 1 OR 2 BRACKETS */}
        {isNewUserStep && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
              <span className="text-xs font-semibold text-blue-700">New Player:</span>
              <div className="text-lg font-bold text-blue-900">{name}</div>
            </div>

            <p className="text-xs font-bold text-gray-700 uppercase text-center">
              How many brackets would you like to enter?
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleCreateBrackets(1)}
                disabled={loading}
                className="p-4 border-2 border-gray-200 hover:border-blue-600 hover:bg-blue-50 rounded-xl text-center transition-all flex flex-col items-center justify-center gap-1 group"
              >
                <Users className="w-6 h-6 text-gray-400 group-hover:text-blue-600" />
                <span className="font-bold text-gray-900 text-sm">1 Bracket</span>
                <span className="text-xs text-gray-500 font-semibold">$5.00</span>
              </button>

              <button
                type="button"
                onClick={() => handleCreateBrackets(2)}
                disabled={loading}
                className="p-4 border-2 border-orange-400 bg-orange-50/50 hover:bg-orange-50 rounded-xl text-center transition-all flex flex-col items-center justify-center gap-1 group shadow-sm"
              >
                <Layers className="w-6 h-6 text-orange-600" />
                <span className="font-bold text-gray-900 text-sm">2 Brackets</span>
                <span className="text-xs text-orange-600 font-extrabold">$10.00</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full text-xs text-gray-500 hover:text-gray-800 font-medium py-1 text-center block"
            >
              ← Back to change name
            </button>
          </div>
        )}

        {/* STEP 2B: RETURNING USER - CHOOSE WHICH BRACKET TO OPEN/EDIT */}
        {isReturningUserStep && (
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
              <span className="text-xs font-bold text-green-700 uppercase">Welcome Back!</span>
              <div className="text-lg font-bold text-gray-900">{name}</div>
            </div>

            <p className="text-xs font-bold text-gray-700 uppercase text-center">
              Select an entry to view or edit:
            </p>

            <div className="space-y-2">
              {existingEntries.map((entryName, idx) => (
                <button
                  key={entryName}
                  type="button"
                  onClick={() => onNameSubmit(entryName, existingEntries)}
                  className="w-full p-3 bg-blue-50 hover:bg-blue-100 border-2 border-blue-300 rounded-xl font-bold text-blue-900 flex items-center justify-between transition-all"
                >
                  <span>{entryName}</span>
                  <span className="text-xs font-semibold text-blue-600 bg-white px-2 py-0.5 rounded border border-blue-200">
                    Bracket #{idx + 1} →
                  </span>
                </button>
              ))}

              {/* Allow adding 2nd bracket if user only has 1 */}
              {existingEntries.length === 1 && (
                <button
                  type="button"
                  onClick={handleAddSecondBracket}
                  disabled={loading}
                  className="w-full p-3 bg-white hover:bg-orange-50 border-2 border-dashed border-orange-400 rounded-xl font-bold text-orange-700 flex items-center justify-center gap-1.5 transition-all text-xs uppercase"
                >
                  <UserPlus className="w-4 h-4" />
                  + Create 2nd Bracket ({name.trim()} 2)
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full text-xs text-gray-500 hover:text-gray-800 font-medium py-1 text-center block"
            >
              ← Not you? Enter a different name
            </button>
          </div>
        )}

        {/* ADMIN MODE TOGGLE (Preserved from your original) */}
        {!isNewUserStep && !isReturningUserStep && (
          <button
            onClick={() => {
              setIsAdminMode(!isAdminMode);
              setError('');
              setPassword('');
            }}
            className="w-full mt-4 text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            {isAdminMode ? 'Back to Player Entry' : 'Admin Login'}
          </button>
        )}

        {/* ENTRY FEE BANNER (Preserved from your original) */}
        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <p className="text-xs text-blue-800 font-medium mb-1">Entry Fee: $5.00 per bracket</p>
          <p className="text-xs text-blue-700">
            Maximum 2 brackets per player. Submit your picks before the deadline!
          </p>
        </div>
      </div>
    </div>
  );
}
