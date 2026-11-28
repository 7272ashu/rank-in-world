import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { AlertTriangle, CheckCircle2, Copy, ShieldCheck, Wallet } from 'lucide-react';
import { COUNTRIES, getInitialMinPrice } from '../constants/catalog';
import { signInWithGoogle } from '../lib/firebase';
import {
  createPaymentOrder,
  getPositionLiveStatus,
  makeId,
  verifyAndClaimRank,
} from '../lib/rankingService';
import {
  connectCryptoWallet,
  detectInstalledWallets,
  type WalletProviderName,
} from '../lib/walletConnect';
import type {
  Category,
  NetworkId,
  PageView,
  PaymentAddressConfig,
  PaymentMethod,
  PaymentOrder,
  Subcategory,
  SupportedNetwork,
  UserProfile,
  VerificationMode,
  WebsiteSettings,
} from '../types';

interface ClaimRankViewProps {
  user: UserProfile | null;
  categories: Category[];
  subcategories: Subcategory[];
  paymentAddresses: PaymentAddressConfig[];
  supportedNetworks: SupportedNetwork[];
  websiteSettings: WebsiteSettings;
  initialCategoryId: string;
  initialSubcategoryId: string;
  initialRankNumber: number;
  onNavigate: (view: PageView) => void;
  onClaimSuccess: (categoryId: string, subcategoryId: string) => void;
}

export const ClaimRankView: React.FC<ClaimRankViewProps> = ({
  user,
  categories,
  subcategories,
  paymentAddresses,
  supportedNetworks,
  websiteSettings,
  initialCategoryId,
  initialSubcategoryId,
  initialRankNumber,
  onNavigate,
  onClaimSuccess,
}) => {
  const [categoryId, setCategoryId] = useState(initialCategoryId || categories[0]?.id || 'crypto');
  const [subcategoryId, setSubcategoryId] = useState(
    initialSubcategoryId || subcategories[0]?.id || 'crypto_projects'
  );
  const [rankNumber, setRankNumber] = useState<number>(initialRankNumber || 1);

  const [liveStatus, setLiveStatus] = useState<{
    occupied: boolean;
    currentAmount: number;
    nextMinPrice: number;
    currentOwnerProject?: string;
  }>({
    occupied: false,
    currentAmount: 0,
    nextMinPrice: getInitialMinPrice(initialRankNumber || 1),
  });

  const [amount, setAmount] = useState<number>(getInitialMinPrice(initialRankNumber || 1));
  const [projectName, setProjectName] = useState('');
  const [projectUrl, setProjectUrl] = useState('');
  const [country, setCountry] = useState('Global');
  const [logoUrl, setLogoUrl] = useState('');
  const [description, setDescription] = useState('');

  const [networkId, setNetworkId] = useState<NetworkId>('solana');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qr');
  const [verificationMode, setVerificationMode] = useState<VerificationMode>(
    websiteSettings.demoModeEnabled ? 'demo' : 'rpc'
  );
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [connectedWalletAddress, setConnectedWalletAddress] = useState('');
  const [walletProvider, setWalletProvider] = useState<WalletProviderName>('Phantom');
  const [manualWalletInput, setManualWalletInput] = useState('');

  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null);
  const [txHashInput, setTxHashInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    order: PaymentOrder;
    replacedPrevious: boolean;
    previousProjectName?: string;
  } | null>(null);

  const categorySubs = subcategories.filter((s) => s.categoryId === categoryId && s.enabled);
  const installedWallets = detectInstalledWallets();

  useEffect(() => {
    if (categorySubs.length > 0 && !categorySubs.some((s) => s.id === subcategoryId)) {
      setSubcategoryId(categorySubs[0].id);
    }
  }, [categoryId, categorySubs, subcategoryId]);

  useEffect(() => {
    let cancelled = false;
    async function refreshPrice() {
      const clampedRank = Math.max(1, Math.min(1000, Number(rankNumber) || 1));
      try {
        const st = await getPositionLiveStatus(subcategoryId, clampedRank);
        if (!cancelled) {
          setLiveStatus(st);
          setAmount((prev) => (prev < st.nextMinPrice ? st.nextMinPrice : prev));
        }
      } catch {
        // Ignore transient fetch issue
      }
    }
    void refreshPrice();
    return () => {
      cancelled = true;
    };
  }, [subcategoryId, rankNumber]);

  const activeAddressConfig = paymentAddresses.find((p) => p.networkId === networkId);
  const activeNetworkInfo = supportedNetworks.find((n) => n.id === networkId);

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 150_000) {
      setErrorMsg('Logo image must be under 150 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleConnectWallet(provider: WalletProviderName) {
    setErrorMsg(null);
    setWalletProvider(provider);
    try {
      const res = await connectCryptoWallet(provider, manualWalletInput);
      setConnectedWalletAddress(res.address);
      if (res.network === 'solana') setNetworkId('solana');
      if (res.network === 'tron') setNetworkId('tron');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to connect wallet.');
    }
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!user) {
      setErrorMsg('Please sign in with Google before creating a payment order.');
      return;
    }
    if (!termsAccepted) {
      setErrorMsg('Please confirm the Terms & Direct Rank Replacement policy.');
      return;
    }
    if (!projectName.trim() || !projectUrl.trim() || !description.trim()) {
      setErrorMsg('Please fill in project name, URL, and short description.');
      return;
    }
    if (amount < liveStatus.nextMinPrice) {
      setErrorMsg(`Minimum required payment for Rank #${rankNumber} is ${liveStatus.nextMinPrice} USDT.`);
      return;
    }
    if (paymentMethod === 'wallet' && !connectedWalletAddress) {
      setErrorMsg('Connect a wallet or switch to Wallet Address + QR Code payment.');
      return;
    }

    setBusy(true);
    try {
      const order = await createPaymentOrder({
        ownerUid: user.uid,
        categoryId,
        subcategoryId,
        rankNumber: Math.max(1, Math.min(1000, rankNumber)),
        projectName,
        projectUrl,
        country,
        logoUrl,
        description,
        amount,
        networkId,
        paymentMethod,
        verificationMode,
        expiryMinutes: websiteSettings.orderExpiryMinutes || 20,
      });
      setActiveOrder(order);
      setSuccessInfo(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create payment order.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyTransaction(txToVerify: string) {
    if (!activeOrder) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const result = await verifyAndClaimRank(activeOrder, txToVerify);
      setActiveOrder(result.order);
      setSuccessInfo(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  }

  function handleCopyAddress(addr: string) {
    navigator.clipboard.writeText(addr).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-white/10 pb-6 space-y-2">
        <p className="text-xs font-medium text-[#D4AF37]">Step-by-Step Rank Acquisition</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
          Claim Your Rank (#1 to #1000)
        </h1>
        <p className="text-sm text-zinc-400">
          Select your category, verify the live minimum USDT price, and settle via Solana or TRON TRC20.
        </p>
      </div>

      {!user && (
        <div className="bg-[#111216] border border-[#D4AF37]/40 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-white">Sign in required to claim a rank</p>
            <p className="text-xs text-zinc-400">
              Sign in with Google so your active rankings, payment receipts, and displacement alerts are tied to your account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-4 py-2 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer whitespace-nowrap"
          >
            Sign In with Google
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-950/50 border border-red-500/40 rounded-xl p-4 text-sm text-red-200 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successInfo ? (
        <div className="bg-[#111216] border border-emerald-500/40 rounded-xl p-8 space-y-6">
          <div className="flex items-start gap-4">
            <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
            <div className="space-y-1">
              <p className="text-xs font-mono text-emerald-400">Confirmed On-Chain</p>
              <h2 className="font-display text-2xl font-semibold text-white">
                {successInfo.order.projectName} is now Rank #{successInfo.order.rankNumber}
              </h2>
              <p className="text-sm text-zinc-400">
                {successInfo.replacedPrevious
                  ? `Direct replacement completed: "${successInfo.previousProjectName}" was removed from active status and archived.`
                  : 'Initial rank acquisition confirmed atomically.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-b border-white/10 py-4 text-xs">
            <div>
              <p className="text-zinc-500">Order ID</p>
              <p className="font-mono text-white mt-0.5">{successInfo.order.orderId}</p>
            </div>
            <div>
              <p className="text-zinc-500">Transaction Hash</p>
              <p className="font-mono text-white mt-0.5 truncate">{successInfo.order.txHash}</p>
            </div>
            <div>
              <p className="text-zinc-500">Confirmed Payment</p>
              <p className="font-mono text-[#D4AF37] font-semibold mt-0.5">
                {successInfo.order.amount} USDT ({successInfo.order.networkId.toUpperCase()})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onClaimSuccess(successInfo.order.categoryId, successInfo.order.subcategoryId)}
              className="px-5 py-2.5 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] cursor-pointer"
            >
              View Live Leaderboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-5 py-2.5 border border-white/15 text-white text-xs font-medium rounded-lg hover:border-white/30 cursor-pointer"
            >
              Go to My Dashboard
            </button>
          </div>
        </div>
      ) : activeOrder ? (
        /* Active Payment Order Execution Panel */
        <div className="bg-[#111216] border border-white/10 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="text-xs font-mono text-[#D4AF37]">
                Order Status: {activeOrder.status} · Mode: {activeOrder.verificationMode.toUpperCase()}
              </p>
              <h2 className="font-display text-2xl font-semibold text-white mt-1">
                Complete {activeOrder.amount} USDT Payment for Rank #{activeOrder.rankNumber}
              </h2>
              <p className="text-xs text-zinc-400 mt-1 font-mono">
                Order ID: {activeOrder.orderId} · Expires {new Date(activeOrder.expiresAt).toLocaleTimeString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveOrder(null)}
              className="text-xs text-zinc-400 hover:text-white underline self-start cursor-pointer"
            >
              Modify Order Details
            </button>
          </div>

          {/* Network Warning */}
          <div className="bg-amber-950/30 border border-amber-500/30 rounded-lg p-4 text-xs text-amber-200 space-y-1">
            <p className="font-semibold">
              Important Network Warning — {activeOrder.networkId === 'solana' ? 'Solana SPL USDT Only' : 'TRON TRC20 USDT Only'}
            </p>
            <p className="text-amber-200/80">
              Send exactly {activeOrder.amount} USDT using token contract{' '}
              <span className="font-mono">{activeOrder.tokenContract}</span>. Never send Solana USDT to a TRON address or vice versa.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 bg-[#070709] border border-white/10 rounded-xl p-6 flex flex-col items-center space-y-4">
              <div className="bg-white p-3 rounded-lg">
                <QRCodeSVG value={activeOrder.destinationAddress} size={172} />
              </div>
              <div className="w-full space-y-1.5 text-center">
                <p className="text-xs text-zinc-400">Immutable Snapshot Receiving Address</p>
                <p className="font-mono text-xs text-white break-all bg-[#111216] p-2.5 rounded-lg border border-white/10">
                  {activeOrder.destinationAddress}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyAddress(activeOrder.destinationAddress)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#D4AF37] hover:underline pt-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? 'Address Copied' : 'Copy Receiving Address'}
                </button>
              </div>
            </div>

            <div className="md:col-span-7 space-y-5">
              <div className="bg-[#070709] border border-white/10 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-white">
                  Verify Transaction Hash
                </h3>
                <p className="text-xs text-zinc-400">
                  After broadcasting your {activeOrder.amount} USDT transfer, paste the transaction signature/hash below for automatic verification.
                </p>
                <input
                  type="text"
                  value={txHashInput}
                  onChange={(e) => setTxHashInput(e.target.value)}
                  placeholder={
                    activeOrder.networkId === 'solana'
                      ? 'Enter Solana transaction signature...'
                      : 'Enter TRON TRC20 transaction hash...'
                  }
                  className="w-full bg-[#111216] border border-white/15 rounded-lg px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#D4AF37]"
                />
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy || !txHashInput.trim()}
                    onClick={() => void handleVerifyTransaction(txHashInput)}
                    className="px-4 py-2.5 bg-[#D4AF37] text-[#070709] text-xs font-semibold rounded-lg hover:bg-[#E5C158] disabled:opacity-40 cursor-pointer"
                  >
                    {busy ? 'Verifying On-Chain...' : 'Check & Confirm Payment'}
                  </button>

                  {activeOrder.verificationMode === 'demo' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const demoHash = makeId('tx_demo');
                        setTxHashInput(demoHash);
                        void handleVerifyTransaction(demoHash);
                      }}
                      className="px-4 py-2.5 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                    >
                      Simulate Confirmed {activeOrder.networkId.toUpperCase()} Payment
                    </button>
                  )}
                </div>
              </div>

              <div className="text-xs text-zinc-500 space-y-1">
                <p>Snapshot Amount: {activeOrder.amount} USDT (Expected min: {activeOrder.expectedMinAmount} USDT)</p>
                <p>Direct Replacement Rule: If another buyer confirms a higher price before your confirmation, your order updates to Price Changed.</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Step-by-Step Claim Submission Form */
        <form onSubmit={handleCreateOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            {/* Section 1: Position Selection */}
            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-lg font-semibold text-white">
                01. Target Leaderboard & Position
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-300">Select Category</span>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    {categories
                      .filter((c) => c.enabled)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-300">Select Subcategory</span>
                  <select
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    {categorySubs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-300">
                    Desired Rank (#1 to #1000)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={rankNumber}
                    onChange={(e) => setRankNumber(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))}
                    className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-300">
                    Your Payment Amount (USDT)
                  </span>
                  <input
                    type="number"
                    min={liveStatus.nextMinPrice}
                    step="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#D4AF37] font-semibold focus:outline-none focus:border-[#D4AF37]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/10 text-xs">
                <div>
                  <p className="text-zinc-500">Rank Status</p>
                  <p className="font-medium text-white mt-0.5">
                    {liveStatus.occupied
                      ? `Occupied by ${liveStatus.currentOwnerProject}`
                      : 'Available (Unclaimed)'}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Current Accepted Amount</p>
                  <p className="font-mono tabular-nums text-white mt-0.5">
                    {liveStatus.occupied ? `${liveStatus.currentAmount} USDT` : '0 USDT'}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Minimum Required Payment</p>
                  <p className="font-mono tabular-nums text-[#D4AF37] font-semibold mt-0.5">
                    {liveStatus.nextMinPrice} USDT
                  </p>
                </div>
              </div>
            </div>

            {/* Section 2: Project / Entity Details */}
            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-lg font-semibold text-white">
                02. Project, Company, Product, or Account Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-300">
                    Project / Company / Account Name
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. Solana Labs or @handle"
                    className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-300">
                    Website or Social Media URL
                  </span>
                  <input
                    type="url"
                    required
                    maxLength={300}
                    value={projectUrl}
                    onChange={(e) => setProjectUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-300">Country / Region</span>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-300">
                    Upload Logo / Profile Image (max 150 KB)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2 text-xs text-zinc-300 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:bg-white/10 file:text-white"
                  />
                </label>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-zinc-300">Short Description</span>
                <textarea
                  required
                  rows={3}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Concise description displayed publicly on the leaderboard..."
                  className="w-full bg-[#070709] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </label>
            </div>

            {/* Section 3: Crypto Network & Payment Method */}
            <div className="bg-[#111216] border border-white/10 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-lg font-semibold text-white">
                03. USDT Network & Payment Method
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(['solana', 'tron'] as const).map((net) => {
                  const cfg = paymentAddresses.find((p) => p.networkId === net);
                  const netMeta = supportedNetworks.find((n) => n.id === net);
                  const enabled = (cfg?.enabled ?? true) && (netMeta?.enabled ?? true);
                  const active = networkId === net;
                  return (
                    <button
                      key={net}
                      type="button"
                      disabled={!enabled}
                      onClick={() => setNetworkId(net)}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#070709] border-[#D4AF37]'
                          : 'bg-[#070709] border-white/10 hover:border-white/25'
                      } disabled:opacity-40`}
                    >
                      <p className="text-sm font-semibold text-white">
                        {net === 'solana' ? 'USDT on Solana' : 'USDT on TRON (TRC20)'}
                      </p>
                      <p className="text-xs text-zinc-400 mt-1 font-mono truncate">
                        Contract: {cfg?.tokenContract || 'Configured on server'}
                      </p>
                      <p className="text-xs text-zinc-500 mt-1">
                        {enabled ? 'Active · Finality verified' : 'Disabled by admin'}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('qr')}
                  className={`px-4 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    paymentMethod === 'qr'
                      ? 'bg-[#D4AF37] text-[#070709] border-[#D4AF37] font-semibold'
                      : 'bg-[#070709] text-zinc-300 border-white/10'
                  }`}
                >
                  Method B: Wallet Address + QR Code
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('wallet')}
                  className={`px-4 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    paymentMethod === 'wallet'
                      ? 'bg-[#D4AF37] text-[#070709] border-[#D4AF37] font-semibold'
                      : 'bg-[#070709] text-zinc-300 border-white/10'
                  }`}
                >
                  Method A: Connect Wallet
                </button>
              </div>

              {paymentMethod === 'wallet' && (
                <div className="bg-[#070709] border border-white/10 rounded-xl p-4 space-y-3">
                  <p className="text-xs text-zinc-400">
                    Connect Phantom (Solana), TronLink (TRON), MetaMask, or WalletConnect:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['Phantom', 'TronLink', 'MetaMask', 'WalletConnect'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => void handleConnectWallet(p)}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                          walletProvider === p && connectedWalletAddress
                            ? 'border-[#D4AF37] text-[#D4AF37] bg-[#111216]'
                            : 'border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>{p}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={manualWalletInput}
                      onChange={(e) => setManualWalletInput(e.target.value)}
                      placeholder="Optional sender wallet address fallback if extension is locked..."
                      className="flex-1 bg-[#111216] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  {connectedWalletAddress && (
                    <p className="text-xs font-mono text-emerald-400">
                      Connected ({walletProvider}): {connectedWalletAddress}
                    </p>
                  )}
                  <p className="text-[11px] text-zinc-500">
                    Detected browser extensions: Phantom ({installedWallets.Phantom ? 'Ready' : 'Not detected'}) · TronLink ({installedWallets.TronLink ? 'Ready' : 'Not detected'}) · MetaMask ({installedWallets.MetaMask ? 'Ready' : 'Not detected'})
                  </p>
                </div>
              )}

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-zinc-300">
                  Verification Environment
                </span>
                <select
                  value={verificationMode}
                  onChange={(e) => setVerificationMode(e.target.value as VerificationMode)}
                  className="w-full bg-[#070709] border border-white/15 rounded-lg px-3 py-2.5 text-xs font-mono text-white"
                >
                  {websiteSettings.demoModeEnabled && (
                    <option value="demo">Sandbox / Demo Payment Mode (Free End-to-End Testing)</option>
                  )}
                  <option value="devnet">Solana Devnet RPC Verification</option>
                  <option value="rpc">Live Mainnet RPC Verification (Solana / TronGrid)</option>
                </select>
              </label>
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <aside className="lg:col-span-4 bg-[#111216] border border-white/10 rounded-xl p-6 space-y-5 sticky top-24">
            <h2 className="font-display text-lg font-semibold text-white">Order Summary</h2>
            <div className="space-y-3 text-xs border-b border-white/10 pb-4">
              <div className="flex justify-between">
                <span className="text-zinc-400">Target Slot</span>
                <span className="font-mono text-white">Rank #{rankNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Token / Network</span>
                <span className="font-mono text-white">
                  USDT · {activeNetworkInfo?.name || networkId.toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Current Accepted</span>
                <span className="font-mono tabular-nums text-zinc-300">
                  {liveStatus.occupied ? `${liveStatus.currentAmount} USDT` : 'Unclaimed'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Your Payment</span>
                <span className="font-mono tabular-nums text-[#D4AF37] font-semibold">
                  {amount} USDT
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Receiving Wallet</span>
                <span className="font-mono text-zinc-300 truncate max-w-[160px]">
                  {activeAddressConfig?.address || 'Configured'}
                </span>
              </div>
            </div>

            <div className="bg-[#070709] border border-white/10 rounded-lg p-3.5 text-xs text-zinc-400 space-y-1.5">
              <div className="flex items-center gap-1.5 text-zinc-200 font-medium">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                <span>Direct Replacement Warning</span>
              </div>
              <p>
                Rankings represent paid positions. If a future participant pays more than {amount} USDT for Rank #{rankNumber}, your entry becomes inactive with no automatic refund or rank demotion.
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 accent-[#D4AF37]"
              />
              <span>
                I confirm the Terms & Conditions, Crypto Payment Policy, and Strict Direct Rank Replacement rules.
              </span>
            </label>

            <button
              type="submit"
              disabled={busy || !user}
              className="w-full py-3 bg-[#D4AF37] text-[#070709] text-sm font-semibold rounded-lg hover:bg-[#E5C158] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {busy ? 'Creating Payment Order...' : 'Pay Now'}
            </button>
          </aside>
        </form>
      )}
    </div>
  );
};
