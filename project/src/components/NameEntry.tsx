import React, { useState } from 'react';
import { Trophy, ArrowRight, Layers, Users, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface NameEntryProps {
  onNameSubmit: (name: string, isNewUser?: boolean) => void;
}

export default function NameEntry({ onNameSubmit }: NameEntryProps) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Multi-bracket state
  const [existingEntries, setExistingEntries] = useState<string[]>([]);
  const [isReturningUser, setIsReturningUser] = useState(false);
  const [isNewUser, setIsNewUser] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // 1. Admin Login Mode
    if (isAdminMode) {
      if (name.trim() === 'Scott' && password === 'acc') {
        // Ensure Admin user exists in database upon login
        const { data: exist } = await supabase.from('users').select('id').eq('display_name', 'Scott').maybeSingle();
        if (!exist) {
          await supabase.from('users').insert({ display_name: 'Scott', is_admin: true, bracket_submitted: false });
          await supabase.from('payments').insert({ user_name: 'Scott', amount: 5.0, paid: false });
        }
        onNameSubmit('Scott', false);
      } else {
        setError('Invalid admin credentials');
      }
      return;
    }

    // 2. Player Entry Mode
    const cleanName = name.trim();
    if (!cleanName) return;

    setLoading(true);

    try {
      const { data: users, error: fetchError } = await supabase
        .from('users')
        .select('display_name')
        .or(`display_name.eq.${cleanName},display_name.eq.${cleanName} 2`);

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
            ACC Tournament Bracket
          </h1>
          <p className="text-gray-600 text-sm">
            {isAdminMode
              ? 'Admin Login'
              : isReturningUser
              ? 'Welcome back! Select your bracket:'
              : isNewUser
              ? 'Choose your bracket entries:'
              : 'Enter your name to get started'}
          </p>
        </div>

        {error && (
          <div className="p-3 mb-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm font-medium text-center">
            {error}
          </div>
        )}

        {/* STEP 1: INITIAL NAME INPUT */}
        {!isNewUser && !isReturningUser && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-semibold text-gray-700 mb-1">
                {isAdminMode ? 'Username' : 'Your Name'}
              </label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 font-medium"
                placeholder={isAdminMode ? 'Username' : 'Enter your name'}
                autoFocus
              />
            </div>

            {isAdminMode && (
              <div>
                <label htmlFor="password" className="block text-sm font-semibold text-gray-700 mb-1">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 font-medium"
                  placeholder="Enter password"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !name.trim()}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg transition-colors shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? 'Checking...' : isAdminMode ? 'Admin Login' : 'Continue'}
              {!isAdminMode && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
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

        {/* Toggle Admin Login */}
        {!isNewUser && !isReturningUser && (
          <button
            onClick={() => {
              setIsAdminMode(!isAdminMode);
              setError('');
              setPassword('');
            }}
            className="w-full mt-4 text-sm text-blue-600 hover:text-blue-700 font-semibold"
          >
            {isAdminMode ? 'Back to Player Entry' : 'Admin Login'}
          </button>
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
