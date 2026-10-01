import React, { useState, useEffect } from 'react';
import { Trophy, ArrowRight, Layers, Users, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface NameEntryProps {
  onNameSubmit: (name: string, isNewUser?: boolean, isAdminLogin?: boolean) => void;
  isLocked: boolean;
}

type Step = 'initial' | 'password' | 'create' | 'admin';

export default function NameEntry({ onNameSubmit, isLocked }: NameEntryProps) {
  const [step, setStep] = useState<Step>('initial');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [dbPassword, setDbPassword] = useState<string | null>(null);
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [allPlayers, setAllPlayers] = useState<string[]>([]);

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
          setAllPlayers(Array.from(baseNames).sort((a, b) => a.localeCompare(b)));
        }
      } catch (err) {
        console.error('Error fetching players list:', err);
      }
    };
    fetchPlayers();
  }, []);

  const filteredPlayers = allPlayers.filter((p) => p.toLowerCase().includes(name.toLowerCase()));

  // INITIAL SUBMIT: Check if user exists (with safe fallback if password column is missing in DB)
  const handleInitialSubmit = async (e: React.FormEvent | string) => {
    if (typeof e !== 'string') e.preventDefault();
    const cleanName = (typeof e === 'string' ? e : name).trim();
    if (!cleanName) return;

    setName(cleanName);
    setLoading(true);
    setError('');

    try {
      let users: any[] | null = null;

      // 1. Try querying with password column
      try {
        const { data, error: queryErr } = await supabase
          .from('users')
          .select('display_name, password')
          .or(`display_name.eq.${cleanName},display_name.eq.${cleanName} 1,display_name.eq.${cleanName} 2`);

        if (queryErr) throw queryErr;
        users = data;
      } catch {
        // 2. Safe Fallback: If 'password' column doesn't exist yet in Supabase, query without it
        const { data: fallbackData } = await supabase
          .from('users')
          .select('display_name')
          .or(`display_name.eq.${cleanName},display_name.eq.${cleanName} 1,display_name.eq.${cleanName} 2`);
        users = fallbackData;
      }

      if (users && users.length > 0) {
        // User exists
        if (isLocked) {
          onNameSubmit(cleanName, false, false);
          return;
        }

        // Check if password exists on record
        const userWithPw = users.find((u) => u.password != null);
        if (userWithPw && userWithPw.password) {
          setDbPassword(userWithPw.password);
          setStep('password');
        } else {
          // No password required or column not added -> log in directly
          onNameSubmit(cleanName, false, false);
        }
      } else {
        // New User
        setStep('create');
      }
    } catch (err) {
      console.error('Error checking user:', err);
      // Failsafe: let the user through if any network check fails
      onNameSubmit(cleanName, false, false);
    } finally {
      setLoading(false);
    }
  };

  // RETURNING USER: Password Verification
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (dbPassword === null) {
      // Save newly assigned password
      setLoading(true);
      try {
        await supabase
          .from('users')
          .update({ password })
          .or(`display_name.eq.${name},display_name.eq.${name} 1,display_name.eq.${name} 2`);
        onNameSubmit(name, false, false);
      } catch {
        onNameSubmit(name, false, false);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password === dbPassword) {
      onNameSubmit(name, false, false);
    } else {
      setError('Incorrect password. Please try again.');
    }
  };

  // NEW USER: Create 1 or 2 brackets
  const handleCreateBrackets = async (count: 1 | 2) => {
    setLoading(true);
    setError('');

    const cleanName = name.trim();
    const entriesToCreate = count === 1 ? [cleanName] : [cleanName, `${cleanName} 2`];

    try {
      for (const entryName of entriesToCreate) {
        const payload: Record<string, any> = {
          display_name: entryName,
          is_admin: false,
          bracket_submitted: false,
        };
        if (password) {
          payload.password = password;
        }

        const { error: insErr } = await supabase.from('users').insert(payload);
        
        // Fallback if password column is rejected by DB
        if (insErr) {
          await supabase.from('users').insert({
            display_name: entryName,
            is_admin: false,
            bracket_submitted: false,
          });
        }

        await supabase.from('payments').insert({
          user_name: entryName,
          amount: 5.0,
          paid: false,
        });
      }
      onNameSubmit(cleanName, true, false);
    } catch (err) {
      console.error('Error creating user entries:', err);
      onNameSubmit(cleanName, true, false);
    } finally {
      setLoading(false);
    }
  };

  // ADMIN LOGIN: Scott / acc
  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().toLowerCase() === 'scott' && password === 'acc') {
      onNameSubmit('Scott', false, true);
    } else {
      setError('Invalid admin credentials.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 border-2 border-orange-400">
        
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-3 shadow-md">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">ACC Tournament Pool</h1>
          <p className="text-gray-600 text-sm">
            {step === 'admin'
              ? 'Admin Login'
              : step === 'password'
              ? `Welcome back, ${name}!`
              : step === 'create'
              ? `Create Account for ${name}`
              : isLocked
              ? 'Select your name to view your bracket'
              : 'Enter or select your name to begin'}
          </p>
        </div>

        {error && (
          <div className="p-3 mb-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm font-medium text-center">
            {error}
          </div>
        )}

        {/* STEP 1: ENTER/SELECT NAME */}
        {step === 'initial' && (
          <div className="space-y-6">
            <form onSubmit={handleInitialSubmit} className="space-y-4">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 font-bold text-lg text-center"
                placeholder="Type your name here..."
                autoFocus
              />
              <button
                type="submit"
                disabled={loading || !name.trim()}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors shadow-md flex items-center justify-center gap-2"
              >
                {loading ? 'Checking...' : 'Continue'} <ArrowRight className="w-5 h-5" />
              </button>
            </form>

            {allPlayers.length > 0 && (
              <div className="pt-5 border-t border-gray-200">
                <p className="text-xs font-extrabold text-gray-500 uppercase mb-3 tracking-wider text-center">
                  Or select your name:
                </p>
                <div className="max-h-48 overflow-y-auto grid grid-cols-2 gap-2 pr-1">
                  {filteredPlayers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleInitialSubmit(p)}
                      disabled={loading}
                      className="p-2.5 text-sm font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg text-center truncate shadow-sm active:scale-95"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            <button
              onClick={() => {
                setStep('admin');
                setName('');
                setPassword('');
                setError('');
              }}
              className="w-full mt-4 text-xs font-bold text-blue-600 hover:underline block text-center"
            >
              Admin Login
            </button>
          </div>
        )}

        {/* STEP 2A: PASSWORD ENTRY (RETURNING USER) */}
        {step === 'password' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {dbPassword === null ? 'Create New Password (Admin Reset)' : 'Enter Password'}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold"
                  placeholder="Password"
                  autoFocus
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || !password}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md"
            >
              {loading ? 'Authenticating...' : dbPassword === null ? 'Save & Login' : 'Login'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('initial');
                setPassword('');
                setError('');
              }}
              className="w-full text-xs text-gray-500 font-bold mt-2"
            >
              ← Back
            </button>
          </form>
        )}

        {/* STEP 2B: CREATE BRACKETS & PASSWORD (NEW USER) */}
        {step === 'create' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Create a Password (Optional)
              </label>
              <div className="relative mb-4">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold"
                  placeholder="Create a password"
                />
              </div>
            </div>

            <p className="text-xs font-bold text-gray-700 uppercase text-center">
              How many brackets would you like to enter?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleCreateBrackets(1)}
                disabled={loading}
                className="p-4 border-2 border-gray-200 hover:border-blue-600 hover:bg-blue-50 rounded-xl text-center flex flex-col items-center"
              >
                <span className="font-bold text-gray-900 text-sm">1 Bracket</span>
                <span className="text-xs font-semibold text-gray-500">$5.00</span>
              </button>
              <button
                onClick={() => handleCreateBrackets(2)}
                disabled={loading}
                className="p-4 border-2 border-orange-400 bg-orange-50/50 hover:bg-orange-50 rounded-xl text-center flex flex-col items-center shadow-sm"
              >
                <span className="font-bold text-gray-900 text-sm">2 Brackets</span>
                <span className="text-xs font-extrabold text-orange-600">$10.00</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep('initial');
                setPassword('');
                setError('');
              }}
              className="w-full text-xs text-gray-500 font-bold mt-2 text-center block"
            >
              ← Back
            </button>
          </div>
        )}

        {/* STEP 3: ADMIN LOGIN */}
        {step === 'admin' && (
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Admin Username</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl font-bold"
                placeholder="Scott"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl font-bold"
                placeholder="Password"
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
                setStep('initial');
                setPassword('');
                setError('');
              }}
              className="w-full text-xs text-blue-600 font-bold mt-2 hover:underline block text-center"
            >
              ← Back to Player Login
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
