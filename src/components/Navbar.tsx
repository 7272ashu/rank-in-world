import React from 'react';
import type { PageView } from '../types';

interface NavbarProps {
  currentView: PageView;
  onNavigate: (view: PageView) => void;
  isAdmin: boolean;
  unreadNotifications: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  isAdmin,
  unreadNotifications,
}) => {
  const navItems: Array<{ id: PageView; label: string }> = [
    { id: 'categories', label: 'Categories' },
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'dashboard', label: unreadNotifications > 0 ? `Dashboard (${unreadNotifications})` : 'Dashboard' },
    ...(isAdmin ? [{ id: 'admin' as PageView, label: 'Admin' }] : [{ id: 'legal' as PageView, label: 'About' }]),
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#070709]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-lg font-bold tracking-tight text-white hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          RANK IN WORLD
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6">
          {navItems.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
                  active
                    ? 'text-[#D4AF37] border-[#D4AF37]'
                    : 'text-zinc-400 border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('claim')}
            className="px-4 py-2 text-xs font-semibold text-[#070709] bg-[#D4AF37] rounded-lg hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Claim Rank
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav className="md:hidden flex items-center gap-5 px-4 pb-2.5 overflow-x-auto border-t border-white/5 pt-2">
        {navItems.map((item) => {
          const active = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                active ? 'text-[#D4AF37]' : 'text-zinc-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
