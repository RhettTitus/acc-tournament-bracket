<td className="px-4 py-3">
  <div className="flex items-center justify-center gap-2 flex-wrap">
    <button
      onClick={async () => {
        if (!confirm(`Reset password for ${player.display_name}? They will create a new one upon next login.`)) return;
        await supabase.from('users').update({ password: null }).eq('display_name', player.display_name);
        setMessage(`Password reset for ${player.display_name}.`);
      }}
      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium transition-colors bg-amber-100 hover:bg-amber-200 text-amber-800"
    >
      <Lock className="w-4 h-4" /> Reset PW
    </button>
    <button
      onClick={() => handleToggleAdmin(player.id, player.is_admin)}
      className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
        player.is_admin ? 'bg-blue-100 hover:bg-blue-200 text-blue-800' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
      }`}
    >
      <Settings className="w-4 h-4" /> {player.is_admin ? 'Demote' : 'Promote'}
    </button>
    <button
      onClick={() => handleDeletePlayer(player.id, player.display_name, player.is_admin)}
      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium transition-colors bg-red-100 hover:bg-red-200 text-red-800"
    >
      <Trash2 className="w-4 h-4" /> Delete
    </button>
  </div>
</td>
