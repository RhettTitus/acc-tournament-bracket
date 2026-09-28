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
    const { data: existingUser } = await supabase
      .from('users')
      .select('*')
      .eq('display_name', name)
      .maybeSingle();

    const isAdminUser = name === 'Scott';

    if (!existingUser) {
      await supabase.from('users').insert({
        display_name: name,
        is_admin: isAdminUser,
      });
      await supabase.from('payments').insert({ user_name: name, paid: false });
    } else if (isAdminUser && !existingUser.is_admin) {
      await supabase.from('users').update({ is_admin: true }).eq('display_name', name);
    }

    setUserName(name);
    localStorage.setItem('acc_bracket_user', name);
    if (isAdminUser) {
      setIsAdmin(true);
    } else {
      checkAdminStatus(name);
    }
  };

  const handleChangeName = () => {
    setUserName(null);
    setIsAdmin(false);
    localStorage.removeItem('acc_bracket_user');
  };

  if (!userName) {
    return <NameEntry onNameSubmit={handleNameSubmit} />;
  }

  const currentYear = settings?.banner_year || new Date().getFullYear();

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* MAIN HEADER */}
      <header className="relative bg-[#0038b8] text-white shadow-xl overflow-hidden border-b-4 border-orange-500">
        <div className="absolute inset-0 opacity-10 pointer-events-none flex justify-around items-center overflow-hidden select-none">
          <Trophy className="w-64 h-64 -rotate-12 text-white" />
          <Trophy className="w-80 h-80 rotate-12 text-white hidden md:block" />
          <Trophy className="w-64 h-64 -rotate-6 text-white" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 py-6 sm:py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            
            {/* Left Logo Slot */}
            <div className="flex-shrink-0 bg-white rounded-2xl shadow-xl p-2.5 border-2 border-orange-400 flex items-center justify-center h-24 w-24 sm:h-28 sm:w-28 md:h-32 md:w-32">
              <img
                src="/ACCTournament.png"
                alt="ACC Tournament"
                className="w-full h-full object-contain rounded-xl"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <Trophy className="w-12 h-12 text-[#0038b8]" />
            </div>

            {/* Centered ACC Typography */}
            <div className="flex-1 flex flex-col items-center text-center justify-center px-2">
              <div className="text-orange-300 font-extrabold tracking-[0.25em] text-xs sm:text-sm md:text-base uppercase drop-shadow-sm mb-1 font-['Barlow_Condensed']">
                {currentYear} T. ROWE PRICE
              </div>

              <div className="flex flex-col leading-[0.88] tracking-tight font-['Bebas_Neue']">
                <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-white uppercase drop-shadow-md">
                  ACC MEN'S BASKETBALL
                </span>
                <span className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl text-white uppercase tracking-normal drop-shadow-lg mt-0.5">
                  TOURNAMENT
                </span>
              </div>

              <div className="mt-3 text-blue-100 text-xs sm:text-sm font-semibold">
                Welcome, <span className="font-extrabold text-white underline decoration-orange-400 underline-offset-4">{userName}</span>!
              </div>
            </div>

            {/* Right Action: Change Name Button */}
            <div className="flex-shrink-0">
              <button
                onClick={handleChangeName}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold backdrop-blur-sm transition-all shadow hover:shadow-md active:scale-95 whitespace-nowrap font-['Barlow_Condensed'] uppercase tracking-wider"
              >
                <User className="w-4 h-4 text-orange-300" />
                Change Name
              </button>
            </div>

          </div>

          {/* Countdown Timer */}
          {settings && (
            <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
              <span className="text-xs sm:text-sm font-extrabold text-orange-300 tracking-wider uppercase drop-shadow-sm font-['Barlow_Condensed']">
                (countdown until brackets are locked)
              </span>
              <div className="backdrop-blur-md bg-black/35 border border-white/20 px-4 py-1.5 rounded-2xl shadow-inner inline-block">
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
              className={`flex items-center gap-2 px-5 py-3.5 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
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
              className={`flex items-center gap-2 px-5 py-3.5 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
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
              className={`flex items-center gap-2 px-5 py-3.5 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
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
                className={`flex items-center gap-2 px-5 py-3.5 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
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
      <main className="max-w-7xl mx-auto py-6 px-4 flex-1 w-full">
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
      <footer className="bg-slate-900 text-white py-6 border-t border-slate-800 mt-auto font-['Barlow_Condensed']">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-slate-400 text-sm sm:text-base uppercase tracking-wider">
            ACC Men's Basketball Tournament {settings?.banner_year || new Date().getFullYear()} | Entry Fee: $5.00 per bracket | Maximum 2 entries per player
          </p>
        </div>
      </footer>
    </div>
  );
}import { useState, useEffect, useCallback } from 'react';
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
    const { data: existingUser } = await supabase
      .from('users')
      .select('*')
      .eq('display_name', name)
      .maybeSingle();

    const isAdminUser = name === 'Scott';

    if (!existingUser) {
      await supabase.from('users').insert({
        display_name: name,
        is_admin: isAdminUser,
      });
      await supabase.from('payments').insert({ user_name: name, paid: false });
    } else if (isAdminUser && !existingUser.is_admin) {
      await supabase.from('users').update({ is_admin: true }).eq('display_name', name);
    }

    setUserName(name);
    localStorage.setItem('acc_bracket_user', name);
    if (isAdminUser) {
      setIsAdmin(true);
    } else {
      checkAdminStatus(name);
    }
  };

  const handleChangeName = () => {
    setUserName(null);
    setIsAdmin(false);
    localStorage.removeItem('acc_bracket_user');
  };

  if (!userName) {
    return <NameEntry onNameSubmit={handleNameSubmit} />;
  }

  const currentYear = settings?.banner_year || new Date().getFullYear();

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* MAIN HEADER */}
      <header className="relative bg-[#0038b8] text-white shadow-xl overflow-hidden border-b-4 border-orange-500">
        <div className="absolute inset-0 opacity-10 pointer-events-none flex justify-around items-center overflow-hidden select-none">
          <Trophy className="w-64 h-64 -rotate-12 text-white" />
          <Trophy className="w-80 h-80 rotate-12 text-white hidden md:block" />
          <Trophy className="w-64 h-64 -rotate-6 text-white" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 py-6 sm:py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            
            {/* Left Logo Slot */}
            <div className="flex-shrink-0 bg-white rounded-2xl shadow-xl p-2.5 border-2 border-orange-400 flex items-center justify-center h-24 w-24 sm:h-28 sm:w-28 md:h-32 md:w-32">
              <img
                src="/ACCTournament.png"
                alt="ACC Tournament"
                className="w-full h-full object-contain rounded-xl"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <Trophy className="w-12 h-12 text-[#0038b8]" />
            </div>

            {/* Centered ACC Typography */}
            <div className="flex-1 flex flex-col items-center text-center justify-center px-2">
              <div className="text-orange-300 font-extrabold tracking-[0.25em] text-xs sm:text-sm md:text-base uppercase drop-shadow-sm mb-1 font-['Barlow_Condensed']">
                {currentYear} T. ROWE PRICE
              </div>

              <div className="flex flex-col leading-[0.88] tracking-tight font-['Bebas_Neue']">
                <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-white uppercase drop-shadow-md">
                  ACC MEN'S BASKETBALL
                </span>
                <span className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl text-white uppercase tracking-normal drop-shadow-lg mt-0.5">
                  TOURNAMENT
                </span>
              </div>

              <div className="mt-3 text-blue-100 text-xs sm:text-sm font-semibold">
                Welcome, <span className="font-extrabold text-white underline decoration-orange-400 underline-offset-4">{userName}</span>!
              </div>
            </div>

            {/* Right Action: Change Name Button */}
            <div className="flex-shrink-0">
              <button
                onClick={handleChangeName}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold backdrop-blur-sm transition-all shadow hover:shadow-md active:scale-95 whitespace-nowrap font-['Barlow_Condensed'] uppercase tracking-wider"
              >
                <User className="w-4 h-4 text-orange-300" />
                Change Name
              </button>
            </div>

          </div>

          {/* Countdown Timer */}
          {settings && (
            <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
              <span className="text-xs sm:text-sm font-extrabold text-orange-300 tracking-wider uppercase drop-shadow-sm font-['Barlow_Condensed']">
                (countdown until brackets are locked)
              </span>
              <div className="backdrop-blur-md bg-black/35 border border-white/20 px-4 py-1.5 rounded-2xl shadow-inner inline-block">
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
              className={`flex items-center gap-2 px-5 py-3.5 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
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
              className={`flex items-center gap-2 px-5 py-3.5 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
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
              className={`flex items-center gap-2 px-5 py-3.5 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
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
                className={`flex items-center gap-2 px-5 py-3.5 font-bold text-base uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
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
      <main className="max-w-7xl mx-auto py-6 px-4 flex-1 w-full">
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
      <footer className="bg-slate-900 text-white py-6 border-t border-slate-800 mt-auto font-['Barlow_Condensed']">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-slate-400 text-sm sm:text-base uppercase tracking-wider">
            ACC Men's Basketball Tournament {settings?.banner_year || new Date().getFullYear()} | Entry Fee: $5.00 per bracket | Maximum 2 entries per player
          </p>
        </div>
      </footer>
    </div>
  );
}
