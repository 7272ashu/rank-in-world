import React, { useCallback, useEffect, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { Bell, LogOut, Shield, Wallet } from 'lucide-react';
import { COUNTRIES } from '../constants/catalog';
import { db, signInWithGoogle, signOutUser } from '../lib/firebase';
import {
  fetchUserDashboardData,
  linkUserWallet,
  submitDispute,
  submitRefundRequest,
  updateUserProfileDetails,
} from '../lib/rankingService';
import { connectCryptoWallet, type WalletProviderName } from '../lib/walletConnect';
import type {
  AppNotification,
  NetworkId,
  PageView,
  PaymentOrder,
  RankingEntry,
  RankingHistoryItem,
  UserProfile,
  UserWallet,
} from '../types';

interface UserDashboardViewProps {
  user: UserProfile | null;
  onProfileUpdated: (updated: UserProfile) => void;
  onNavigate: (view: PageView) => void;
}

export const UserDashboardView: React.FC<UserDashboardViewProps> = ({
  user,
  onProfileUpdated,
  onNavigate,
}) => {
  const [tab, setTab] = useState<'active' | 'inactive' | 'payments' | 'notifications' | 'profile'>(
    'active'
  );
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [wallets, setWallets] = useState<UserWallet[]>([]);
  const [recentHistory, setRecentHistory] = useState<RankingHistoryItem[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [country, setCountry] = useState(user?.country || 'Global');
  const [bio, setBio] = useState(user?.bio || '');

  const [walletAddrInput, setWalletAddrInput] = useState('');
  const [walletProvider, setWalletProvider] = useState<WalletProviderName>('Phantom');

  const [disputeOrderId, setDisputeOrderId] = useState('');
  const [disputeSubject, setDisputeSubject] = useState('');
  const [disputeDetails, setDisputeDetails] = useState('');

  const [refundOrderId, setRefundOrderId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundNetwork, setRefundNetwork] = useState<NetworkId>('solana');
  const [refundAddr, setRefundAddr] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchUserDashboardData(user.uid);
      setEntries(data.entries);
      setOrders(data.orders);
      setNotifications(data.notifications);
      setWallets(data.wallets);
      setRecentHistory(data.recentHistory);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setCountry(user.country || 'Global');
      setBio(user.bio || '');
      void loadData();
    }
  }, [user, loadData]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20">
        <div className="bg-[#111216] border border-white/10 rounded-xl p-10 text-center space-y-5">
          <p className="text-xs font-mono text-[#D4AF37]">Personal Account Portal</p>
          <h1 className="font-display text-3xl font-semibold text-white">
            Sign In to Access Your Dashboard
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Manage your active rankings, inspect inactive history and who replaced your positions,
            review transaction hashes, and configure connected cryptocurrency wallets.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-3 bg-[#D4AF37] text-[#070709] text-sm font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  const activeEntries = entries.filter((e) => e.status === 'active');
  const inactiveEntries = entries.filter((e) => e.status !== 'active');

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    try {
      await updateUserProfileDetails(user.uid, { displayName, country, bio });
      onProfileUpdated({ ...user, displayName, country, bio });
      setFeedback('Profile updated.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to update profile.');
    }
  }

  async function handleLinkWallet(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    try {
      const connected = await connectCryptoWallet(walletProvider, walletAddrInput);
      const saved = await linkUserWallet(
        user.uid,
        connected.provider,
        connected.network,
        connected.address
      );
      setWallets((prev) => [saved, ...prev]);
      setWalletAddrInput('');
      setFeedback(`Linked ${saved.provider} wallet (${saved.address}).`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to link wallet.');
    }
  }

  async function handleMarkNotificationRead(notifId: string) {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
    setNotifications((prev) =>
      prev.map((n) => (n.notificationId === notifId ? { ...n, read: true } : n))
    );
  }

  async function handleCreateDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    await submitDispute(user.uid, disputeOrderId, disputeSubject, disputeDetails);
    setDisputeOrderId('');
    setDisputeSubject('');
    setDisputeDetails('');
    setFeedback('Dispute ticket submitted for administrator review.');
  }

  async function handleCreateRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    await submitRefundRequest(
      user.uid,
      refundOrderId,
      Number(refundAmount),
      refundNetwork,
      refundAddr,
      refundReason
    );
    setRefundOrderId('');
    setRefundAmount('');
    setRefundAddr('');
    setRefundReason('');
    setFeedback('Refund review request submitted.');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-[#D4AF37]">
            User Dashboard · {user.email}
          </p>
          <h1 className="font-display text-3xl font-semibold text-white">
            {user.displayName}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('claim')}
            className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer"
          >
            Claim New Rank
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="px-3.5 py-2 border border-white/15 text-zinc-300 text-xs font-medium rounded-lg hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-zinc-400">My Active Rankings</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#D4AF37]">
            {activeEntries.length}
          </p>
        </div>
        <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-zinc-400">My Inactive / Displaced</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
            {inactiveEntries.length}
          </p>
        </div>
        <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Payment Orders</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
            {orders.length}
          </p>
        </div>
        <div className="bg-[#111216] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Connected Wallets</p>
          <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
            {wallets.length}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'active', label: `Active Rankings (${activeEntries.length})` },
            { id: 'inactive', label: `Inactive & History (${inactiveEntries.length})` },
            { id: 'payments', label: `Payment History (${orders.length})` },
            { id: 'notifications', label: `Notifications (${notifications.filter((n) => !n.read).length})` },
            { id: 'profile', label: 'Profile, Wallets & Disputes' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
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
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs text-zinc-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading && <p className="text-sm text-zinc-400">Loading your records...</p>}

      {tab === 'active' && (
        <div className="bg-[#111216] border border-white/10 rounded-xl overflow-hidden">
          {activeEntries.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-zinc-400">You have no active rankings yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('claim')}
                className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg cursor-pointer"
              >
                Claim Your First Rank
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-zinc-400 bg-[#0B0B0E]">
                    <th className="py-3 px-4">Rank</th>
                    <th className="py-3 px-4">Project / Entry</th>
                    <th className="py-3 px-4">Subcategory</th>
                    <th className="py-3 px-4 text-right">Accepted Payment</th>
                    <th className="py-3 px-4">Tx Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {activeEntries.map((entry) => (
                    <tr key={entry.entryId}>
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#D4AF37]">
                        #{entry.rankNumber}
                      </td>
                      <td className="py-3.5 px-4 text-white font-medium">{entry.projectName}</td>
                      <td className="py-3.5 px-4 text-zinc-400">{entry.subcategoryId}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                        {entry.acceptedAmount} USDT
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-400 max-w-[180px] truncate">
                        {entry.txHash}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'inactive' && (
        <div className="space-y-6">
          <div className="bg-[#111216] border border-white/10 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10">
              <h2 className="font-display text-base font-semibold text-white">
                My Inactive / Displaced Rankings
              </h2>
              <p className="text-xs text-zinc-400">
                Displaced rankings are permanently deactivated and never auto-shifted to lower positions.
              </p>
            </div>
            {inactiveEntries.length === 0 ? (
              <p className="p-6 text-sm text-zinc-400">No displaced rankings recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs text-zinc-400 bg-[#0B0B0E]">
                      <th className="py-3 px-4">Original Rank</th>
                      <th className="py-3 px-4">Project</th>
                      <th className="py-3 px-4">Replaced By</th>
                      <th className="py-3 px-4">Replaced At</th>
                      <th className="py-3 px-4 text-right">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {inactiveEntries.map((entry) => (
                      <tr key={entry.entryId}>
                        <td className="py-3 px-4 font-mono text-zinc-300">#{entry.rankNumber}</td>
                        <td className="py-3 px-4 text-white">{entry.projectName}</td>
                        <td className="py-3 px-4 text-[#D4AF37]">
                          {entry.replacedByProjectName || 'Challenger'}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-zinc-400">
                          {entry.replacedAt ? new Date(entry.replacedAt).toLocaleString() : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-300">
                          {entry.acceptedAmount} USDT
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-[#111216] border border-white/10 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-white">
              Global Replacement History
            </h3>
            <div className="divide-y divide-white/10 text-xs">
              {recentHistory.slice(0, 10).map((h) => (
                <div key={h.historyId} className="py-2.5 flex flex-wrap justify-between gap-2">
                  <span className="text-zinc-300">
                    {h.newProjectName} claimed #{h.rankNumber} in {h.subcategoryId}
                    {h.previousProjectName ? ` (replaced ${h.previousProjectName})` : ''}
                  </span>
                  <span className="font-mono text-zinc-400">
                    {h.newAmount} USDT · {new Date(h.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-[#111216] border border-white/10 rounded-xl overflow-hidden">
          {orders.length === 0 ? (
            <p className="p-8 text-sm text-zinc-400">No payment orders found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-zinc-400 bg-[#0B0B0E]">
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Rank</th>
                    <th className="py-3 px-4">Network</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Snapshot Address</th>
                    <th className="py-3 px-4">Tx Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-xs">
                  {orders.map((ord) => (
                    <tr key={ord.orderId}>
                      <td className="py-3 px-4 font-mono text-zinc-300">{ord.orderId}</td>
                      <td className="py-3 px-4 font-mono text-white">#{ord.rankNumber}</td>
                      <td className="py-3 px-4 uppercase text-zinc-300">{ord.networkId}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                        {ord.amount} {ord.tokenSymbol}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#D4AF37]">{ord.status}</td>
                      <td className="py-3 px-4 font-mono text-zinc-400 max-w-[140px] truncate">
                        {ord.destinationAddress}
                      </td>
                      <td className="py-3 px-4 font-mono text-zinc-400 max-w-[140px] truncate">
                        {ord.txHash || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="bg-[#111216] border border-white/10 rounded-xl divide-y divide-white/10">
          {notifications.length === 0 ? (
            <p className="p-8 text-sm text-zinc-400">No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.notificationId}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bell className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span className="text-sm font-semibold text-white">{n.title}</span>
                    {!n.read && (
                      <span className="text-[11px] font-mono text-[#D4AF37]">· Unread</span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">{n.message}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void handleMarkNotificationRead(n.notificationId)}
                    className="px-3 py-1.5 text-xs border border-white/15 rounded-md text-zinc-300 hover:text-white cursor-pointer self-start sm:self-auto"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Profile Edit & Security */}
          <form
            onSubmit={handleSaveProfile}
            className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#D4AF37]" />
              <h2 className="font-display text-lg font-semibold text-white">
                Edit Profile & Account Security
              </h2>
            </div>
            <label className="space-y-1 block">
              <span className="text-xs text-zinc-400">Display Name</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2 text-sm text-white"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-zinc-400">Country</span>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-zinc-400">Bio</span>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2 text-sm text-white"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer"
            >
              Save Profile
            </button>
          </form>

          {/* Connected Wallets */}
          <form
            onSubmit={handleLinkWallet}
            className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#D4AF37]" />
              <h2 className="font-display text-lg font-semibold text-white">
                Connected Wallets
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={walletProvider}
                onChange={(e) => setWalletProvider(e.target.value as WalletProviderName)}
                className="bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="Phantom">Phantom</option>
                <option value="TronLink">TronLink</option>
                <option value="MetaMask">MetaMask</option>
                <option value="WalletConnect">WalletConnect</option>
              </select>
              <input
                type="text"
                value={walletAddrInput}
                onChange={(e) => setWalletAddrInput(e.target.value)}
                placeholder="Wallet address (if no extension)"
                className="sm:col-span-2 bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 cursor-pointer"
            >
              Connect & Link Wallet
            </button>

            <div className="divide-y divide-white/10 pt-2">
              {wallets.map((w) => (
                <div key={w.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="text-white font-medium">
                    {w.provider} ({w.network})
                  </span>
                  <span className="font-mono text-zinc-400 truncate max-w-[200px]">
                    {w.address}
                  </span>
                </div>
              ))}
            </div>
          </form>

          {/* Submit Dispute */}
          <form
            onSubmit={handleCreateDispute}
            className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-3"
          >
            <h2 className="font-display text-base font-semibold text-white">
              Open Payment Dispute
            </h2>
            <input
              type="text"
              required
              value={disputeOrderId}
              onChange={(e) => setDisputeOrderId(e.target.value)}
              placeholder="Order ID (e.g. ord_...)"
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white"
            />
            <input
              type="text"
              required
              value={disputeSubject}
              onChange={(e) => setDisputeSubject(e.target.value)}
              placeholder="Dispute subject"
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
            />
            <textarea
              required
              rows={2}
              value={disputeDetails}
              onChange={(e) => setDisputeDetails(e.target.value)}
              placeholder="Explain transaction or ranking discrepancy..."
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 cursor-pointer"
            >
              Submit Dispute
            </button>
          </form>

          {/* Request Erroneous Transfer Refund */}
          <form
            onSubmit={handleCreateRefund}
            className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-3"
          >
            <h2 className="font-display text-base font-semibold text-white">
              Request Erroneous Transfer Refund Review
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={refundOrderId}
                onChange={(e) => setRefundOrderId(e.target.value)}
                placeholder="Order ID"
                className="bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white"
              />
              <input
                type="number"
                required
                min={1}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder="Amount (USDT)"
                className="bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={refundNetwork}
                onChange={(e) => setRefundNetwork(e.target.value as NetworkId)}
                className="bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="solana">Solana</option>
                <option value="tron">TRON</option>
              </select>
              <input
                type="text"
                required
                value={refundAddr}
                onChange={(e) => setRefundAddr(e.target.value)}
                placeholder="Return wallet address"
                className="col-span-2 bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <input
              type="text"
              required
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Reason (e.g. Price Changed collision)"
              className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 cursor-pointer"
            >
              Submit Refund Request
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
