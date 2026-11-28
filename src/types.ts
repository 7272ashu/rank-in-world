export type NetworkId = 'solana' | 'tron';
export type PaymentMethod = 'wallet' | 'qr';
export type VerificationMode = 'rpc' | 'devnet' | 'demo';

export type OrderStatus =
  | 'Created'
  | 'Awaiting Payment'
  | 'Pending Confirmation'
  | 'Confirmed'
  | 'Failed'
  | 'Expired'
  | 'Price Changed'
  | 'Under Review';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  country?: string;
  bio?: string;
  role: 'user' | 'admin';
  twoFactorEnabled?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface UserWallet {
  id: string;
  ownerUid: string;
  provider: 'Phantom' | 'MetaMask' | 'WalletConnect' | 'TronLink';
  network: 'solana' | 'tron' | 'evm';
  address: string;
  verified: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  enabled: boolean;
  createdAt: string;
}

export interface Subcategory {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  activeCount: number;
  enabled: boolean;
  createdAt: string;
}

export interface RankingPosition {
  positionId: string;
  categoryId: string;
  subcategoryId: string;
  rankNumber: number;
  initialMinPrice: number;
  currentAmount: number;
  nextMinPrice: number;
  status: 'occupied' | 'available';
  activeEntryId: string;
  ownerUid: string;
  projectName: string;
  projectUrl: string;
  country: string;
  logoUrl?: string;
  description: string;
  lastOrderId: string;
  lastTxHash: string;
  updatedAt: string;
}

export interface RankingEntry {
  entryId: string;
  ownerUid: string;
  categoryId: string;
  subcategoryId: string;
  positionId: string;
  rankNumber: number;
  projectName: string;
  projectUrl: string;
  country: string;
  logoUrl?: string;
  description: string;
  acceptedAmount: number;
  orderId: string;
  txHash: string;
  networkId: NetworkId;
  status: 'active' | 'inactive' | 'removed';
  replacedByEntryId?: string;
  replacedByProjectName?: string;
  replacedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RankingHistoryItem {
  historyId: string;
  categoryId: string;
  subcategoryId: string;
  positionId: string;
  rankNumber: number;
  actionType: 'initial_claim' | 'direct_replacement';
  previousEntryId?: string;
  previousOwnerUid?: string;
  previousProjectName?: string;
  previousAmount?: number;
  newEntryId: string;
  newOwnerUid: string;
  newProjectName: string;
  newAmount: number;
  orderId: string;
  txHash: string;
  networkId: NetworkId;
  createdAt: string;
}

export interface PaymentOrder {
  orderId: string;
  ownerUid: string;
  categoryId: string;
  subcategoryId: string;
  positionId: string;
  rankNumber: number;
  projectName: string;
  projectUrl?: string;
  country?: string;
  logoUrl?: string;
  description?: string;
  expectedMinAmount: number;
  amount: number;
  tokenSymbol: string;
  networkId: NetworkId;
  tokenContract: string;
  destinationAddress: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  txHash?: string;
  failureReason?: string;
  verificationMode: VerificationMode;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface BlockchainTransaction {
  txHash: string;
  orderId: string;
  ownerUid: string;
  networkId: NetworkId;
  tokenContract: string;
  destinationAddress: string;
  amount: number;
  confirmations: number;
  mode: VerificationMode;
  verifiedAt: string;
}

export interface PaymentAddressConfig {
  networkId: NetworkId;
  networkName: string;
  address: string;
  tokenSymbol: string;
  tokenContract: string;
  enabled: boolean;
  updatedByUid?: string;
  updatedAt: string;
}

export interface SupportedNetwork {
  id: string;
  name: string;
  chainType: 'solana' | 'tron' | 'evm';
  rpcLabel?: string;
  minConfirmations: number;
  enabled: boolean;
}

export interface SupportedToken {
  id: string;
  symbol: string;
  networkId: string;
  contractAddress: string;
  decimals: number;
  enabled: boolean;
}

export interface AppNotification {
  notificationId: string;
  recipientUid: string;
  type: 'payment_confirmed' | 'rank_replaced' | 'dispute_update' | 'system';
  title: string;
  message: string;
  categoryId?: string;
  subcategoryId?: string;
  rankNumber?: number;
  read: boolean;
  createdAt: string;
}

export interface AdminAuditLog {
  logId: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface ModerationReport {
  reportId: string;
  reporterUid: string;
  positionId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed' | 'removed';
  createdAt: string;
}

export interface DisputeRecord {
  disputeId: string;
  ownerUid: string;
  orderId: string;
  subject: string;
  details: string;
  status: 'open' | 'investigating' | 'resolved' | 'rejected';
  resolutionNote?: string;
  createdAt: string;
}

export interface RefundRecord {
  refundId: string;
  ownerUid: string;
  orderId: string;
  amount: number;
  networkId: NetworkId;
  destinationAddress?: string;
  reason: string;
  status: 'requested' | 'approved' | 'processed' | 'denied';
  txHash?: string;
  createdAt: string;
}

export interface WebsiteSettings {
  id: string;
  demoModeEnabled: boolean;
  maintenanceMode: boolean;
  orderExpiryMinutes: number;
  requireAdmin2FA: boolean;
  updatedAt: string;
}

export type PageView =
  | 'home'
  | 'categories'
  | 'leaderboard'
  | 'claim'
  | 'dashboard'
  | 'admin'
  | 'how-it-works'
  | 'legal';

export interface LiveFeedEvent {
  id: string;
  type: string;
  categoryId?: string;
  subcategoryId?: string;
  rankNumber?: number;
  projectName?: string;
  previousProjectName?: string;
  amount?: number;
  timestamp: string;
}

export interface TestCaseResult {
  id: number;
  name: string;
  passed: boolean;
  detail: string;
  durationMs: number;
}
