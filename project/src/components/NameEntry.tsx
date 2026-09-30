import React, { useState } from 'react';
import { Trophy, ArrowRight, Layers, Users, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface NameEntryProps {
  onNameSubmit: (name: string) => void;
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

    // 1. Admin Login Mode (Preserved from your original code)
    if (isAdminMode) {
      if (name.trim() === 'Scott' && password === 'acc') {
        onNameSubmit('Scott');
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
      // Check database for existing entries matching "Name", "Name 1", or "Name 2"
      const { data: users, error: fetchError } = await supabase
        .from('users')
        .select('display_name')
        .or(`display_name.eq.${cleanName},display_name.eq.${cleanName} 1,display_name.eq.${cleanName} 2`);

      if (fetchError) throw fetchError;

      const foundNames = (users || []).map((u) => u.display_name);

      if (foundNames.length > 0) {
        // Returning player with existing bracket(s)
        setExistingEntries(foundNames);
        setIsReturningUser(true);
        setIsNewUser(false);
      } else {
        // Brand new player -> Ask 1 or 2 brackets
        setIsNewUser(true);
        setIsReturningUser(false);
      }
    } catch (err) {
      console.error('Error checking user:', err);
      // Fallback: proceed directly with entered name if query fails
      onNameSubmit(cleanName);
    } finally {
      setLoading(false);
    }
  };

  // Create 1 or 2 brackets for a new player
  const handleCreateNewBrackets = async (count: 1 | 2) => {
    const cleanName = name.trim();
    setLoading(true);
    setError('');

    const entriesToCreate = count === 1 ? [cleanName] : [`${cleanName} 1`, `${cleanName} 2`];

    try {
      for (const entryName of entriesToCreate) {
        await supabase.from('users').insert({
          display_name: entryName,
          is_admin: entryName === 'Scott',
          bracket_submitted: false,
        });
        await supabase.from('payments').insert({
          user_name: entryName,
          amount: 5.0,
          paid: false,
        });
      }

      onNameSubmit(entriesToCreate[0]);
    } catch (err) {
      console.error('Error creating user entries:', err);
      onNameSubmit(entriesToCreate[0]);
    } finally {
      setLoading(false);
    }
  };

  // Add 2nd bracket for a returning player who only created 1
  const handleAddSecondBracket = async () => {
    const cleanName = name.trim();
    setLoading(true);
    setError('');

    try {
      const existing = existingEntries[0];
      let entry1 = existing;
      const entry2 = `${cleanName} 2`;

      // If existing was "Woody", rename it to "Woody 1"
      if (existing === cleanName) {
        entry1 = `${cleanName} 1`;
        await supabase.from('users').update({ display_name: entry1 }).eq('display_name', cleanName);
        await supabase.from('picks').update({ user_name: entry1 }).eq('user_name', cleanName);
        await supabase.from('payments').update({ user_name: entry1 }).eq('user_name', cleanName);
      }

      // Create entry 2
      await supabase.from('users').insert({
        display_name: entry2,
        is_admin: false,
        bracket_submitted: false,
      });
      await supabase.from('payments').insert({
        user_name: entry2,
        amount: 5.0,
        paid: false,
      });

      onNameSubmit(entry2);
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

        {/* STEP 1: INITIAL LOGIN / NAME FORM (Matches your original structure) */}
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
                placeholder={isAdminMode ? 'Username' : 'Enter your name (e.g. Woody)'}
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
            <div className="bg-blue-50 b
