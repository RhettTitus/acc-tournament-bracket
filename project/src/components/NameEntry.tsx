import { useState } from 'react';
import { Trophy } from 'lucide-react';

interface NameEntryProps {
  onNameSubmit: (name: string) => void;
}

export default function NameEntry({ onNameSubmit }: NameEntryProps) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isAdminMode) {
      if (name === 'Scott' && password === 'acc') {
        onNameSubmit('Scott');
      } else {
        setError('Invalid admin credentials');
      }
    } else {
      if (name.trim()) {
        onNameSubmit(name.trim());
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">ACC Tournament Bracket</h1>
          <p className="text-gray-600">{isAdminMode ? 'Admin Login' : 'Enter your name to get started'}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              {isAdminMode ? 'Username' : 'Your Name'}
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder={isAdminMode ? 'Username' : 'Enter your name'}
              autoFocus
            />
          </div>

          {isAdminMode && (
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter password"
              />
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            {isAdminMode ? 'Admin Login' : 'Continue to Bracket'}
          </button>
        </form>

        <button
          onClick={() => {
            setIsAdminMode(!isAdminMode);
            setError('');
            setPassword('');
          }}
          className="w-full mt-4 text-sm text-blue-600 hover:text-blue-700 font-medium"
        >
          {isAdminMode ? 'Back to Player Entry' : 'Admin Login'}
        </button>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <p className="text-xs text-blue-800 font-medium mb-1">Entry Fee: $5.00 per bracket</p>
          <p className="text-xs text-blue-700">
            Maximum 2 brackets per player. Submit your picks before the deadline!
          </p>
        </div>
      </div>
    </div>
  );
}
