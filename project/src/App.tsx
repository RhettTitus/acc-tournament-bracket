import accLogo from './ACCTournament.png';
import { useState, useEffect, useCallback } from 'react';
import { supabase, TournamentSettings } from './lib/supabase';
import NameEntry from './components/NameEntry';
import Bracket from './components/Bracket';
import Leaderboard from './components/Leaderboard';
import Payments from './components/Payments';
import AdminSettings from './components/AdminSettings';
import CountdownTimer from './components/CountdownTimer';
import { Trophy, BarChart3, DollarSign, Settings, User } from 'lucide-react';

export default function App() {
  const [userName, setUserName] = useState<string | null>(null);
  const [previousName, setPreviousName] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState('bracket');
  const [settings, setSettings] = useState<TournamentSettings | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    const savedName = localStorage.getItem('acc_bracket_user');
    if (savedName) {
      setUserName(savedName);
      checkAdminStatus(savedName);
    }
  }, []);

  useEffect(() => {
    loadSettings();

    const channel = supabase
      .channel('tournament_settings_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tournament_settings' },
        () => {
          loadSettings();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadSettings = async () => {
    const { data, error } = await supabase
      .from('tournament_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Error loading settings:', error);
      return;
    }

    if (data) {
      setSettings(data);
      setIsLocked(new Date(data.deadline) <= new Date());
    }
  };

  const handleExpire = useCallback(() => {
    if (settings && new Date(settings.deadline) <= new Date()) {
      setIsLocked(true);
    }
  }, [settings]);

  const checkAdminStatus = async (name: string) => {
    const { data } = await supabase
      .from('users')
      .select('is_admin')
      .eq('display_name', name)
      .maybeSingle();

    if (data?.is_admin) {
      setIsAdmin(true);
    }
  };

  const handleNameSubmit = async (name: string) => {
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const isAdminUser = trimmedName === 'Scott';

    // Check if the new name already exists in the database
    const { data: existingUser } = await supabase
      .from('users')
      .select('*')
      .eq('display_name', trimmedName)
      .maybeSingle();

    // 1. If user was renaming from a previous name and the new name doesn't exist yet -> RENAME in all tables
    if (previousName && previousName !== trimmedName && !existingUser) {
      // Update users table
      await supabase
        .from('users')
        .update({ display_name: trimmedName, is_admin: isAdminUser })
        .eq('display_name', previousName);

      // Update picks table
      await supabase
        .from('picks')
        .update({ user_name: trimmedName })
        .eq('user_name', previousName);

      // Update payments table
      await supabase
        .from('payments')
        .update({ user_name: trimmedName })
        .eq('user_name', previousName);
    } 
    // 2. If it is a completely new player account
    else if (!existingUser) {
      await supabase.from('users').insert({
        display_name: trimmedName,
        is_admin: isAdminUser,
      });
      await supabase.from('payments').insert({ user_name: trimmedName, paid: false });
    } 
    // 3. If admin logs in under existing account
    else if (isAdminUser && !existingUser.is_admin) {
      await supabase.from('users').update({ is_admin: true }).eq('display_name', trimmedName);
    }

    setUserName(trimmedName);
    setPreviousName(null);
    localStorage.setItem('acc_bracket_user', trimmedName);

    if (isAdminUser) {
      setIsAdmin(true);
    } else {
      checkAdminStatus(trimmedName);
    }
  };

  const handleChangeName = () => {
    // Remember current name so we can rename it rather than duplicating
    setPreviousName(userName);
    setUserName(null);
    setIsAdmin(false);
    localStorage.removeItem('acc_bracket_user');
  };

  if (!userName) {
    return <NameEntry onNameSubmit={handleNameSubmit} />;
  }

  const currentYear = settings?.banner_year || new Date().getFullYear();

  return (
    <div className="min-h-screen bg-[#003ca6] text-white flex flex-col">
      {/* MAIN HEADER */}
      <header className="relative bg-[#003ca6] text-white shadow-xl overflow-hidden border-b-4 border-orange-500">
        
        {/* Subtle Basketball & Trophy Watermark Silhouette Background */}
        <div className="absolute inset-0 opacity-10 pointer-events-none flex justify-around items-center overflow-hidden select-none">
          <svg className="w-48 h-48 -rotate-12 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="12" cy="12" r="10" />
            <path d="M4.93 4.93c4.08 4.08 4.08 10.06 0 14.14" />
            <path d="M19.07 4.93c-4.08 4.08-4.08 10.06 0 14.14" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <line x1="12" y1="2" x2="12" y2="22" />
          </svg>

          <svg className="w-64 h-64 rotate-6 text-white hidden md:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="2" y="3" width="20" height="12" rx="1" />
            <rect x="7" y="7" width="10" height="6" />
            <ellipse cx="12" cy="15" rx="5" ry="1.5" />
            <path d="M7 15 L9 22 L15 22 L17 15" />
            <line x1="9.5" y1="15" x2="11" y2="22" />
            <line x1="14.5" y1="15" x2="13" y2="22" />
          </svg>

          <svg className="w-52 h-52 rotate-45 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="12" cy="12" r="10" />
            <path d="M4.93 4.93c4.08 4.08 4.08 10.06 0 14.14" />
            <path d="M19.07 4.93c-4.08 4.08-4.08 10.06 0 14.14" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <line x1="12" y1="2" x2="12" y2="22" />
          </svg>
        </div>

        <div className="relative max-w-7xl mx-auto px-4 py-4 sm:py-5">
          {/* Main Top Row: Left Logo | Centered Text | Right Button */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-6">
            
            {/* 1. Left Logo */}
            <div className="flex-shrink-0 bg-white rounded-xl shadow-lg p-2 border-2 border-orange-400 flex items-center justify-center h-28 w-28 sm:h-36 sm:w-36">
              <img
                src={accLogo}
                alt="ACC Tournament Logo"
                className="w-full h-full object-contain rounded-lg"
              />
            </div>

            {/* 2. Centered ACC Graphic Lettering */}
            <div className="flex-1 flex flex-col items-center text-center justify-center px-2">
              <div className="text-orange-300 font-extrabold tracking-[0.2em] text-xs sm:text-sm uppercase drop-shadow-sm font-['Barlow_Condensed'] mb-0.5">
                {currentYear} T. ROWE PRICE
              </div>

              <div className="flex flex-col leading-[0.92] tracking-tight font-['Bebas_Neue']">
                <span className="text-2xl sm:text-3xl md:text-4xl text-white uppercase drop-shadow-md">
                  ACC MEN'S BASKETBALL
                </span>
                <span className="text-3xl sm:text-4xl md:text-5xl text-white uppercase tracking-normal drop-shadow-lg mt-0.5">
                  TOURNAMENT
                </span>
              </div>

              <div className="mt-3 inline-flex items-center px-4 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm text-lg sm:text-xl md:text-2xl font-bold text-blue-50 shadow-inner">
                Welcome,&nbsp;<span className="font-black text-white">{userName}</span>!
              </div>
            </div>

            {/* 3. Right Action: Change Name Button */}
            <div className="flex-shrink-0 flex items-center justify-center">
              <button
                onClick={handleChangeName}
                className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/30 text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold backdrop-blur-sm transition-all shadow hover:shadow-md active:scale-95 whitespace-nowrap font-['Barlow_Condensed'] uppercase tracking-wider"
              >
                <User className="w-4 h-4 text-orange-300" />
                Change Name
              </button>
            </div>

          </div>

          {/* Countdown Timer with Left Label */}
          {settings && (
            <div className="mt-3.5 flex items-center justify-center gap-2.5 flex-wrap">
              <span className="text-xs sm:text-sm font-extrabold text-orange-300 tracking-wider uppercase drop-shadow-sm font-['Barlow_Condensed']">
                (countdown until brackets are locked)
              </span>
              <div className="backdrop-blur-md bg-black/35 border border-white/20 px-3.5 py-1 rounded-2xl shadow-inner inline-block">
                <CountdownTimer
                  deadline={settings.deadline}
                  onExpire={handleExpire}
                />
              </div>
            </div>
          )}
        </div>
      </header>

      {/* NAVIGATION TABS */}
      <nav className="bg-white shadow-md border-b border-gray-200 sticky top-0 z-30 font-['Barlow_Condensed']">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex space-x-1 overflow-x-auto">
            <button
              onClick={() => setActiveTab('bracket')}
              className={`flex items-center gap-2 px-5 py-3 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
                activeTab === 'bracket'
                  ? 'border-blue-700 text-[#0038b8] bg-blue-50/50'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <Trophy className="w-4 h-4 text-orange-500" />
              My Bracket
            </button>

            <button
              onClick={() => setActiveTab('leaderboard')}
              className={`flex items-center gap-2 px-5 py-3 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
                activeTab === 'leaderboard'
                  ? 'border-blue-700 text-[#0038b8] bg-blue-50/50'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <BarChart3 className="w-4 h-4 text-blue-600" />
              Leaderboard
            </button>

            <button
              onClick={() => setActiveTab('payments')}
              className={`flex items-center gap-2 px-5 py-3 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
                activeTab === 'payments'
                  ? 'border-blue-700 text-[#0038b8] bg-blue-50/50'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <DollarSign className="w-4 h-4 text-green-600" />
              Payments
            </button>

            {isAdmin && (
              <button
                onClick={() => setActiveTab('settings')}
                className={`flex items-center gap-2 px-5 py-3 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
                  activeTab === 'settings'
                    ? 'border-blue-700 text-[#0038b8] bg-blue-50/50'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <Settings className="w-4 h-4 text-gray-700" />
                Settings
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* MAIN CONTENT AREA */}
      <main className="max-w-7xl mx-auto py-6 px-4 flex-1 w-full text-slate-900">
        {activeTab === 'bracket' && (
          <Bracket
            isLocked={isLocked}
            userName={userName}
            bannerYear={settings?.banner_year || new Date().getFullYear().toString()}
          />
        )}
        {activeTab === 'leaderboard' && <Leaderboard />}
        {activeTab === 'payments' && <Payments isAdmin={isAdmin} />}
        {activeTab === 'settings' && <AdminSettings isAdmin={isAdmin} />}
      </main>

      {/* FOOTER */}
      <footer className="bg-slate-900 text-white py-5 border-t border-slate-800 mt-auto font-['Barlow_Condensed']">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-slate-400 text-sm sm:text-base uppercase tracking-wider">
            ACC Men's Basketball Tournament {settings?.banner_year || new Date().getFullYear()} | Entry Fee: $5.00 per bracket | Maximum 2 entries per player
          </p>
        </div>
      </footer>
    </div>
  );
}
