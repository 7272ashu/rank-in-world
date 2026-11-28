import React, { useState } from 'react';
import { getInitialMinPrice } from '../constants/catalog';
import type { PageView } from '../types';

interface HowItWorksProps {
  mode: 'how-it-works' | 'legal';
  onNavigate: (view: PageView) => void;
}

const POLICIES = [
  {
    id: 'terms',
    title: '01. Terms and Conditions',
    body: 'RANK IN WORLD provides paid placement slots numbered #1 through #1000 across independent category and subcategory leaderboards. Acquiring a slot grants temporary active placement until another participant confirms a higher verified USDT payment for that identical slot. All submissions must link to lawful public websites, entities, or social media profiles.',
  },
  {
    id: 'replacement',
    title: '02. Strict Direct Rank Replacement Policy',
    body: 'Each ranking slot holds strictly one active owner at any moment. When a challenger confirms a higher USDT payment for an occupied rank, the previous owner immediately becomes inactive for that position. Previous owners are never automatically moved to Rank #2 or another rank, never receive automatic refunds, and never receive transferred funds from challengers. All historical placements remain permanently recorded.',
  },
  {
    id: 'crypto',
    title: '03. Cryptocurrency Payment Policy',
    body: 'Only official USDT on Solana (SPL Mint Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB) and official USDT on TRON (TRC20 Contract TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t) are accepted. Transfers sent on unsupported networks, wrong token contracts, or below the live minimum required amount will not activate rankings. Every payment order snapshots the destination wallet address at creation time.',
  },
  {
    id: 'refund',
    title: '04. Refund & Dispute Resolution Policy',
    body: 'Confirmed ranking placements and displaced rankings are non-refundable. Manual refund review is strictly limited to verified duplicate overpayments or erroneous transfers that failed rank activation due to a simultaneous Price Changed collision. Users may file disputes directly from their User Dashboard using their Order ID and transaction hash.',
  },
  {
    id: 'prohibited',
    title: '05. Prohibited Content, AML & Geographic Restrictions',
    body: 'Submissions promoting illicit narcotics, child exploitation, terrorism financing, sanctioned entities, phishing sites, malware, or fraudulent impersonation are strictly prohibited and subject to immediate administrative removal without refund. Users are solely responsible for compliance with local digital asset and advertising regulations.',
  },
  {
    id: 'privacy',
    title: '06. Privacy Policy & Disclosure',
    body: 'Account email addresses and private wallet records are isolated to the account owner and authorized platform administrators. Public leaderboards display only the submitted project name, URL, country, description, accepted USDT amount, and transaction reference. Rankings represent paid placements and do not constitute independent quality assessment, popularity measurement, financial advice, or endorsement.',
  },
];

export const HowItWorksAndLegalView: React.FC<HowItWorksProps> = ({ mode, onNavigate }) => {
  const [simRank, setSimRank] = useState(1);
  const [simCurrentPaid, setSimCurrentPaid] = useState(150);

  const initialFloor = getInitialMinPrice(simRank);
  const nextRequired = Math.max(initialFloor, simCurrentPaid + 1);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <div className="space-y-4 border-b border-white/10 pb-8">
        <p className="text-xs font-medium text-[#D4AF37] uppercase tracking-wider">
          {mode === 'how-it-works' ? 'Platform Mechanics' : 'About & Governance'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
          {mode === 'how-it-works'
            ? 'How Direct Rank Replacement Works'
            : 'Legal Transparency & Platform Policies'}
        </h1>
        <p className="text-base text-zinc-400 max-w-2xl leading-relaxed">
          {mode === 'how-it-works'
            ? 'Every category and subcategory operates an independent 1,000-slot leaderboard with transparent descending initial prices and atomic blockchain settlement.'
            : 'RANK IN WORLD (rankinworld.com) is a transparent paid-ranking directory. Review our binding rules covering payments, replacements, prohibited content, and disclosures.'}
        </p>
      </div>

      {mode === 'how-it-works' && (
        <>
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-2">
              <p className="text-xs font-mono text-[#D4AF37]">01. Initial Pricing Floor</p>
              <h2 className="font-display text-lg font-semibold text-white">Descending #1 to #1000</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Rank #1 starts at 100 USDT, Rank #2 at 99 USDT, Rank #3 at 98 USDT, descending down to 1 USDT for #100 through #1000.
              </p>
            </div>
            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-2">
              <p className="text-xs font-mono text-[#D4AF37]">02. Direct Replacement</p>
              <h2 className="font-display text-lg font-semibold text-white">Pay Higher to Claim</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                To claim an occupied slot, pay at least 1 USDT above the current accepted amount. The previous owner is immediately deactivated and recorded in history.
              </p>
            </div>
            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-2">
              <p className="text-xs font-mono text-[#D4AF37]">03. Atomic Lock & Finality</p>
              <h2 className="font-display text-lg font-semibold text-white">Zero Double-Claims</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Database transactions verify the latest price, unique transaction hash, exact token contract, and destination address before activating any rank.
              </p>
            </div>
          </section>

          <section className="bg-[#111216] border border-white/10 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-white">
                  Interactive Rank Price Simulator
                </h2>
                <p className="text-sm text-zinc-400">
                  Test how initial minimum prices and competitive replacement prices work from #1 to #1000.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('claim')}
                className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] transition-colors shrink-0 cursor-pointer"
              >
                Claim a Rank Now
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <label className="space-y-2 block">
                <span className="text-xs font-medium text-zinc-300">
                  Target Rank Position (#1 to #1000)
                </span>
                <input
                  type="range"
                  min={1}
                  max={1000}
                  value={simRank}
                  onChange={(e) => setSimRank(Number(e.target.value))}
                  className="w-full accent-[#D4AF37]"
                />
                <div className="flex justify-between text-xs font-mono tabular-nums text-zinc-400">
                  <span>Selected: #{simRank}</span>
                  <span>Initial Floor: {initialFloor} USDT</span>
                </div>
              </label>

              <label className="space-y-2 block">
                <span className="text-xs font-medium text-zinc-300">
                  Simulated Current Accepted Payment (USDT)
                </span>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={simCurrentPaid}
                  onChange={(e) => setSimCurrentPaid(Math.max(0, Number(e.target.value)))}
                  className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/10">
              <div>
                <p className="text-xs text-zinc-500">Initial Minimum Floor</p>
                <p className="text-lg font-mono tabular-nums font-semibold text-white">
                  {initialFloor} USDT
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Current Accepted Amount</p>
                <p className="text-lg font-mono tabular-nums font-semibold text-zinc-300">
                  {simCurrentPaid > 0 ? `${simCurrentPaid} USDT` : 'Unclaimed'}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Next Minimum Required</p>
                <p className="text-lg font-mono tabular-nums font-semibold text-[#D4AF37]">
                  {simCurrentPaid > 0 ? nextRequired : initialFloor} USDT
                </p>
              </div>
            </div>
          </section>
        </>
      )}

      <section className="space-y-6">
        <h2 className="font-display text-2xl font-semibold text-white">
          Platform Policies & Legal Disclosures
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {POLICIES.map((p) => (
            <article
              key={p.id}
              className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-2.5"
            >
              <h3 className="font-display text-base font-semibold text-white">{p.title}</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{p.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
