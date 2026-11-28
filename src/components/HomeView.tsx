import React from 'react';
import { ArrowRight, ExternalLink } from 'lucide-react';
import type {
  Category,
  LiveFeedEvent,
  PageView,
  RankingHistoryItem,
  RankingPosition,
  Subcategory,
} from '../types';
import { getInitialMinPrice } from '../constants/catalog';

interface HomeViewProps {
  categories: Category[];
  subcategories: Subcategory[];
  positions: RankingPosition[];
  history: RankingHistoryItem[];
  liveEvents: LiveFeedEvent[];
  wsConnected: boolean;
  onNavigate: (view: PageView) => void;
  onSelectSubcategory: (categoryId: string, subcategoryId: string) => void;
  onQuickClaim: (categoryId: string, subcategoryId: string, rankNumber: number) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_global_podium_1795877494992.jpg';
const MEDAL_IMAGES: Record<number, { src: string; label: string; accent: string }> = {
  1: {
    src: '/src/assets/images/emblem_gold_rank_1795877495381.jpg',
    label: 'Gold Position #1',
    accent: 'text-[#D4AF37]',
  },
  2: {
    src: '/src/assets/images/emblem_silver_rank_1795877495780.jpg',
    label: 'Silver Position #2',
    accent: 'text-zinc-200',
  },
  3: {
    src: '/src/assets/images/emblem_bronze_rank_1795877495802.jpg',
    label: 'Bronze Position #3',
    accent: 'text-amber-500',
  },
};

export const HomeView: React.FC<HomeViewProps> = ({
  categories,
  subcategories,
  positions,
  history,
  liveEvents,
  wsConnected,
  onNavigate,
  onSelectSubcategory,
  onQuickClaim,
}) => {
  const occupiedCount = positions.length;
  const totalConfirmedVolume = positions.reduce((sum, p) => sum + (p.currentAmount || 0), 0);

  // Pick top 3 occupied entries globally by rankNumber (1, 2, 3) and highest accepted amount
  const getSpotlightForRank = (rank: 1 | 2 | 3) => {
    const matches = positions
      .filter((p) => p.rankNumber === rank)
      .sort((a, b) => b.currentAmount - a.currentAmount);
    return matches[0] || null;
  };

  const defaultCat = categories[0]?.id || 'crypto';
  const defaultSub = subcategories.find((s) => s.categoryId === defaultCat)?.id || 'crypto_projects';

  return (
    <div className="space-y-20 pb-12">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-[#111216] border border-white/10 rounded-xl p-8 sm:p-10 space-y-8">
            <div className="space-y-5">
              <p className="text-xs font-medium text-[#D4AF37] tracking-wide">
                Global Cryptocurrency Ranking Registry · #1 to #1000
              </p>
              <h1
                className="font-display font-bold text-white tracking-tight leading-[1.06]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.65rem)',
                  textWrap: 'balance',
                }}
              >
                BUY YOUR PLACE IN THE WORLD.
              </h1>
              <p className="text-base text-zinc-400 leading-relaxed max-w-xl">
                Compete for global ranking positions. Choose your category, pay with USDT on Solana
                or TRON, and claim your permanent place on independent 1,000-slot leaderboards.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('claim')}
                className="px-6 py-3 bg-[#D4AF37] text-[#070709] text-sm font-semibold rounded-lg hover:bg-[#E5C158] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                Claim Your Rank
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('leaderboard')}
                className="px-6 py-3 bg-transparent border border-white/15 text-white text-sm font-medium rounded-lg hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Rankings
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-white/10 bg-[#111216] min-h-[280px] lg:min-h-full">
            <img
              src={HERO_IMAGE}
              alt="Monumental obsidian and 24k gold global ranking podium"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070709]/90 via-[#070709]/25 to-transparent flex flex-col justify-end p-6 sm:p-8">
              <p className="text-xs font-mono text-zinc-300">
                Direct Rank Replacement · Atomic Blockchain Finality · 1,000 Slots Per Subcategory
              </p>
            </div>
          </div>
        </div>

        {/* Live Statistics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mt-6">
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Total Registered Entries</p>
            <p className="mt-1.5 text-2xl font-mono tabular-nums font-semibold text-white">
              {Math.max(occupiedCount, history.length)}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Active Rankings</p>
            <p className="mt-1.5 text-2xl font-mono tabular-nums font-semibold text-[#D4AF37]">
              {occupiedCount}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Total Confirmed Payments</p>
            <p className="mt-1.5 text-2xl font-mono tabular-nums font-semibold text-white">
              {totalConfirmedVolume.toLocaleString()} USDT
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Categories / Leaderboards</p>
            <p className="mt-1.5 text-2xl font-mono tabular-nums font-semibold text-white">
              {categories.length} / {subcategories.length}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5 col-span-2 sm:col-span-1">
            <p className="text-xs text-zinc-400">Recent Ranking Changes</p>
            <p className="mt-1.5 text-2xl font-mono tabular-nums font-semibold text-white">
              {history.length}
            </p>
          </div>
        </div>
      </section>

      {/* Top 3 Global Podium */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-medium text-[#D4AF37]">Featured Podium Positions</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
              Top 3 Ranking Positions
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            className="text-sm font-medium text-zinc-300 hover:text-[#D4AF37] transition-colors cursor-pointer"
          >
            View All 1,000 Positions
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {([1, 2, 3] as const).map((rank) => {
            const spotlight = getSpotlightForRank(rank);
            const medal = MEDAL_IMAGES[rank];
            const minFloor = getInitialMinPrice(rank);
            const nextRequired = spotlight ? spotlight.nextMinPrice : minFloor;
            const targetCat = spotlight?.categoryId || defaultCat;
            const targetSub = spotlight?.subcategoryId || defaultSub;
            const subLabel =
              subcategories.find((s) => s.id === targetSub)?.name || 'Crypto Projects';

            return (
              <article
                key={rank}
                className="bg-[#111216] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-square max-h-52 w-full bg-[#0A0A0D] overflow-hidden relative border-b border-white/10">
                  <img
                    src={medal.src}
                    alt={medal.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111216] via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-5 right-5 flex items-baseline justify-between">
                    <span className={`font-display text-xl font-bold ${medal.accent}`}>
                      Rank #{rank}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-zinc-300">
                      {spotlight ? `${spotlight.currentAmount} USDT` : `Floor ${minFloor} USDT`}
                    </span>
                  </div>
                </div>

                <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                  {spotlight ? (
                    <div className="space-y-2">
                      <p className="text-xs text-zinc-400">
                        {subLabel} · {spotlight.country}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-white truncate">
                        {spotlight.projectName}
                      </h3>
                      <p className="text-sm text-zinc-400 line-clamp-2">{spotlight.description}</p>
                      {spotlight.projectUrl && (
                        <a
                          href={
                            spotlight.projectUrl.startsWith('http')
                              ? spotlight.projectUrl
                              : `https://${spotlight.projectUrl}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-[#D4AF37] hover:underline pt-1"
                        >
                          Visit Listing <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-zinc-400">
                        {subLabel} · Available Slot
                      </p>
                      <h3 className="font-display text-lg font-semibold text-white">
                        Unclaimed Position #{rank}
                      </h3>
                      <p className="text-sm text-zinc-400">
                        Be the first to claim Rank #{rank} at the initial minimum price of {minFloor} USDT.
                      </p>
                    </div>
                  )}

                  <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-zinc-500">Next Minimum</p>
                      <p className="text-sm font-mono tabular-nums font-semibold text-white">
                        {nextRequired} USDT
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickClaim(targetCat, targetSub, rank)}
                      className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {spotlight ? `Outbid (${nextRequired} USDT)` : `Claim #${rank}`}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Live Activity Feed */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Live Ranking Activity
            </h2>
            <p className="text-sm text-zinc-400">
              Verified blockchain confirmations, rank replacements, and newly added entries.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <span
              className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-zinc-600'}`}
              aria-hidden="true"
            />
            <span>{wsConnected ? 'Live stream connected' : 'Real-time sync active'}</span>
          </div>
        </div>

        {liveEvents.length === 0 && history.length === 0 ? (
          <div className="bg-[#111216] border border-white/10 rounded-xl p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-white">
                No ranking transactions recorded yet.
              </p>
              <p className="text-sm text-zinc-400">
                Claim any position from #1 to #1000 to appear immediately in the global live feed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('claim')}
              className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] transition-colors cursor-pointer whitespace-nowrap"
            >
              Claim First Rank
            </button>
          </div>
        ) : (
          <div className="bg-[#111216] border border-white/10 rounded-xl divide-y divide-white/10">
            {liveEvents.slice(0, 4).map((ev) => (
              <div
                key={ev.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2 text-zinc-300">
                  <span className="font-mono text-[#D4AF37]">
                    {ev.type === 'rank:replaced' ? 'Direct Replacement' : 'New Purchase'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-white">{ev.projectName}</span>
                  {ev.previousProjectName && (
                    <>
                      <span className="text-zinc-500">replaced {ev.previousProjectName}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-zinc-400">Rank #{ev.rankNumber}</span>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-zinc-400">
                  <span className="text-white font-semibold">{ev.amount} USDT</span>
                  <span>{new Date(ev.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}

            {history.slice(0, 8).map((item) => {
              const subName =
                subcategories.find((s) => s.id === item.subcategoryId)?.name || item.subcategoryId;
              return (
                <div
                  key={item.historyId}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2 text-zinc-300">
                    <span className="font-mono text-xs text-[#D4AF37]">
                      {item.actionType === 'direct_replacement'
                        ? 'Replaced Owner'
                        : 'Initial Claim'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-white">{item.newProjectName}</span>
                    {item.previousProjectName && (
                      <span className="text-zinc-500">
                        displaced {item.previousProjectName}
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">
                      {subName} #{item.rankNumber}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-zinc-400">
                    <span className="text-white font-semibold">{item.newAmount} USDT</span>
                    <span>{item.networkId.toUpperCase()}</span>
                    <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All 7 Categories & Subcategories Explorer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Global Categories & Independent Leaderboards
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Every subcategory maintains its own 1,000-slot leaderboard from #1 to #1000.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="text-sm font-medium text-zinc-300 hover:text-[#D4AF37] transition-colors cursor-pointer"
          >
            Browse All Categories
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories
            .filter((c) => c.enabled)
            .map((cat) => {
              const subs = subcategories.filter((s) => s.categoryId === cat.id && s.enabled);
              return (
                <div
                  key={cat.id}
                  className="bg-[#111216] border border-white/10 rounded-xl p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-white">{cat.name}</h3>
                      <span className="text-xs font-mono tabular-nums text-zinc-400">
                        {subs.length} leaderboards
                      </span>
                    </div>
                    <p className="text-sm text-zinc-400 leading-relaxed">{cat.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                    {subs.slice(0, 6).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => onSelectSubcategory(cat.id, sub.id)}
                        className="text-xs text-zinc-300 hover:text-[#D4AF37] bg-[#070709] border border-white/10 hover:border-[#D4AF37]/50 rounded-md px-2.5 py-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {sub.name}
                      </button>
                    ))}
                    {subs.length > 6 && (
                      <button
                        type="button"
                        onClick={() => onSelectSubcategory(cat.id, subs[0].id)}
                        className="text-xs text-[#D4AF37] px-2 py-1.5 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        +{subs.length - 6} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
};
