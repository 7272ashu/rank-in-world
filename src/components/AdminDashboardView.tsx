import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, KeyRound, Play, ShieldAlert, XCircle } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  adminAddToken,
  adminCreateCategory,
  adminCreateSubcategory,
  adminToggleNetwork,
  adminUpdatePaymentAddress,
  adminUpdateWebsiteSettings,
  bootstrapCatalogInFirestore,
  logAdminAction,
} from '../lib/rankingService';
import { runFullVerificationSuite } from '../lib/testRunner';
import type {
  AdminAuditLog,
  Category,
  DisputeRecord,
  ModerationReport,
  NetworkId,
  PaymentAddressConfig,
  PaymentOrder,
  RankingEntry,
  RankingPosition,
  RefundRecord,
  Subcategory,
  SupportedNetwork,
  SupportedToken,
  TestCaseResult,
  UserProfile,
  WebsiteSettings,
} from '../types';

interface AdminDashboardViewProps {
  user: UserProfile | null;
  isAdmin: boolean;
  categories: Category[];
  subcategories: Subcategory[];
  positions: RankingPosition[];
  paymentAddresses: PaymentAddressConfig[];
  supportedNetworks: SupportedNetwork[];
  supportedTokens: SupportedToken[];
  websiteSettings: WebsiteSettings;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  user,
  isAdmin,
  categories,
  subcategories,
  positions,
  paymentAddresses,
  supportedNetworks,
  supportedTokens,
  websiteSettings,
}) => {
  const [tab, setTab] = useState<
    'overview' | 'wallets' | 'catalog' | 'operations' | 'logs' | 'qa'
  >('overview');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [ordersList, setOrdersList] = useState<PaymentOrder[]>([]);
  const [entriesList, setEntriesList] = useState<RankingEntry[]>([]);
  const [reportsList, setReportsList] = useState<ModerationReport[]>([]);
  const [disputesList, setDisputesList] = useState<DisputeRecord[]>([]);
  const [refundsList, setRefundsList] = useState<RefundRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  // 2FA state for sensitive wallet edits
  const [twoFaUnlocked, setTwoFaUnlocked] = useState(false);
  const [twoFaSetup, setTwoFaSetup] = useState<{
    secret: string;
    otpauthUri: string;
    currentCodeForDemo: string;
  } | null>(null);
  const [twoFaCodeInput, setTwoFaCodeInput] = useState('');

  // Wallet editor state
  const solCfg = paymentAddresses.find((p) => p.networkId === 'solana');
  const tronCfg = paymentAddresses.find((p) => p.networkId === 'tron');
  const [solAddr, setSolAddr] = useState(solCfg?.address || '');
  const [solEnabled, setSolEnabled] = useState(solCfg?.enabled ?? true);
  const [tronAddr, setTronAddr] = useState(tronCfg?.address || '');
  const [tronEnabled, setTronEnabled] = useState(tronCfg?.enabled ?? true);

  // New Token form
  const [newTokenSymbol, setNewTokenSymbol] = useState('USDC');
  const [newTokenNetwork, setNewTokenNetwork] = useState('solana');
  const [newTokenContract, setNewTokenContract] = useState('');

  // New Category & Subcategory forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newSubCatId, setNewSubCatId] = useState(categories[0]?.id || 'crypto');
  const [newSubName, setNewSubName] = useState('');
  const [newSubDesc, setNewSubDesc] = useState('');

  // Website settings state
  const [demoMode, setDemoMode] = useState(websiteSettings.demoModeEnabled);
  const [expiryMinutes, setExpiryMinutes] = useState(websiteSettings.orderExpiryMinutes);

  // QA Test Runner state
  const [qaRunning, setQaRunning] = useState(false);
  const [qaResults, setQaResults] = useState<TestCaseResult[]>([]);

  useEffect(() => {
    if (solCfg) {
      setSolAddr(solCfg.address);
      setSolEnabled(solCfg.enabled);
    }
    if (tronCfg) {
      setTronAddr(tronCfg.address);
      setTronEnabled(tronCfg.enabled);
    }
  }, [solCfg, tronCfg]);

  useEffect(() => {
    setDemoMode(websiteSettings.demoModeEnabled);
    setExpiryMinutes(websiteSettings.orderExpiryMinutes);
  }, [websiteSettings]);

  const loadAdminRecords = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [uSnap, oSnap, eSnap, repSnap, dispSnap, refSnap, logSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'payment_orders'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'ranking_entries'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(50))),
        getDocs(query(collection(db, 'disputes'), orderBy('createdAt', 'desc'), limit(50))),
        getDocs(query(collection(db, 'refunds'), orderBy('createdAt', 'desc'), limit(50))),
        getDocs(query(collection(db, 'admin_audit_logs'), orderBy('createdAt', 'desc'), limit(100))),
      ]);
      setUsersList(uSnap.docs.map((d) => d.data() as UserProfile));
      setOrdersList(oSnap.docs.map((d) => d.data() as PaymentOrder));
      setEntriesList(eSnap.docs.map((d) => d.data() as RankingEntry));
      setReportsList(repSnap.docs.map((d) => d.data() as ModerationReport));
      setDisputesList(dispSnap.docs.map((d) => d.data() as DisputeRecord));
      setRefundsList(refSnap.docs.map((d) => d.data() as RefundRecord));
      setAuditLogs(logSnap.docs.map((d) => d.data() as AdminAuditLog));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to load admin records.');
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAdminRecords();
  }, [loadAdminRecords]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20">
        <div className="bg-[#111216] border border-red-500/30 rounded-xl p-8 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-red-400 mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-white">
            Administrator Access Required
          </h1>
          <p className="text-sm text-zinc-400">
            This console is strictly restricted to verified administrator accounts with role-based permissions.
          </p>
        </div>
      </div>
    );
  }

  const confirmedOrders = ordersList.filter((o) => o.status === 'Confirmed');
  const pendingOrders = ordersList.filter((o) =>
    ['Created', 'Awaiting Payment', 'Pending Confirmation', 'Under Review'].includes(o.status)
  );
  const failedOrders = ordersList.filter((o) =>
    ['Failed', 'Expired', 'Price Changed'].includes(o.status)
  );
  const totalCryptoReceived = confirmedOrders.reduce((sum, o) => sum + (o.amount || 0), 0);
  const inactiveEntriesCount = entriesList.filter((e) => e.status !== 'active').length;

  async function handleRequest2FASetup() {
    if (!user) return;
    const res = await fetch('/api/admin/2fa/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email }),
    });
    const data = await res.json();
    setTwoFaSetup(data);
  }

  async function handleVerify2FA(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/2fa/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: twoFaCodeInput }),
    });
    const data = await res.json();
    if (data.valid) {
      setTwoFaUnlocked(true);
      setFeedback('Two-factor authentication verified. Sensitive wallet editing unlocked.');
    } else {
      setFeedback(data.error || 'Invalid 2FA code.');
    }
  }

  async function handleSaveWallet(networkId: NetworkId) {
    if (!user) return;
    if (websiteSettings.requireAdmin2FA && !twoFaUnlocked) {
      setFeedback('Verify 2FA code first before changing receiving wallet addresses.');
      return;
    }
    const existing = paymentAddresses.find((p) => p.networkId === networkId);
    if (!existing) return;
    const addr = networkId === 'solana' ? solAddr.trim() : tronAddr.trim();
    const enabled = networkId === 'solana' ? solEnabled : tronEnabled;
    if (addr.length < 20) {
      setFeedback('Receiving wallet address must be a valid full public address.');
      return;
    }
    await adminUpdatePaymentAddress(user.uid, user.email, {
      ...existing,
      address: addr,
      enabled,
    });
    setFeedback(
      `${networkId.toUpperCase()} receiving wallet updated. Existing orders retain their immutable snapshot.`
    );
    void loadAdminRecords();
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !newCatName.trim()) return;
    await adminCreateCategory(user.uid, user.email, newCatName, newCatDesc);
    setNewCatName('');
    setNewCatDesc('');
    setFeedback('Category created and live immediately.');
    void loadAdminRecords();
  }

  async function handleCreateSubcategory(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !newSubName.trim()) return;
    await adminCreateSubcategory(user.uid, user.email, newSubCatId, newSubName, newSubDesc);
    setNewSubName('');
    setNewSubDesc('');
    setFeedback('Subcategory 1,000-slot leaderboard created.');
    void loadAdminRecords();
  }

  async function handleRemovePosition(pos: RankingPosition) {
    if (!user) return;
    await deleteDoc(doc(db, 'ranking_positions', pos.positionId));
    await updateDoc(doc(db, 'ranking_entries', pos.activeEntryId), {
      status: 'removed',
      updatedAt: new Date().toISOString(),
    });
    await logAdminAction(
      user.uid,
      user.email,
      'MODERATE_REMOVE_RANK',
      'ranking_positions',
      pos.positionId,
      `Removed "${pos.projectName}" from Rank #${pos.rankNumber} in ${pos.subcategoryId}.`
    );
    setFeedback(`Removed ${pos.projectName} from Rank #${pos.rankNumber}.`);
    void loadAdminRecords();
  }

  async function handleRunQaSuite() {
    if (!user) return;
    setQaRunning(true);
    setQaResults([]);
    try {
      await bootstrapCatalogInFirestore(user.uid, user.email);
      await runFullVerificationSuite(user.uid, user.email, (r) => {
        setQaResults((prev) => [...prev, r]);
      });
    } finally {
      setQaRunning(false);
      void loadAdminRecords();
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs font-mono text-[#D4AF37]">
            Owner & Administrator Console · {user.email}
          </p>
          <h1 className="font-display text-3xl font-semibold text-white mt-1">
            RANK IN WORLD Administration
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void bootstrapCatalogInFirestore(user.uid, user.email).then(() => setFeedback('Catalog & default wallet configurations synced to Firestore.'))}
          className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer self-start sm:self-auto"
        >
          Sync Platform Catalog to Firestore
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'overview', label: 'Overview & Stats' },
            { id: 'wallets', label: 'Payment Wallets & 2FA' },
            { id: 'catalog', label: 'Categories & Settings' },
            { id: 'operations', label: 'Orders, Rankings & Moderation' },
            { id: 'logs', label: `Audit Logs (${auditLogs.length})` },
            { id: 'qa', label: '15-Test Verification Suite' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#D4AF37] text-[#070709] font-semibold'
                : 'bg-[#111216] text-zinc-300 border border-white/10 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="bg-[#111216] border border-[#D4AF37]/40 rounded-lg px-4 py-3 text-sm text-zinc-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs text-zinc-400">
            Dismiss
          </button>
        </div>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Total Users</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
              {usersList.length}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Total Active Rankings</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#D4AF37]">
              {positions.length}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Confirmed Payments</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
              {confirmedOrders.length}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Total Crypto Received</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#D4AF37]">
              {totalCryptoReceived.toLocaleString()} USDT
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Pending Payments</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
              {pendingOrders.length}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Failed / Expired</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-red-400">
              {failedOrders.length}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Inactive Entries</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
              {inactiveEntriesCount}
            </p>
          </div>
          <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-zinc-400">Total Categories / Subcategories</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
              {categories.length} / {subcategories.length}
            </p>
          </div>
        </div>
      )}

      {tab === 'wallets' && (
        <div className="space-y-8">
          {/* 2FA Verification Gate */}
          <div className="bg-[#111216] border border-[#D4AF37]/40 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-[#D4AF37]" />
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Admin Two-Factor Authentication (TOTP)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Required before modifying receiving Solana or TRON wallet addresses. Private keys are never stored.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-[#D4AF37]">
                {twoFaUnlocked ? '2FA Verified' : '2FA Locked'}
              </span>
            </div>

            {!twoFaUnlocked && (
              <div className="space-y-4 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => void handleRequest2FASetup()}
                  className="px-4 py-2 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 cursor-pointer"
                >
                  Generate / Load TOTP Authenticator QR
                </button>

                {twoFaSetup && (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 bg-[#070709] border border-white/10 rounded-lg p-4">
                    <div className="bg-white p-2 rounded">
                      <QRCodeSVG value={twoFaSetup.otpauthUri} size={110} />
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <p className="text-zinc-300">
                        Scan with Google Authenticator or Authy, or use current TOTP code for preview testing:
                      </p>
                      <p className="font-mono text-[#D4AF37]">
                        Secret: {twoFaSetup.secret}
                      </p>
                      <p className="font-mono text-emerald-400">
                        Current 6-digit TOTP: {twoFaSetup.currentCodeForDemo}
                      </p>
                    </div>
                  </div>
                )}

                <form onSubmit={handleVerify2FA} className="flex flex-wrap gap-3">
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={twoFaCodeInput}
                    onChange={(e) => setTwoFaCodeInput(e.target.value)}
                    placeholder="Enter 6-digit TOTP code"
                    className="bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2 text-sm font-mono text-white w-52"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer"
                  >
                    Verify 2FA & Unlock
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Wallet Address Editors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-white">
                  Solana USDT Receiving Wallet
                </h3>
                <label className="flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={solEnabled}
                    onChange={(e) => setSolEnabled(e.target.checked)}
                    className="accent-[#D4AF37]"
                  />
                  <span>Network Enabled</span>
                </label>
              </div>
              <input
                type="text"
                value={solAddr}
                onChange={(e) => setSolAddr(e.target.value)}
                className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2.5 text-xs font-mono text-white"
              />
              <button
                type="button"
                onClick={() => void handleSaveWallet('solana')}
                className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer"
              >
                Update Solana Address
              </button>
            </div>

            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-white">
                  TRON TRC20 USDT Receiving Wallet
                </h3>
                <label className="flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={tronEnabled}
                    onChange={(e) => setTronEnabled(e.target.checked)}
                    className="accent-[#D4AF37]"
                  />
                  <span>Network Enabled</span>
                </label>
              </div>
              <input
                type="text"
                value={tronAddr}
                onChange={(e) => setTronAddr(e.target.value)}
                className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2.5 text-xs font-mono text-white"
              />
              <button
                type="button"
                onClick={() => void handleSaveWallet('tron')}
                className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer"
              >
                Update TRON Address
              </button>
            </div>
          </div>

          {/* Supported Networks & Future Tokens */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-white">
                Blockchain Network Controls
              </h3>
              <div className="divide-y divide-white/10 text-xs">
                {supportedNetworks.map((net) => (
                  <div key={net.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="text-white font-medium">{net.name}</p>
                      <p className="text-zinc-500">
                        Min confirmations: {net.minConfirmations} · {net.rpcLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void adminToggleNetwork(user.uid, user.email, net)}
                      className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                        net.enabled
                          ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                          : 'bg-zinc-900 text-zinc-400 border border-white/10'
                      }`}
                    >
                      {net.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminAddToken(user.uid, user.email, {
                  id: `${newTokenSymbol.toLowerCase()}_${newTokenNetwork}`,
                  symbol: newTokenSymbol.toUpperCase(),
                  networkId: newTokenNetwork,
                  contractAddress: newTokenContract.trim(),
                  decimals: 6,
                  enabled: true,
                });
                setNewTokenContract('');
                setFeedback(`Added token ${newTokenSymbol.toUpperCase()} to registry.`);
              }}
              className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4"
            >
              <h3 className="font-display text-base font-semibold text-white">
                Supported Tokens Registry ({supportedTokens.length})
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={newTokenSymbol}
                  onChange={(e) => setNewTokenSymbol(e.target.value)}
                  placeholder="Symbol (e.g. USDC)"
                  className="bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                />
                <select
                  value={newTokenNetwork}
                  onChange={(e) => setNewTokenNetwork(e.target.value)}
                  className="bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="solana">solana</option>
                  <option value="tron">tron</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={newTokenContract}
                onChange={(e) => setNewTokenContract(e.target.value)}
                placeholder="Official Token Contract / Mint Address"
                className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 cursor-pointer"
              >
                Add Supported Token
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateCategory}
            className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-white">
              Create New Category
            </h2>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category name (e.g. AI Agents)"
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
            />
            <textarea
              required
              rows={2}
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Category description..."
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg cursor-pointer"
            >
              Add Category
            </button>
          </form>

          <form
            onSubmit={handleCreateSubcategory}
            className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-white">
              Create Subcategory (1,000 Slots)
            </h2>
            <select
              value={newSubCatId}
              onChange={(e) => setNewSubCatId(e.target.value)}
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              placeholder="Subcategory name"
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
            />
            <textarea
              required
              rows={2}
              value={newSubDesc}
              onChange={(e) => setNewSubDesc(e.target.value)}
              placeholder="Leaderboard description..."
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg cursor-pointer"
            >
              Add Subcategory
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminUpdateWebsiteSettings(user.uid, user.email, {
                ...websiteSettings,
                demoModeEnabled: demoMode,
                orderExpiryMinutes: expiryMinutes,
              });
              setFeedback('Website operational settings updated.');
            }}
            className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-white">
              Website Settings
            </h2>
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={demoMode}
                onChange={(e) => setDemoMode(e.target.checked)}
                className="accent-[#D4AF37]"
              />
              <span>Enable Sandbox / Demo Payment Mode</span>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-zinc-400">Order Expiry Window (Minutes)</span>
              <input
                type="number"
                min={5}
                max={120}
                value={expiryMinutes}
                onChange={(e) => setExpiryMinutes(Number(e.target.value))}
                className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-sm font-mono text-white"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 cursor-pointer"
            >
              Save Settings
            </button>
          </form>
        </div>
      )}

      {tab === 'operations' && (
        <div className="space-y-6">
          {/* Active Rankings Moderation */}
          <div className="bg-[#111216] border border-white/10 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10">
              <h2 className="font-display text-base font-semibold text-white">
                Active Rankings & Content Moderation ({positions.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0B0B0E] text-zinc-400">
                    <th className="py-3 px-4">Position</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {positions.slice(0, 30).map((pos) => (
                    <tr key={pos.positionId}>
                      <td className="py-3 px-4 font-mono text-white">
                        {pos.subcategoryId} #{pos.rankNumber}
                      </td>
                      <td className="py-3 px-4 text-zinc-200">{pos.projectName}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#D4AF37]">
                        {pos.currentAmount} USDT
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleRemovePosition(pos)}
                          className="text-red-400 hover:underline cursor-pointer"
                        >
                          Remove Entry
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Incoming Orders */}
          <div className="bg-[#111216] border border-white/10 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10">
              <h2 className="font-display text-base font-semibold text-white">
                Recent Payment Orders & Blockchain Receipts ({ordersList.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0B0B0E] text-zinc-400">
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Network</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Destination Snapshot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {ordersList.slice(0, 25).map((ord) => (
                    <tr key={ord.orderId}>
                      <td className="py-3 px-4 font-mono text-zinc-300">{ord.orderId}</td>
                      <td className="py-3 px-4 text-white">{ord.projectName}</td>
                      <td className="py-3 px-4 uppercase">{ord.networkId}</td>
                      <td className="py-3 px-4 text-right font-mono text-white">
                        {ord.amount} USDT
                      </td>
                      <td className="py-3 px-4 text-[#D4AF37]">{ord.status}</td>
                      <td className="py-3 px-4 font-mono text-zinc-400 max-w-[160px] truncate">
                        {ord.destinationAddress}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Reports, Disputes, Refunds summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-[#111216] border border-white/10 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-white">
                Moderation Reports ({reportsList.length})
              </h3>
              {reportsList.slice(0, 5).map((r) => (
                <div key={r.reportId} className="text-xs border-t border-white/10 pt-2">
                  <p className="text-zinc-200">{r.positionId}</p>
                  <p className="text-zinc-500">{r.reason} · {r.status}</p>
                </div>
              ))}
            </div>
            <div className="bg-[#111216] border border-white/10 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-white">
                Disputes ({disputesList.length})
              </h3>
              {disputesList.slice(0, 5).map((d) => (
                <div key={d.disputeId} className="text-xs border-t border-white/10 pt-2">
                  <p className="text-zinc-200">{d.subject} ({d.orderId})</p>
                  <p className="text-zinc-500">{d.status}</p>
                </div>
              ))}
            </div>
            <div className="bg-[#111216] border border-white/10 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-white">
                Refund Requests ({refundsList.length})
              </h3>
              {refundsList.slice(0, 5).map((rf) => (
                <div key={rf.refundId} className="text-xs border-t border-white/10 pt-2">
                  <p className="text-zinc-200">{rf.amount} USDT ({rf.networkId})</p>
                  <p className="text-zinc-500">{rf.reason} · {rf.status}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-[#111216] border border-white/10 rounded-xl divide-y divide-white/10">
          {auditLogs.length === 0 ? (
            <p className="p-8 text-sm text-zinc-400">No admin audit logs recorded yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.logId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <p className="font-mono text-[#D4AF37]">
                    {log.action} · {log.targetType}/{log.targetId}
                  </p>
                  <p className="text-zinc-300">{log.summary}</p>
                </div>
                <div className="font-mono text-zinc-500 text-right">
                  <p>{log.adminEmail}</p>
                  <p>{new Date(log.createdAt).toLocaleString()}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'qa' && (
        <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                End-to-End Platform Verification Suite (15 Scenarios)
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Executes live atomic transactions, strict direct replacements, price-changed collision checks, duplicate txHash replay blocks, and wallet rotation snapshot isolation.
              </p>
            </div>
            <button
              type="button"
              disabled={qaRunning}
              onClick={() => void handleRunQaSuite()}
              className="px-5 py-2.5 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              {qaRunning ? 'Running 15 Tests...' : 'Run All 15 Tests'}
            </button>
          </div>

          {qaResults.length > 0 && (
            <div className="divide-y divide-white/10">
              {qaResults.map((res) => (
                <div key={res.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="flex items-start gap-2.5">
                    {res.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium text-white">
                        Test #{res.id}: {res.name}
                      </p>
                      <p className="text-zinc-400 mt-0.5">{res.detail}</p>
                    </div>
                  </div>
                  <span className="font-mono text-zinc-500 shrink-0">{res.durationMs}ms</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
