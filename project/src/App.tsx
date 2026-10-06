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
    const adminSaved = localStorage.getItem('acc_bracket_is_admin') === 'true';

    if (rawSaved) {
      const cleanBase = rawSaved.replace(/\s+(1|2)$/, '').trim();
      setBaseUserName(cleanBase);
      setIsReturningUser(true);
      setIsAdmin(adminSaved);
      loadUserEntriesFromDb(cleanBase);
    }
  }, []);

  const loadUserEntriesFromDb = async (cleanBase: string) => {
    try {
      const entry1 = cleanBase;
      const entry2 = `${cleanBase} 2`;

      // Check which entries exist in Supabase
      const { data: userRecords } = await supabase
        .from('users')
        .select('display_name')
        .in('display_name', [entry1, entry2]);

      const foundNames = (userRecords || []).map((u) => u.display_name);

      // Ensure entry1 is present
      if (!foundNames.includes(entry1)) {
        await supabase.from('users').insert({
          display_name: entry1,
          is_admin: cleanBase.toLowerCase() === 'scott',
          bracket_submitted: false,
        });
        await supabase.from('payments').insert({ user_name: entry1, amount: 5.0, paid: false });
        foundNames.push(entry1);
      }

      const entries = [entry1];
      if (foundNames.includes(entry2)) {
        entries.push(entry2);
      }

      setUserEntries(entries);
      localStorage.setItem('acc_bracket_base_user', cleanBase);
      localStorage.setItem('acc_bracket_user_entries', JSON.stringify(entries));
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

  const handleNameSubmit = async (selectedName: string, isNew: boolean = false, isAdminLogin: boolean = false) => {
    const cleanBase = selectedName.replace(/\s+(1|2)$/, '').trim();
    setBaseUserName(cleanBase);
    setIsReturningUser(!isNew);
    setIsAdmin(isAdminLogin);

    localStorage.setItem('acc_bracket_is_admin', String(isAdminLogin));
    await loadUserEntriesFromDb(cleanBase);
  };

  // Instant 2nd Bracket Creator
  const handleAddSecondBracket = async () => {
    if (!baseUserName) return;
    if (isLocked && !isAdmin) return;

    try {
      const cleanBase = baseUserName.replace(/\s+(1|2)$/, '').trim();
      const entry1 = cleanBase;
      const entry2 = `${cleanBase} 2`;

      // Insert entry2 into users and payments
      const { data: existing2 } = await supabase
        .from('users')
        .select('id')
        .eq('display_name', entry2)
        .maybeSingle();

      if (!existing2?.id) {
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
      }

      const updated = [entry1, entry2];
      setUserEntries(updated);
      localStorage.setItem('acc_bracket_user_entries', JSON.stringify(updated));
    } catch (err) {
      console.error('Er
