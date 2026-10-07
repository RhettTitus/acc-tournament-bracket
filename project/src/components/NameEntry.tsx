import React, { useState, useEffect } from 'react';
import { Trophy, ArrowRight, Layers, Users, Lock, Eye, EyeOff, ShieldCheck, UserCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface NameEntryProps {
  onNameSubmit: (name: string, isNewUser?: boolean, isAdminLogin?: boolean) => void;
  isLocked: boolean;
}

type Step = 'initial' | 'login' | 'create' | 'admin' | 'reset-pw';

export default function NameEntry({ onNameSubmit, isLocked }: NameEntryProps) {
  const [step, setStep] = useState<Step>('initial');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [bracketCount, setBracketCount] = useState<1 | 2>(1);
  const [dbPassword, setDbPassword] = useState<string | null>(null);
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [allPlayers, setAllPlayers] = useState<string[]>([]);

  // Fetch list of players who have already registered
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
        console.warn('Could not load players list:', err);
      }
    };
    fetchPlayers();
  }, []);

  const filteredPlayers = allPlayers.filter((p) => p.toLowerCase().includes(name.toLowerCase()));

  // STEP 1: Check if the typed/tapped name is a new or returning user
  const handleInitialSubmit = async (e: React.FormEvent | string) => {
    if (typeof e !== 'string') e.preventDefault();
    const cleanName = (typeof e === 'string' ? e : name).trim();
    if (!cleanName) return;

    setName(cleanName);
    setError('');

    // If Admin Scott is entered
    if (cleanName.toLowerCase() === 'scott') {
      setStep('admin');
      return;
    }

    // If brackets are locked, allow viewing immediately without password
    if (isLocked) {
      onNameSubmit(cleanName, false, false);
      return;
    }

    setLoading(true);

    try {
      const possibleNames = [cleanName, `${cleanName} 1`, `${cleanName} 2`];
      
      const { data: users, error: queryErr } = await supabase
        .from('users')
        .select('display_name, password')
        .in('display_name', possibleNames);

      if (queryErr) throw queryErr;

      if (users && users.length > 0) {
        // RETURNING PLAYER
        const userRecord = users.find((u) => u.password !== undefined);
        const storedPw = userRecord?.password;

        if (storedPw === null || storedPw === '') {
          // Only show reset-pw if admin explicitly wiped it
          setStep('reset-pw');
        } else if (storedPw) {
          // Always require password validation before letting them in
          setDbPassword(storedPw);
          setStep('login');
        } else {
          // Fallback if account has no password stored yet
          setDbPassword(null);
          setStep('reset-pw');
        }
      } else {
        // NEW PLAYER -> show password creation & bracket count screen
        setStep('create');
      }
    } catch (err) {
      console.error('Lookup error:', err);
      setStep('create');
    } finally {
      setLoading(false);
    }
  };

  // STEP 2A: RETURNING USER PASSWORD LOGIN (Strict Privacy Enforced)
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password === dbPassword) {
      onNameSubmit(name.trim(), false, false);
    } else {
      setError('Incorrect password. Please try again.');
    }
  };

  // STEP 2B: NEW PLAYER - Create Password & 1 or 2 Brackets
  const handleCreateAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPass = password.trim();
    if (!cleanPass || cleanPass.length < 3) {
      setError('Please enter a password with at least 3 characters.');
      return;
    }

    if (cleanPass !== confirmPassword.trim()) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);
    const cleanName = name.trim();
    const entriesToCreate = bracketCount === 1 ? [cleanName] : [cleanName, `${cleanName} 2`];

    try {
      for (const entryName of entriesToCreate) {
        const payload: Record<string, any> = {
          display_name: entryName,
          is_admin: false,
          bracket_submitted: false,
          password: cleanPass,
        };

        const { error: insErr } = await supabase.from('users').insert(payload);
        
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
      console.error('Account creation error:', err);
      onNameSubmit(cleanName, true, false);
    } finally {
      setLoading(false);
    }
  };

  // STEP 2C: RESET PASSWORD (Triggered ONLY when Admin clicks Reset PW)
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPass = password.trim();
    if (!cleanPass || cleanPass.length < 3) {
      setError('Please enter a password with at least 3 characters.');
      return;
    }

    setLoading(true);
    try {
      const cleanName = name.trim();
      const possibleNames = [cleanName, `${cleanName} 1`, `${cleanName} 2`];
      
      await supabase
        .from('users')
        .update({ password: cleanPass })
        .in('display_name', possibleNames);

      onNameSubmit(cleanName, false, false);
    } catch (err) {
      setError('Error saving new password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // STEP 3: ADMIN LOGIN
  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().toLowerCase() === 'scott' && password === 'acc') {
      onNameSubmit('Scott', false, true);
    } else {
      setError('Invalid admin credentials.');
    }
  };

  const resetForm = () => {
    setStep('initial');
    setPassword('');
    setConfirmPassword('');
    setError('');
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
            {step === 'admin'
              ? 'Administrator Login'
              : step === 'login'
              ? `Enter password for ${name}`
              : step === 'create'
              ? `New Player Registration: ${name}`
              : step === 'reset-pw'
              ? `Set New Password for ${name}`
              : isLocked
              ? 'Select your name to view your bracket'
              : 'Enter or select your name to begin'}
          </p>
        </div>

        {error && (
          <div className="p-3 mb-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-xs font-semibold text-center">
            {error}
          </div>
        )}

        {/* STEP 1: INITIAL NAME INPUT & PLAYER LIST */}
        {step === 'initial' && (
          <div className="space-y-6">
            <form onSubmit={handleInitialSubmit} className="space-y-4">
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
                disabled={loading || !name.trim()}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? 'Checking...' : 'Continue'}
