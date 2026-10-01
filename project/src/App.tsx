import accLogo from './ACCTournament.png';
import { useState, useEffect, useCallback } from 'react';
import { supabase, TournamentSettings } from './lib/supabase';
import NameEntry from './components/NameEntry';
import Bracket from './components/Bracket';
import OverlapBracket from './components/OverlapBracket';
import Leaderboard from './components/Leaderboard';
import Payments from './components/Payments';
import AdminSettings from './components/AdminSettings';
import CountdownTimer from './components/CountdownTimer';
import { Trophy, BarChart3, DollarSign, Settings, User, PlusCircle, ArrowDown, Layers } from 'lucide-react';

export default function App() {
  const [baseUserName, setBaseUserName] = useState<string | null>(null);
  const [userEntries, setUserEntries] = useState<string[]>([]);
  const [isReturningUser, setIsReturningUser] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState('bracket');
  const [settings, setSettings] = useState<TournamentSettings | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    const rawSaved = localStorage.getItem('acc_bracket_base_user') || localStorage.getItem('acc_bracket_user');

    if (rawSaved) {
      const cleanBase = rawSaved.replace(/\s+(1|2)$/, '').trim();
      setBaseUserName(cleanBase);
      setIsReturningUser(true);
      checkAdminStatus(cleanBase);
      loadUserEntriesFromDb(cleanBase);
    }
  }, []);

  const loadUserEntriesFromDb = async (cleanBase: string) => {
    try {
      // 1. SELF-HEALING: If the DB incorrectly renamed Bracket 1 to "Name 1", change it back to "Name"
      const { data: badName } = await supabase.from('users').select('id').eq('display_name', `${cleanBase} 1`).maybeSingle();
      if (badName) {
        await supabase.from('users').update({ display_name: cleanBase }).eq('display_name', `${cleanBase} 1`);
        await supabase.from('picks').update({ user_name: cleanBase }).eq('user_name', `${cleanBase} 1`);
        await supabase.from('payments').update({ user_name: cleanBase }).eq('user_name', `${cleanBase} 1`);
      }

      // 2. Fetch the clean entries (e.g. "Scott" and "Scott 2")
      const possibleNames = [cleanBase, `${cleanBase} 2`];
      const { data: userRecords } = await supabase
        .from('users')
        .select('display_name')
        .in('display_name', possibleNames);

      const names = Array.from(new Set((userRecords || []).map((u) => u.display_name)));

      // Ensure Bracket 1 (cleanBase) is always first
      names.sort((a, b) => {
        if (a === cleanBase) return -1;
        if (b === cleanBase) return 1;
        return a.localeCompare(b);
      });

      const finalEntries = names.length > 0 ? names : [cleanBase];
      setUserEntries(finalEntries);
      localStorage.setItem('acc_bracket_base_user', cleanBase);
      localStorage.setItem('acc_bracket_user_entries', JSON.stringify(finalEntries));
    } catch (err) {
      console.error('Error loading user entries:', err);
      setUserEntries([cleanBase]);
    }
  };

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
    const clean = name.replace(/\s+(1|2)$/, '').trim().toLowerCase();
    if (clean === 'scott') {
      setIsAdmin(true);
      return;
    }

    const { data } = await supabase
      .from('users')
      .select('is_admin')
      .eq('display_name', name)
      .maybeSingle();

    if (data?.is_admin) {
      setIsAdmin(true);
    }
  };

  const handleNameSubmit = async (selectedName: string, isNew: boolean = false) => {
    const cleanBase = selectedName.replace(/\s+(1|2)$/, '').trim();
    setBaseUserName(cleanBase);
    setIsReturningUser(!isNew);
    checkAdminStatus(cleanBase);
    await loadUserEntriesFromDb(cleanBase);
  };

  // CLEAN ADD 2ND BRACKET: Creates "Scott 2" and leaves "Scott" untouched!
  const handleAddSecondBracket = async () => {
    if (!baseUserName) return;
    if (isLocked && !isAdmin) return; // Admin can add bracket even if locked

    try {
      const cleanBase = baseUserName.replace(/\s+(1|2)$/, '').trim();
      const entry2 = `${cleanBase} 2`;

      // Check if entry2 already exists to prevent duplicate errors
      const { data: existingEntry2 } = await supabase
        .from('users')
        .select('id')
        .eq('display_name', entry2)
        .maybeSingle();

      if (!existingEntry2) {
        await supabase.from('users').insert({
          display_name: entry2,
          is_admin: cleanBase.toLowerCase() === 'scott',
          bracket_submitted: false,
        });
        await supabase.from('payments').insert({
          user_name: entry2,
          amount: 5.0,
          paid: false,
        });
      }

      // Reload to instantly show both brackets on the screen
      await loadUserEntriesFromDb(cleanBase);
    } catch (err) {
      console.error('Error adding second bracket:', err);
    }
  };

  const handleLogout = () => {
    setBaseUserName(null);
    setUserEntries([]);
    setIsAdmin(false);
    localStorage.removeItem('acc_bracket_base_user');
    localStorage.removeItem('acc_bracket_user');
    localStorage.removeItem('acc_bracket_user_entries');
  };

  if (!baseUserName || userEntries.length === 0) {
    return <NameEntry onNameSubmit={handleNameSubmit} />;
  }

  const currentYear = settings?.banner_year || new Date().getFullYear();
  const hasMultipleEntries = userEntries.length >= 2;

  return (
    <div className="min-h-screen bg-[#003ca6] text-white flex flex-col font-sans">
      
      {/* HEADER */}
      <header className="relative bg-[#003ca6] text-white shadow-xl overflow-hidden border-b-4 border-orange-500">
        <div className="absolute inset-0 opacity-10 pointer-events-none flex justify-around items-center overflow-hidden select-none">
          <Trophy className="w-48 h-48 -rotate-12 text-white" />
          <Trophy className="w-60 h-60 rotate-12 text-white hidden md:block" />
          <Trophy className="w-48 h-48 -rotate-6 text-white" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 py-4 sm:py-5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-6">
            
            <div className="flex-shrink-0 bg-white rounded-xl shadow-lg p-2 border-2 border-orange-400 flex items-center justify-center h-20 w-20 sm:h-24 sm:w-24">
              <img
                src={accLogo}
                alt="ACC Tournament Logo"
                className="w-full h-full object-contain rounded-lg"
              />
            </div>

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

              <div className="mt-2.5 inline-flex items-center px-4 py-1 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm text-base sm:text-lg font-bold text-blue-50 shadow-inner">
                {isReturningUser ? 'Welcome Back,' : 'Welcome,'}&nbsp;
                <span className="font-black text-white">{baseUserName}</span>!
              </div>
            </div>

            <div className="flex-shrink-0 flex items-center justify-center">
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/30 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold backdrop-blur-sm transition-all shadow hover:shadow-md active:scale-95 whitespace-nowrap font-['Barlow_Condensed'] uppercase tracking-wider"
              >
                <User className="w-4 h-4 text-orange-300" />
                Switch User
              </button>
            </div>

          </div>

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
              My Bracket{userEntries.length > 1 ? 's' : ''} ({userEntries.length})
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
          <div className="space-y-12">
            
            {hasMultipleEntries && (
              <div className="bg-[#0b1b3d] border border-blue-900/80 rounded-xl p-3 flex items-center justify-between gap-3 text-white">
                <span className="text-xs sm:text-sm font-bold text-orange-300 uppercase tracking-wider">
                  You have 2 Bracket Entries:
                </span>
                <div className="flex gap-2 flex-wrap">
                  {userEntries.map((entry, idx) => (
                    <a
                      key={entry}
                      href={`#bracket-${entry.replace(/\s+/g, '-')}`}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
                    >
                      <ArrowDown className="w-3 h-3" /> Jump to Bracket #{idx + 1}
                    </a>
                  ))}
                  <a
                    href="#overlap-bracket"
                    className="px-3 py-1 bg-orange-500 hover:bg-orange-600 rounded-lg text-xs font-black transition-colors flex items-center gap-1 text-white shadow"
                  >
                    <Layers className="w-3 h-3" /> Jump to Overlap Bracket
                  </a>
                </div>
              </div>
            )}

            {/* Brackets */}
            {userEntries.map((entryName, idx) => (
              <Bracket
                key={entryName}
                isLocked={isLocked}
                isAdmin={isAdmin}
                userName={entryName}
                bannerYear={settings?.banner_year || new Date().getFullYear().toString()}
                entryNumber={idx + 1}
                totalEntries={userEntries.length}
                primaryUserName={userEntries[0]}
              />
            ))}

            {/* OVERLAP BRACKET */}
            {hasMultipleEntries && (
              <OverlapBracket
                entry1={userEntries[0]}
                entry2={userEntries[1]}
                bannerYear={settings?.banner_year || new Date().getFullYear().toString()}
              />
            )}

            {/* Add 2nd Bracket Button: Visible to Admin even if locked */}
            {!hasMultipleEntries && (!isLocked || isAdmin) && (
              <div className="text-center p-6 bg-[#0b1b3d] border-2 border-dashed border-orange-400/60 rounded-2xl">
                <h3 className="text-lg font-bold text-white mb-1">Want to enter a second bracket?</h3>
                <p className="text-xs text-blue-200 mb-4">You can enter up to 2 brackets ($5.00 each) before the deadline.</p>
                <button
                  onClick={handleAddSecondBracket}
                  className="px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-black text-sm uppercase tracking-wider rounded-xl transition-all shadow-lg inline-flex items-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" /> Add 2nd Bracket
                </button>
              </div>
            )}

          </div>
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
