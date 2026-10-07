const handleResetPassword NameEntry({ onNameSubmit, isLocked }: NameEntryProps) {
  const [step, setStep] = useState<Step>('initial');
  const [name, setName] = useState('');
  const [password, setPassword] = useStateSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setError('');

  const cleanPass = password.trim();
  if (!cleanPass || cleanPass.length < 3) {
    setError('('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [bracketCount, setBracketCount] = useState<1 | 2>(1);
  const [dbPassword, setDbPassword] = useState<string | null>(null);
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [allPlayers, setAllPlayers]Please enter a password with at least 3 characters.');
    return;
  }

  if (cleanPass !== confirmPassword.trim()) {
    setError('Passwords do not match. Please re-enter.');
    return;
  }

   = useState<string[]>([]);

  // Fetch list of players who have already registered
  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const { data, error: fetchErr } = await supabase.from('users').select('display_name');
        if (fetchErr) throw fetchErr;
        if (datasetLoading(true);
  try {
    const cleanName = name.trim();
    const possibleNames = [cleanName, `${cleanName} 1`, `${cleanName} 2`];
    
    await supabase
      .from('users')
      .update({ password: cleanPass })
      .in(' && Array.isArray(data)) {
          const baseNames = new Set<string>();
          data.forEach((u) => {
            if (u?.display_name) {
              const base = u.display_name.replace(/\s+(display_name', possibleNames);

    onNameSubmit(cleanName, false, false);
  } catch1|2)$/, '').trim();
              baseNames.add(base);
            }
          });
          setAllPlayers(Array.from(baseNames).sort((a, b) => a.localeCompare( (err) {
    setError('Error saving new password. Please try again.');
  } finally {
    setLoading(false);
  }
};
```b)));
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
      const possibleNames = [cleanName, `${cleanName} 1`, `${cleanName}
