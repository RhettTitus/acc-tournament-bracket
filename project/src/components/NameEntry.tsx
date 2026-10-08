import React, { useState, useEffect } from 'react';
import { Trophy, ArrowRight, Layers, Users, Lock, Eye, EyeOff, ShieldCheck, UserCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface NameEntryProps {
  onNameSubmit: (name: string, isNewUser?: boolean, isAdminLogin?: boolean) => void;
  isLocked: boolean;
}

type Step = 'initial' | 'login' | 'create' | 'admin' | 'set-pw';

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
        const { data, error: fetchErr } = await supabase.from('users').select('display_name');
        if (fetchErr) throw fetchErr;

        if (data && Array.isArray(data)) {
          const baseNames = new Set<string>();
          data.forEach((u: any) => {
            // HIDE the Ghost AUTH records from the visual player list
            if (u?.display_name && !u.display_name.endsWith('_AUTH')) {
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

  const resetForm = () => {
    setStep('initial');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError('');
  };

  // STEP 1: Check if the user is new, returning with password, or needs to create a password
  const handleInitialSubmit = async (e: React.FormEvent | string) => {
    if (typeof e !== 'string') e.preventDefault();
    const cleanName = (typeof e === 'string' ? e : name).trim();
    if (!cleanName) return;

    setName(cleanName);
    setPassword('');
    setConfirmPassword('');
    setError('');

    if (cleanName.toLowerCase() === 'scott') {
      setStep('admin');
      return;
    }

    setLoading(true);

    try {
      // Look for the main brackets AND the Ghost AUTH record
      const possibleNames = [cleanName, `${cleanName} 1`, `${cleanName} 2`, `${cleanName}_AUTH`];
      
      const { data: users, error: queryErr } = await supabase
        .from('users')
        .select('*')
        .in('display_name', possibleNames);

      if (queryErr) throw queryErr;

      if (users && users.length > 0) {
        
        // Find the Ghost Auth record (for legacy players)
        const authRecord = (users as any[]).find(u => u.display_name === `${cleanName}_AUTH`);
        // Find main records (for new players who registered normally)
        const mainRecords = (users as any[]).filter(u => u.display_name !== `${cleanName}_AUTH`);
        
        // Look for the password anywhere we can find it
        const storedPw = 
          authRecord?.password || authRecord?.email || 
          mainRecords[0]?.password || mainRecords[0]?.email;

        if (storedPw && storedPw.trim().length > 0) {
          // Password found! Prompt them for it.
          setDbPassword(storedPw);
          setStep('login');
        } else if (mainRecords.length > 0) {
          // Player exists, but no password found anywhere -> Prompt to create one
          setStep('set-pw');
        } else {
          // Completely new player -> Registration
          setStep('create');
        }
      } else {
        // Completely new player -> Registration
        setStep('create');
      }
    } catch (err) {
      console.error('Lookup error:', err);
      setError('Could not verify account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // STEP 2A: RETURNING USER PASSWORD LOGIN
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password === dbPassword) {
      onNameSubmit(name.trim(), false, false);
    } else {
      setError('Incorrect password. Please try again.');
    }
  };

  // STEP 2B: NEW USER REGISTRATION
  const handleCreateAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPass = password.trim();
    if (cleanPass.length < 3) return setError('Please enter a password with at least 3 characters.');
    if (cleanPass !== confirmPassword.trim()) return setError('Passwords do not match. Please re-enter.');

    setLoading(true);
    const cleanName = name.trim();
    const entriesToCreate = bracketCount === 1 ? [cleanName] : [cleanName, `${cleanName} 2`];

    try {
      for (const entryName of entriesToCreate) {
        let payload: Record<string, any> = {
          display_name: entryName,
          is_admin: false,
          bracket_submitted: false,
          password: cleanPass
        };

        let { error: insErr } = await supabase.from('users').insert(payload);
        
        // Fallback if password column is completely missing in Bolt DB
        if (insErr) {
          payload = { display_name: entryName, is_admin: false, bracket_submitted: false, email: cleanPass };
          let { error: insErr2 } = await supabase.from('users').insert(payload);
          
          if (insErr2) {
            payload = { display_name: entryName, is_admin: false, bracket_submitted: false };
            await supabase.from('users').insert(payload);
          }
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

  // STEP 2C: SET PASSWORD FOR EXISTING LEGACY USER
  const handleSetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPass = password.trim();
    if (cleanPass.length < 3) return setError('Please enter a password with at least 3 characters.');
    if (cleanPass !== confirmPassword.trim()) return setError('Passwords do not match. Please re-enter.');

    setLoading(true);
    try {
      const cleanName = name.trim();
      
      // THE MAGIC: We INSERT an invisible AUTH record for them!
      let ghostPayload: Record<string, any> = {
        display_name: `${cleanName}_AUTH`,
        is_admin: false,
        bracket_submitted: false,
        password: cleanPass
      };

      // This will succeed because your database allows creating NEW rows
      let { error: insErr } = await supabase.from('users').insert(ghostPayload);
      
      // Fallback if password column is completely missing in Bolt DB
      if (insErr) {
         ghostPayload = { display_name: `${cleanName}_AUTH`, is_admin: false, bracket_submitted: false, email: cleanPass };
         await supabase.from('users').insert(ghostPayload);
      }

      // Log them in immediately after creating their ghost password
      onNameSubmit(cleanName, false, false);
    } catch (err) {
      console.error('Error saving password:', err);
      onNameSubmit(name.trim(), false, false);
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
              ? `Welcome back, ${name}!`
              : step === 'create'
              ? `New Player Registration: ${name}`
              : step === 'set-pw'
              ? `Create Password for ${name}`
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
                {loading ? 'Checking...' : 'Continue'} <ArrowRight className="w-5 h-5" />
              </button>
            </form>

            {/* List of existing registered players */}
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
                      onClick={() => handleInitialSubmit(p)}
                      disabled={loading}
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
                setStep('admin');
                setName('Scott');
                setPassword('');
                setError('');
              }}
              className="w-full mt-2 text-xs font-bold text-blue-600 hover:underline block text-center"
            >
              Admin Login
            </button>
          </div>
        )}

        {/* STEP 2A: RETURNING USER PASSWORD LOGIN */}
        {step === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Enter Your Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900"
                  placeholder="Enter your password"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !password}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
            >
              {loading ? 'Verifying...' : 'Unlock My Bracket'} <ShieldCheck className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={resetForm}
              className="w-full text-xs text-gray-500 font-bold text-center block hover:text-gray-700"
            >
              ← Back to player list
            </button>
          </form>
        )}

        {/* STEP 2B: NEW USER REGISTRATION */}
        {step === 'create' && (
          <form onSubmit={handleCreateAccountSubmit} className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
              <span className="text-[11px] font-bold text-blue-600 uppercase">New Player Name</span>
              <div className="text-base font-black text-blue-950">{name}</div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Create a Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 text-sm"
                  placeholder="Min. 3 characters"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 text-sm"
                  placeholder="Re-enter password"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5 text-center">
                How many brackets will you enter?
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setBracketCount(1)}
                  className={`p-3 border-2 rounded-xl text-center transition-all flex flex-col items-center ${
                    bracketCount === 1
                      ? 'border-blue-600 bg-blue-50 text-blue-900 shadow-sm'
                      : 'border-gray-200 hover:border-gray-300 text-gray-600 bg-white'
                  }`}
                >
                  <Users className="w-5 h-5 mb-0.5" />
                  <span className="font-bold text-xs sm:text-sm">1 Bracket</span>
                  <span className="text-[11px] font-semibold text-gray-500">$5.00</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBracketCount(2)}
                  className={`p-3 border-2 rounded-xl text-center transition-all flex flex-col items-center ${
                    bracketCount === 2
                      ? 'border-orange-500 bg-orange-50 text-orange-950 shadow-sm'
                      : 'border-gray-200 hover:border-gray-300 text-gray-600 bg-white'
                  }`}
                >
                  <Layers className="w-5 h-5 mb-0.5 text-orange-500" />
                  <span className="font-bold text-xs sm:text-sm">2 Brackets</span>
                  <span className="text-[11px] font-extrabold text-orange-600">$10.00</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !password || !confirmPassword}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
            >
              {loading ? 'Creating Account...' : 'Create Account & Start Picks'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={resetForm}
              className="w-full text-xs text-gray-500 font-bold text-center block hover:text-gray-700 pt-1"
            >
              ← Back to change name
            </button>
          </form>
        )}

        {/* STEP 2C: SET PASSWORD FOR EXISTING USER */}
        {step === 'set-pw' && (
          <form onSubmit={handleSetPasswordSubmit} className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center text-xs text-blue-900 font-medium">
              Please create a password for your account to secure your bracket picks.
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Create Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 text-sm"
                  placeholder="Min. 3 characters"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 text-sm"
                  placeholder="Re-enter password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !password || !confirmPassword}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Password & Enter'}
            </button>

            <button
              type="button"
              onClick={resetForm}
              className="w-full text-xs text-gray-500 font-bold text-center block hover:text-gray-700 pt-1"
            >
              ← Back to player list
            </button>
          </form>
        )}

        {/* STEP 3: ADMIN LOGIN */}
        {step === 'admin' && (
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-xl font-bold text-gray-900"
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
              onClick={resetForm}
              className="w-full text-xs text-blue-600 font-bold mt-2 hover:underline block text-center"
            >
              ← Back to Player Login
            </button>
          </form>
        )}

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
