import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Coins,
  Gamepad2,
  DoorOpen,
  Trophy,
  Megaphone,
  Headphones,
  LogOut,
  ChevronRight,
  Pencil,
  Check,
  X,
  Flame,
  Crosshair,
  Shield,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfilePage() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(user?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  async function saveName(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/arena/profile', {
        method: 'PATCH',
        body: { displayName: nameInput },
      });
      await refreshUser();
      setEditing(false);
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  }

  const menuItems = [
    ...(user?.role === 'admin'
      ? [{ to: '/admin', label: 'Centralized Admin Dashboard', icon: Shield }]
      : []),
    { to: '/rewards', label: 'My Arena Coins', icon: Coins },
    { to: '/games/free-fire', label: 'Free Fire Tournaments', icon: Flame },
    { to: '/games/bgmi', label: 'BGMI Tournaments', icon: Crosshair },
    { to: '/games/ludo', label: 'Ludo Multiplayer Hub', icon: Gamepad2 },
    { to: '/games/ludo/history', label: 'Ludo Match History', icon: DoorOpen },
    { to: '/games/ludo/tournaments', label: 'Ludo Brackets & Leagues', icon: Trophy },
    { to: '/promotions', label: 'Announcements & Bonuses', icon: Megaphone },
    { to: '/contact', label: 'Helpline & Contact Support', icon: Headphones },
    { to: '/privacy-policy', label: 'Privacy Policy', icon: ShieldCheck },
    { to: '/terms', label: 'Terms & Fair Play', icon: FileText },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5">
      {/* Profile Header Card matching Screenshot 6 */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-full text-xl font-black text-white shadow"
            style={{ backgroundColor: user?.avatarColor || '#38B2AC' }}
          >
            {user?.displayName?.[0]?.toUpperCase() || 'P'}
          </div>

          {editing ? (
            <form onSubmit={saveName} className="flex items-center gap-1.5">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-36 rounded-lg border border-blue-400 px-2.5 py-1 text-sm font-bold text-slate-900 focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 p-1.5 text-white"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg bg-slate-200 p-1.5 text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div>
              <div className="text-base font-black text-slate-900">{user?.displayName}</div>
              <div className="text-xs font-medium text-slate-500">
                @{user?.username} &bull; {user?.eloRating ?? 1000} ELO
              </div>
            </div>
          )}
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => {
              setNameInput(user?.displayName || '');
              setEditing(true);
            }}
            aria-label="Edit Display Name"
            className="rounded-xl bg-blue-50 p-2.5 text-blue-600 transition hover:bg-blue-100"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Menu List matching Screenshot 6 */}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {menuItems.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center justify-between px-4 py-4 transition hover:bg-slate-50"
          >
            <div className="flex items-center gap-3.5">
              <Icon className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-bold text-slate-800">{label}</span>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>
        ))}

        <button
          type="button"
          onClick={() => setSupportOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-4 text-left transition hover:bg-slate-50"
        >
          <div className="flex items-center gap-3.5">
            <Headphones className="h-5 w-5 text-blue-600" />
            <span className="text-sm font-bold text-slate-800">Fair Play &amp; Support</span>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </button>
      </div>

      {supportOpen && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900">
          All Ludo dice rolls and move validations are server-authoritative. If you disconnect
          during a match, reopen the app and tap <strong>Reconnect Now</strong> in the Ludo Hub
          to resume seamlessly.
        </div>
      )}

      {/* Logout Button matching Screenshot 6 */}
      <button
        type="button"
        onClick={() => {
          logout();
          navigate('/login');
        }}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-sm font-extrabold text-white shadow-md shadow-rose-600/20 transition hover:bg-rose-700"
      >
        <LogOut className="h-4 w-4" />
        Logout
      </button>
    </div>
  );
}
