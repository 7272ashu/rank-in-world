import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Flag, Search } from 'lucide-react';
import { getInitialMinPrice } from '../constants/catalog';
import { submitReport } from '../lib/rankingService';
import type { Category, RankingPosition, Subcategory } from '../types';

interface LeaderboardViewProps {
  mode: 'categories' | 'leaderboard';
  categories: Category[];
  subcategories: Subcategory[];
  positions: RankingPosition[];
  selectedCategoryId: string;
  selectedSubcategoryId: string;
  currentUserUid?: string;
  onSelectCategory: (categoryId: string) => void;
  onSelectSubcategory: (categoryId: string, subcategoryId: string) => void;
  onClaimRank: (categoryId: string, subcategoryId: string, rankNumber: number) => void;
}

const PAGE_SIZE = 25;

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  mode,
  categories,
  subcategories,
  positions,
  selectedCategoryId,
  selectedSubcategoryId,
  currentUserUid,
  onSelectCategory,
  onSelectSubcategory,
  onClaimRank,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'top100' | 'occupied' | 'available'>('all');
  const [page, setPage] = useState(1);
  const [reportingPosId, setReportingPosId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const activeCategory = categories.find((c) => c.id === selectedCategoryId) || categories[0];
  const categorySubs = subcategories.filter(
    (s) => s.categoryId === activeCategory?.id && s.enabled
  );
  const activeSub =
    categorySubs.find((s) => s.id === selectedSubcategoryId) ||
    categorySubs[0] ||
    subcategories[0];

  const subPositionsMap = useMemo(() => {
    const map = new Map<number, RankingPosition>();
    for (const pos of positions) {
      if (pos.subcategoryId === activeSub?.id && pos.status === 'occupied') {
        map.set(pos.rankNumber, pos);
      }
    }
    return map;
  }, [positions, activeSub?.id]);

  // Generate all 1000 positions dynamically merged with occupied Firestore records
  const allRows = useMemo(() => {
    const rows: Array<{
      rankNumber: number;
      positionId: string;
      occupied: boolean;
      currentAmount: number;
      nextMinPrice: number;
      initialMinPrice: number;
      data: RankingPosition | null;
    }> = [];

    const maxSlots = filterMode === 'top100' ? 100 : 1000;
    const q = searchQuery.trim().toLowerCase();

    for (let rank = 1; rank <= maxSlots; rank++) {
      const existing = subPositionsMap.get(rank) || null;
      const occupied = Boolean(existing);

      if (filterMode === 'occupied' && !occupied) continue;
      if (filterMode === 'available' && occupied) continue;

      if (q) {
        if (!existing) continue;
        const haystack =
          `${existing.projectName} ${existing.projectUrl} ${existing.country} ${existing.description} #${rank}`.toLowerCase();
        if (!haystack.includes(q)) continue;
      }

      const initialMinPrice = getInitialMinPrice(rank);
      rows.push({
        rankNumber: rank,
        positionId: `${activeSub?.id || 'crypto_projects'}__${rank}`,
        occupied,
        currentAmount: existing ? existing.currentAmount : 0,
        nextMinPrice: existing ? existing.nextMinPrice : initialMinPrice,
        initialMinPrice,
        data: existing,
      });
    }
    return rows;
  }, [subPositionsMap, activeSub?.id, filterMode, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(allRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = allRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUserUid || !reportingPosId || !reportReason.trim()) return;
    try {
      await submitReport(currentUserUid, reportingPosId, reportReason);
      setReportFeedback('Report submitted for moderation review.');
      setReportingPosId(null);
      setReportReason('');
    } catch (err) {
      setReportFeedback(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Category & Subcategory Selector */}
      <div className="space-y-5 border-b border-white/10 pb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#D4AF37]">
              {mode === 'categories' ? 'Category Directory' : 'Global 1,000-Slot Leaderboard'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
              {activeCategory?.name} — {activeSub?.name}
            </h1>
            <p className="text-sm text-zinc-400 max-w-2xl">
              {activeCategory?.description} Active rankings in this leaderboard:{' '}
              <span className="font-mono tabular-nums text-white">{subPositionsMap.size}</span> / 1,000.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClaimRank(activeCategory.id, activeSub.id, 1)}
            className="px-5 py-2.5 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] transition-colors cursor-pointer whitespace-nowrap self-start md:self-auto"
          >
            Claim in {activeSub?.name}
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2">
          {categories
            .filter((c) => c.enabled)
            .map((cat) => {
              const active = cat.id === activeCategory?.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#D4AF37] text-[#070709] font-semibold'
                      : 'bg-[#111216] text-zinc-300 border border-white/10 hover:border-white/25'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
        </div>

        {/* Subcategory Selector */}
        <div className="flex flex-wrap gap-2 pt-1">
          {categorySubs.map((sub) => {
            const active = sub.id === activeSub?.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  onSelectSubcategory(activeCategory.id, sub.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/15 text-white font-medium border border-[#D4AF37]/60'
                    : 'bg-[#0B0B0E] text-zinc-400 border border-white/10 hover:text-white'
                }`}
              >
                {sub.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top 3 Positions Spotlight */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {([1, 2, 3] as const).map((rank) => {
          const item = subPositionsMap.get(rank);
          const minPrice = item ? item.nextMinPrice : getInitialMinPrice(rank);
          const tierColors =
            rank === 1
              ? 'border-[#D4AF37]/50 text-[#D4AF37]'
              : rank === 2
              ? 'border-zinc-300/35 text-zinc-200'
              : 'border-amber-600/40 text-amber-500';
          return (
            <div
              key={rank}
              className={`bg-[#111216] border rounded-xl p-6 flex flex-col justify-between space-y-4 ${tierColors.split(' ')[0]}`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`font-display text-lg font-bold ${tierColors.split(' ')[1]}`}>
                    Rank #{rank}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-zinc-400">
                    {item ? `Accepted: ${item.currentAmount} USDT` : `Floor: ${minPrice} USDT`}
                  </span>
                </div>
                {item ? (
                  <>
                    <h3 className="font-display text-lg font-semibold text-white truncate">
                      {item.projectName}
                    </h3>
                    <p className="text-xs text-zinc-400 line-clamp-2">{item.description}</p>
                  </>
                ) : (
                  <>
                    <h3 className="font-display text-lg font-semibold text-zinc-300">
                      Available Slot
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Claim Rank #{rank} immediately at {minPrice} USDT.
                    </p>
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                <span className="text-xs font-mono tabular-nums text-zinc-400">
                  Min Next: {minPrice} USDT
                </span>
                <button
                  type="button"
                  onClick={() => onClaimRank(activeCategory.id, activeSub.id, rank)}
                  className="px-3.5 py-1.5 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] transition-colors cursor-pointer"
                >
                  Claim This Rank
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search company, crypto project, product, or social account..."
            className="w-full bg-[#111216] border border-white/10 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-[#111216] p-1 rounded-lg border border-white/10">
          {(
            [
              { id: 'all', label: 'All 1,000' },
              { id: 'top100', label: 'Top 100' },
              { id: 'occupied', label: 'Occupied' },
              { id: 'available', label: 'Available' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilterMode(f.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === f.id
                  ? 'bg-[#D4AF37] text-[#070709] font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {reportFeedback && (
        <div className="bg-[#111216] border border-[#D4AF37]/40 rounded-lg px-4 py-3 text-sm text-zinc-200 flex items-center justify-between">
          <span>{reportFeedback}</span>
          <button
            type="button"
            onClick={() => setReportFeedback(null)}
            className="text-xs text-zinc-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {reportingPosId && (
        <form
          onSubmit={handleReportSubmit}
          className="bg-[#111216] border border-white/15 rounded-xl p-5 space-y-3"
        >
          <p className="text-sm font-medium text-white">
            Report Entry ({reportingPosId}) for Content Moderation
          </p>
          <input
            type="text"
            required
            maxLength={300}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe prohibited content, phishing, or impersonation issue..."
            className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
          />
          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158]"
            >
              Submit Report
            </button>
            <button
              type="button"
              onClick={() => setReportingPosId(null)}
              className="px-4 py-2 text-xs text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* 1000-Slot Leaderboard Table */}
      <div className="bg-[#111216] border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs font-medium text-zinc-400 bg-[#0B0B0E]">
                <th className="py-3.5 px-4 w-24">Rank</th>
                <th className="py-3.5 px-4">Project / Company / Account</th>
                <th className="py-3.5 px-4 hidden md:table-cell">Region</th>
                <th className="py-3.5 px-4 text-right">Accepted Payment</th>
                <th className="py-3.5 px-4 text-right">Min Next Payment</th>
                <th className="py-3.5 px-4 text-right w-44">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-sm">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center text-zinc-400">
                    No ranking entries match your current search or filter.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr key={row.rankNumber} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-white">
                      #{row.rankNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      {row.data ? (
                        <div className="flex items-center gap-3 min-w-[200px]">
                          {row.data.logoUrl ? (
                            <img
                              src={row.data.logoUrl}
                              alt={row.data.projectName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-md object-cover border border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-md bg-white/5 border border-white/10 flex items-center justify-center text-xs font-mono text-[#D4AF37] shrink-0">
                              {row.data.projectName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white truncate">
                                {row.data.projectName}
                              </span>
                              {row.data.projectUrl && (
                                <a
                                  href={
                                    row.data.projectUrl.startsWith('http')
                                      ? row.data.projectUrl
                                      : `https://${row.data.projectUrl}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-zinc-500 hover:text-[#D4AF37]"
                                  aria-label={`Open ${row.data.projectName} website`}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                            <p className="text-xs text-zinc-500 truncate max-w-md">
                              {row.data.description}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-zinc-500">Available slot — unclaimed</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-400 hidden md:table-cell">
                      {row.data ? row.data.country : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                      {row.occupied ? `${row.currentAmount} USDT` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#D4AF37]">
                      {row.nextMinPrice} USDT
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {row.occupied && currentUserUid && (
                          <button
                            type="button"
                            onClick={() => setReportingPosId(row.positionId)}
                            title="Report entry"
                            className="p-1.5 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onClaimRank(activeCategory.id, activeSub.id, row.rankNumber)
                          }
                          className="px-3 py-1.5 text-xs font-semibold rounded-md bg-white/10 text-white hover:bg-[#D4AF37] hover:text-[#070709] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Claim This Rank
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3.5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400">
          <span className="font-mono tabular-nums">
            Showing {allRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, allRows.length)} of {allRows.length} positions
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1.5 rounded-md border border-white/10 disabled:opacity-40 hover:border-white/25 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="font-mono tabular-nums px-2">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1.5 rounded-md border border-white/10 disabled:opacity-40 hover:border-white/25 inline-flex items-center gap-1 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
