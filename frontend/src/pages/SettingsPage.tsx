import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { supabase } from '../services/supabase';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [newPassword, setNewPassword] = useState('');

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) showToast(error.message, 'error');
    else {
      showToast('Password updated successfully!', 'success');
      setNewPassword('');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-slate-500">Manage your account preferences and security.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 font-semibold">Profile</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Signed in as <span className="font-medium text-slate-900 dark:text-white">{user?.email}</span>
        </p>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm font-medium">Dark Mode</span>
          <button
            onClick={toggleTheme}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium dark:border-slate-700"
          >
            {dark ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>
      </div>

      <form
        onSubmit={handlePasswordUpdate}
        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="mb-4 font-semibold">Update Password</h2>
        <div className="flex gap-3">
          <input
            type="password"
            required
            minLength={6}
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Update
          </button>
        </div>
      </form>
    </div>
  );
};
