import React from 'react';
import type { PageView } from '../types';

interface FooterProps {
  onNavigate: (view: PageView) => void;
  isAdmin: boolean;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, isAdmin }) => {
  return (
    <footer className="border-t border-white/10 bg-[#070709] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-2">
            <p className="font-display text-lg font-bold tracking-tight text-white">
              RANK IN WORLD
            </p>
            <p className="text-sm text-zinc-400 max-w-md leading-relaxed">
              Global paid-ranking registry across 7 domains and independent 1,000-slot leaderboards.
              Every position is acquired through verified on-chain USDT transfers on Solana and TRON.
            </p>
            <p className="text-xs text-zinc-500">
              Domain: rankinworld.com · Disclosure: Rankings represent paid placements and do not constitute investment endorsement or independent quality ratings.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Platform
            </p>
            <div className="flex flex-col items-start gap-2 text-sm text-zinc-400">
              <button type="button" onClick={() => onNavigate('home')} className="hover:text-white cursor-pointer">
                Home
              </button>
              <button type="button" onClick={() => onNavigate('categories')} className="hover:text-white cursor-pointer">
                Categories
              </button>
              <button type="button" onClick={() => onNavigate('leaderboard')} className="hover:text-white cursor-pointer">
                Leaderboard
              </button>
              <button type="button" onClick={() => onNavigate('claim')} className="hover:text-white cursor-pointer">
                Claim Your Rank
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Governance & Account
            </p>
            <div className="flex flex-col items-start gap-2 text-sm text-zinc-400">
              <button type="button" onClick={() => onNavigate('how-it-works')} className="hover:text-white cursor-pointer">
                How It Works
              </button>
              <button type="button" onClick={() => onNavigate('legal')} className="hover:text-white cursor-pointer">
                Terms & Policies
              </button>
              <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-white cursor-pointer">
                User Dashboard
              </button>
              {isAdmin && (
                <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#D4AF37] cursor-pointer">
                  Admin Console
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <span>© {new Date().getFullYear()} RANK IN WORLD (rankinworld.com). All rights reserved.</span>
          <span>Supported Networks: Solana Mainnet (SPL USDT) · TRON Mainnet (TRC20 USDT)</span>
        </div>
      </div>
    </footer>
  );
};
