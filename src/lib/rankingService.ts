import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  DEFAULT_PAYMENT_ADDRESSES,
  DEFAULT_SUPPORTED_NETWORKS,
  DEFAULT_SUPPORTED_TOKENS,
  DEFAULT_WEBSITE_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_SUBCATEGORIES,
  getInitialMinPrice,
} from '../constants/catalog';
import type {
  AdminAuditLog,
  AppNotification,
  Category,
  DisputeRecord,
  ModerationReport,
  NetworkId,
  PaymentAddressConfig,
  PaymentMethod,
  PaymentOrder,
  RankingEntry,
  RankingHistoryItem,
  RankingPosition,
  RefundRecord,
  Subcategory,
  SupportedNetwork,
  SupportedToken,
  TestCaseResult,
  UserProfile,
  UserWallet,
  VerificationMode,
  WebsiteSettings,
} from '../types';
import { OperationType, db, handleFirestoreError } from './firebase';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function sanitizeTxHashId(txHash: string): string {
  return txHash.trim().replace(/[^a-zA-Z0-9_\-]/g, '');
}

export async function upsertUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const now = new Date().toISOString();
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid,
      email,
      displayName: displayName || email.split('@')[0] || 'Participant',
      country: 'Global',
      bio: '',
      role: 'user',
      twoFactorEnabled: false,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileDetails(
  uid: string,
  updates: { displayName: string; country: string; bio: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 100),
      country: updates.country.trim().slice(0, 80),
      bio: updates.bio.trim().slice(0, 500),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function linkUserWallet(
  ownerUid: string,
  provider: UserWallet['provider'],
  network: UserWallet['network'],
  address: string
): Promise<UserWallet> {
  const id = makeId('wal');
  const wallet: UserWallet = {
    id,
    ownerUid,
    provider,
    network,
    address: address.trim(),
    verified: true,
    createdAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'user_wallets', id), {
      ownerUid: wallet.ownerUid,
      provider: wallet.provider,
      network: wallet.network,
      address: wallet.address,
      verified: wallet.verified,
      createdAt: wallet.createdAt,
    });
    return wallet;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `user_wallets/${id}`);
  }
}

export async function bootstrapCatalogInFirestore(adminUid: string, adminEmail: string): Promise<void> {
  try {
    const existingCats = await getDocs(query(collection(db, 'categories'), limit(1)));
    const batch = writeBatch(db);
    const now = new Date().toISOString();

    if (existingCats.empty) {
      for (const cat of INITIAL_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.id), cat);
      }
      for (const sub of INITIAL_SUBCATEGORIES) {
        batch.set(doc(db, 'subcategories', sub.id), sub);
      }
    }

    const existingAddrs = await getDocs(query(collection(db, 'payment_addresses'), limit(1)));
    if (existingAddrs.empty) {
      for (const addr of DEFAULT_PAYMENT_ADDRESSES) {
        batch.set(doc(db, 'payment_addresses', addr.networkId), {
          ...addr,
          updatedByUid: adminUid,
          updatedAt: now,
        });
      }
    }

    const existingNets = await getDocs(query(collection(db, 'supported_networks'), limit(1)));
    if (existingNets.empty) {
      for (const net of DEFAULT_SUPPORTED_NETWORKS) {
        batch.set(doc(db, 'supported_networks', net.id), net);
      }
    }

    const existingTokens = await getDocs(query(collection(db, 'supported_tokens'), limit(1)));
    if (existingTokens.empty) {
      for (const tok of DEFAULT_SUPPORTED_TOKENS) {
        batch.set(doc(db, 'supported_tokens', tok.id), tok);
      }
    }

    const settingsSnap = await getDoc(doc(db, 'website_settings', 'global'));
    if (!settingsSnap.exists()) {
      batch.set(doc(db, 'website_settings', 'global'), {
        ...DEFAULT_WEBSITE_SETTINGS,
        updatedAt: now,
      });
    }

    // Ensure bootstrapped admin record exists
    const adminRef = doc(db, 'admin_users', adminUid);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists() && adminEmail.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()) {
      batch.set(adminRef, {
        uid: adminUid,
        email: adminEmail,
        role: 'super_admin',
        createdAt: now,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'catalog_bootstrap');
  }
}

export async function getPositionLiveStatus(
  subcategoryId: string,
  rankNumber: number
): Promise<{
  positionId: string;
  occupied: boolean;
  initialMinPrice: number;
  currentAmount: number;
  nextMinPrice: number;
  currentOwnerProject?: string;
  currentOwnerUid?: string;
}> {
  const positionId = `${subcategoryId}__${rankNumber}`;
  const initialMinPrice = getInitialMinPrice(rankNumber);
  try {
    const snap = await getDoc(doc(db, 'ranking_positions', positionId));
    if (!snap.exists()) {
      return {
        positionId,
        occupied: false,
        initialMinPrice,
        currentAmount: 0,
        nextMinPrice: initialMinPrice,
      };
    }
    const data = snap.data() as RankingPosition;
    return {
      positionId,
      occupied: data.status === 'occupied',
      initialMinPrice: data.initialMinPrice,
      currentAmount: data.currentAmount,
      nextMinPrice: data.nextMinPrice,
      currentOwnerProject: data.projectName,
      currentOwnerUid: data.ownerUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `ranking_positions/${positionId}`);
  }
}

export interface CreateOrderInput {
  ownerUid: string;
  categoryId: string;
  subcategoryId: string;
  rankNumber: number;
  projectName: string;
  projectUrl: string;
  country: string;
  logoUrl?: string;
  description: string;
  amount: number;
  networkId: NetworkId;
  paymentMethod: PaymentMethod;
  verificationMode: VerificationMode;
  expiryMinutes?: number;
}

export async function createPaymentOrder(input: CreateOrderInput): Promise<PaymentOrder> {
  const positionId = `${input.subcategoryId}__${input.rankNumber}`;
  const livePos = await getPositionLiveStatus(input.subcategoryId, input.rankNumber);

  if (input.amount < livePos.nextMinPrice) {
    throw new Error(
      `Payment amount (${input.amount} USDT) is below the minimum required ${livePos.nextMinPrice} USDT for Rank #${input.rankNumber}.`
    );
  }

  // Fetch live admin-configured destination wallet address (never hardcoded)
  const addrSnap = await getDoc(doc(db, 'payment_addresses', input.networkId));
  let addressConfig: PaymentAddressConfig | undefined = addrSnap.exists()
    ? (addrSnap.data() as PaymentAddressConfig)
    : DEFAULT_PAYMENT_ADDRESSES.find((d) => d.networkId === input.networkId);

  if (!addressConfig || !addressConfig.enabled) {
    throw new Error(`Network ${input.networkId.toUpperCase()} is currently disabled by administrator.`);
  }

  const now = new Date();
  const expiryMs = (input.expiryMinutes || 20) * 60_000;
  const orderId = makeId('ord');

  const order: PaymentOrder = {
    orderId,
    ownerUid: input.ownerUid,
    categoryId: input.categoryId,
    subcategoryId: input.subcategoryId,
    positionId,
    rankNumber: input.rankNumber,
    projectName: input.projectName.trim().slice(0, 120),
    projectUrl: input.projectUrl.trim().slice(0, 300),
    country: input.country.trim().slice(0, 80) || 'Global',
    logoUrl: input.logoUrl ? input.logoUrl.slice(0, 200000) : '',
    description: input.description.trim().slice(0, 400),
    expectedMinAmount: livePos.nextMinPrice,
    amount: Number(input.amount),
    tokenSymbol: addressConfig.tokenSymbol || 'USDT',
    networkId: input.networkId,
    tokenContract: addressConfig.tokenContract,
    destinationAddress: addressConfig.address,
    paymentMethod: input.paymentMethod,
    status: 'Awaiting Payment',
    txHash: '',
    failureReason: '',
    verificationMode: input.verificationMode,
    expiresAt: new Date(now.getTime() + expiryMs).toISOString(),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  try {
    await setDoc(doc(db, 'payment_orders', orderId), order);
    return order;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `payment_orders/${orderId}`);
  }
}

export interface VerifyOrderOptions {
  simulatedOutcome?: 'valid' | 'wrong_token' | 'wrong_network' | 'underpaid' | 'fake_hash';
  simulatedAmount?: number;
  simulatedTokenContract?: string;
  simulatedNetworkId?: string;
}

export async function verifyAndClaimRank(
  order: PaymentOrder,
  rawTxHash: string,
  options?: VerifyOrderOptions
): Promise<{
  order: PaymentOrder;
  entryId: string;
  replacedPrevious: boolean;
  previousProjectName?: string;
}> {
  const txHash = sanitizeTxHashId(rawTxHash);
  if (txHash.length < 8) {
    throw new Error('Transaction hash must be at least 8 valid alphanumeric characters.');
  }

  // Step 1: Verify blockchain transaction via backend verification engine
  const verifyRes = await fetch('/api/blockchain/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: order.orderId,
      txHash,
      networkId: order.networkId,
      expectedAddress: order.destinationAddress,
      expectedTokenContract: order.tokenContract,
      expectedAmount: order.amount,
      verificationMode: order.verificationMode,
      expiresAt: order.expiresAt,
      ...options,
    }),
  });

  const verifyData = (await verifyRes.json()) as {
    verified: boolean;
    status: PaymentOrder['status'];
    reason?: string;
    confirmations?: number;
    amount?: number;
  };

  if (!verifyData.verified) {
    const failedStatus = verifyData.status || 'Failed';
    await updateDoc(doc(db, 'payment_orders', order.orderId), {
      status: failedStatus,
      txHash,
      failureReason: verifyData.reason || 'Verification failed.',
      updatedAt: new Date().toISOString(),
    });
    throw new Error(verifyData.reason || 'Blockchain payment verification failed.');
  }

  // Step 2: Atomic Firestore Transaction with Strict Direct Rank Replacement + Duplicate Hash Guard
  const newEntryId = makeId('ent');
  const historyId = makeId('hist');
  const buyerNotifId = makeId('notif');
  const displacedNotifId = makeId('notif');
  const now = new Date().toISOString();

  let replacedPrevious = false;
  let previousProjectName: string | undefined;

  try {
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'payment_orders', order.orderId);
      const posRef = doc(db, 'ranking_positions', order.positionId);
      const txRef = doc(db, 'blockchain_transactions', txHash);
      const subRef = doc(db, 'subcategories', order.subcategoryId);

      // All reads MUST execute before writes
      const [orderSnap, posSnap, txSnap, subSnap] = await Promise.all([
        tx.get(orderRef),
        tx.get(posRef),
        tx.get(txRef),
        tx.get(subRef),
      ]);

      if (!orderSnap.exists()) {
        throw new Error('ORDER_NOT_FOUND: Payment order does not exist.');
      }

      const liveOrder = orderSnap.data() as PaymentOrder;
      if (liveOrder.status === 'Confirmed') {
        throw new Error('ORDER_ALREADY_CONFIRMED: This payment order has already been processed.');
      }

      if (Date.now() > new Date(liveOrder.expiresAt).getTime()) {
        throw new Error('ORDER_EXPIRED: Payment order expired before confirmation.');
      }

      if (txSnap.exists()) {
        throw new Error('DUPLICATE_TX_HASH: This transaction hash has already been processed.');
      }

      const existingPos = posSnap.exists() ? (posSnap.data() as RankingPosition) : null;
      const requiredMin = existingPos
        ? existingPos.nextMinPrice
        : getInitialMinPrice(liveOrder.rankNumber);

      if (liveOrder.amount < requiredMin) {
        throw new Error(
          `PRICE_CHANGED: Rank #${liveOrder.rankNumber} minimum price increased to ${requiredMin} USDT while your order was pending.`
        );
      }

      let oldEntrySnap = null;
      if (existingPos?.activeEntryId) {
        oldEntrySnap = await tx.get(doc(db, 'ranking_entries', existingPos.activeEntryId));
      }

      // Write 1: Lock unique transaction hash
      tx.set(txRef, {
        txHash,
        orderId: liveOrder.orderId,
        ownerUid: liveOrder.ownerUid,
        networkId: liveOrder.networkId,
        tokenContract: liveOrder.tokenContract,
        destinationAddress: liveOrder.destinationAddress,
        amount: liveOrder.amount,
        confirmations: verifyData.confirmations || 20,
        mode: liveOrder.verificationMode,
        verifiedAt: now,
      });

      // Write 2: Mark order Confirmed
      tx.update(orderRef, {
        status: 'Confirmed',
        txHash,
        failureReason: '',
        updatedAt: now,
      });

      // Write 3: Deactivate previous owner's active entry (Strict Direct Replacement)
      if (existingPos && oldEntrySnap && oldEntrySnap.exists()) {
        replacedPrevious = true;
        previousProjectName = existingPos.projectName;
        tx.update(doc(db, 'ranking_entries', existingPos.activeEntryId), {
          status: 'inactive',
          replacedByEntryId: newEntryId,
          replacedByProjectName: liveOrder.projectName,
          replacedAt: now,
          updatedAt: now,
        });
      }

      // Write 4: Create new active entry
      const newEntry: RankingEntry = {
        entryId: newEntryId,
        ownerUid: liveOrder.ownerUid,
        categoryId: liveOrder.categoryId,
        subcategoryId: liveOrder.subcategoryId,
        positionId: liveOrder.positionId,
        rankNumber: liveOrder.rankNumber,
        projectName: liveOrder.projectName,
        projectUrl: liveOrder.projectUrl || '',
        country: liveOrder.country || 'Global',
        logoUrl: liveOrder.logoUrl || '',
        description: liveOrder.description || '',
        acceptedAmount: liveOrder.amount,
        orderId: liveOrder.orderId,
        txHash,
        networkId: liveOrder.networkId,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      tx.set(doc(db, 'ranking_entries', newEntryId), newEntry);

      // Write 5: Upsert ranking position
      const nextPos: RankingPosition = {
        positionId: liveOrder.positionId,
        categoryId: liveOrder.categoryId,
        subcategoryId: liveOrder.subcategoryId,
        rankNumber: liveOrder.rankNumber,
        initialMinPrice: getInitialMinPrice(liveOrder.rankNumber),
        currentAmount: liveOrder.amount,
        nextMinPrice: liveOrder.amount + 1,
        status: 'occupied',
        activeEntryId: newEntryId,
        ownerUid: liveOrder.ownerUid,
        projectName: liveOrder.projectName,
        projectUrl: liveOrder.projectUrl || 'https://rankinworld.com',
        country: liveOrder.country || 'Global',
        logoUrl: liveOrder.logoUrl || '',
        description: liveOrder.description || 'Verified paid ranking position.',
        lastOrderId: liveOrder.orderId,
        lastTxHash: txHash,
        updatedAt: now,
      };
      tx.set(doc(db, 'ranking_positions', liveOrder.positionId), nextPos);

      // Write 6: Append permanent Ranking History
      const historyItem: RankingHistoryItem = {
        historyId,
        categoryId: liveOrder.categoryId,
        subcategoryId: liveOrder.subcategoryId,
        positionId: liveOrder.positionId,
        rankNumber: liveOrder.rankNumber,
        actionType: existingPos ? 'direct_replacement' : 'initial_claim',
        ...(existingPos
          ? {
              previousEntryId: existingPos.activeEntryId,
              previousOwnerUid: existingPos.ownerUid,
              previousProjectName: existingPos.projectName,
              previousAmount: existingPos.currentAmount,
            }
          : {}),
        newEntryId,
        newOwnerUid: liveOrder.ownerUid,
        newProjectName: liveOrder.projectName,
        newAmount: liveOrder.amount,
        orderId: liveOrder.orderId,
        txHash,
        networkId: liveOrder.networkId,
        createdAt: now,
      };
      tx.set(doc(db, 'ranking_history', historyId), historyItem);

      // Write 7: Increment subcategory activeCount if newly occupied
      if (subSnap.exists() && !existingPos) {
        const subData = subSnap.data() as Subcategory;
        tx.update(subRef, { activeCount: (subData.activeCount || 0) + 1 });
      }

      // Write 8: Buyer confirmation notification
      const buyerNotif: AppNotification = {
        notificationId: buyerNotifId,
        recipientUid: liveOrder.ownerUid,
        type: 'payment_confirmed',
        title: `Rank #${liveOrder.rankNumber} Confirmed`,
        message: `${liveOrder.projectName} is now live at Rank #${liveOrder.rankNumber} (${liveOrder.amount} USDT).`,
        categoryId: liveOrder.categoryId,
        subcategoryId: liveOrder.subcategoryId,
        rankNumber: liveOrder.rankNumber,
        read: false,
        createdAt: now,
      };
      tx.set(doc(db, 'notifications', buyerNotifId), buyerNotif);

      // Write 9: Displaced owner notification (strictly no auto-demotion or refund)
      if (existingPos && existingPos.ownerUid !== liveOrder.ownerUid) {
        const displacedNotif: AppNotification = {
          notificationId: displacedNotifId,
          recipientUid: existingPos.ownerUid,
          type: 'rank_replaced',
          title: `Rank #${liveOrder.rankNumber} Replaced`,
          message: `Your entry "${existingPos.projectName}" at Rank #${liveOrder.rankNumber} was replaced by "${liveOrder.projectName}" for ${liveOrder.amount} USDT.`,
          categoryId: liveOrder.categoryId,
          subcategoryId: liveOrder.subcategoryId,
          rankNumber: liveOrder.rankNumber,
          read: false,
          createdAt: now,
        };
        tx.set(doc(db, 'notifications', displacedNotifId), displacedNotif);
      }
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.startsWith('PRICE_CHANGED:')) {
      await updateDoc(doc(db, 'payment_orders', order.orderId), {
        status: 'Price Changed',
        txHash,
        failureReason: msg.replace('PRICE_CHANGED: ', ''),
        updatedAt: new Date().toISOString(),
      }).catch(() => undefined);
      throw new Error(msg.replace('PRICE_CHANGED: ', ''));
    }
    if (msg.startsWith('ORDER_EXPIRED:')) {
      await updateDoc(doc(db, 'payment_orders', order.orderId), {
        status: 'Expired',
        failureReason: msg.replace('ORDER_EXPIRED: ', ''),
        updatedAt: new Date().toISOString(),
      }).catch(() => undefined);
      throw new Error(msg.replace('ORDER_EXPIRED: ', ''));
    }
    if (
      msg.startsWith('DUPLICATE_TX_HASH:') ||
      msg.startsWith('ORDER_ALREADY_CONFIRMED:') ||
      msg.startsWith('ORDER_NOT_FOUND:')
    ) {
      throw new Error(msg.split(': ').slice(1).join(': '));
    }
    handleFirestoreError(error, OperationType.WRITE, `ranking_positions/${order.positionId}`);
  }

  // Step 3: Broadcast real-time WebSocket update
  fetch('/api/events/broadcast', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: replacedPrevious ? 'rank:replaced' : 'rank:claimed',
      categoryId: order.categoryId,
      subcategoryId: order.subcategoryId,
      rankNumber: order.rankNumber,
      projectName: order.projectName,
      previousProjectName,
      amount: order.amount,
    }),
  }).catch(() => undefined);

  return {
    order: { ...order, status: 'Confirmed', txHash, updatedAt: now },
    entryId: newEntryId,
    replacedPrevious,
    previousProjectName,
  };
}

// Admin operations with mandatory audit logging
export async function logAdminAction(
  adminUid: string,
  adminEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  summary: string
): Promise<void> {
  const logId = makeId('log');
  const log: AdminAuditLog = {
    logId,
    adminUid,
    adminEmail,
    action,
    targetType,
    targetId,
    summary: summary.slice(0, 400),
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'admin_audit_logs', logId), log);
}

export async function adminUpdatePaymentAddress(
  adminUid: string,
  adminEmail: string,
  config: PaymentAddressConfig
): Promise<void> {
  const now = new Date().toISOString();
  const payload: PaymentAddressConfig = {
    ...config,
    updatedByUid: adminUid,
    updatedAt: now,
  };
  await setDoc(doc(db, 'payment_addresses', config.networkId), payload);
  await logAdminAction(
    adminUid,
    adminEmail,
    'UPDATE_PAYMENT_ADDRESS',
    'payment_addresses',
    config.networkId,
    `Updated ${config.networkId.toUpperCase()} receiving address to ${config.address} (enabled=${config.enabled}).`
  );
}

export async function adminCreateCategory(
  adminUid: string,
  adminEmail: string,
  name: string,
  description: string
): Promise<Category> {
  const id = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  const category: Category = {
    id,
    name: name.trim(),
    slug: id.replace(/_/g, '-'),
    description: description.trim(),
    sortOrder: 50,
    enabled: true,
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'categories', id), category);
  await logAdminAction(
    adminUid,
    adminEmail,
    'CREATE_CATEGORY',
    'categories',
    id,
    `Created category "${category.name}".`
  );
  return category;
}

export async function adminCreateSubcategory(
  adminUid: string,
  adminEmail: string,
  categoryId: string,
  name: string,
  description: string
): Promise<Subcategory> {
  const id = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  const sub: Subcategory = {
    id,
    categoryId,
    name: name.trim(),
    slug: id.replace(/_/g, '-'),
    description: description.trim(),
    activeCount: 0,
    enabled: true,
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'subcategories', id), sub);
  await logAdminAction(
    adminUid,
    adminEmail,
    'CREATE_SUBCATEGORY',
    'subcategories',
    id,
    `Created subcategory "${sub.name}" under "${categoryId}".`
  );
  return sub;
}

export async function adminToggleNetwork(
  adminUid: string,
  adminEmail: string,
  network: SupportedNetwork
): Promise<void> {
  const updated = { ...network, enabled: !network.enabled };
  await setDoc(doc(db, 'supported_networks', network.id), updated);
  await logAdminAction(
    adminUid,
    adminEmail,
    'TOGGLE_NETWORK',
    'supported_networks',
    network.id,
    `${updated.enabled ? 'Enabled' : 'Disabled'} network ${network.name}.`
  );
}

export async function adminAddToken(
  adminUid: string,
  adminEmail: string,
  token: SupportedToken
): Promise<void> {
  await setDoc(doc(db, 'supported_tokens', token.id), token);
  await logAdminAction(
    adminUid,
    adminEmail,
    'ADD_SUPPORTED_TOKEN',
    'supported_tokens',
    token.id,
    `Added token ${token.symbol} on ${token.networkId} (${token.contractAddress}).`
  );
}

export async function adminUpdateWebsiteSettings(
  adminUid: string,
  adminEmail: string,
  settings: WebsiteSettings
): Promise<void> {
  const updated = { ...settings, updatedAt: new Date().toISOString() };
  await setDoc(doc(db, 'website_settings', 'global'), updated);
  await logAdminAction(
    adminUid,
    adminEmail,
    'UPDATE_WEBSITE_SETTINGS',
    'website_settings',
    'global',
    `Updated settings: demoMode=${updated.demoModeEnabled}, expiry=${updated.orderExpiryMinutes}m, 2FA=${updated.requireAdmin2FA}.`
  );
}

export async function submitReport(
  reporterUid: string,
  positionId: string,
  reason: string
): Promise<void> {
  const reportId = makeId('rep');
  const report: ModerationReport = {
    reportId,
    reporterUid,
    positionId,
    reason: reason.trim().slice(0, 300),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'reports', reportId), report);
}

export async function submitDispute(
  ownerUid: string,
  orderId: string,
  subject: string,
  details: string
): Promise<void> {
  const disputeId = makeId('disp');
  const dispute: DisputeRecord = {
    disputeId,
    ownerUid,
    orderId,
    subject: subject.trim().slice(0, 120),
    details: details.trim().slice(0, 500),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'disputes', disputeId), dispute);
}

export async function submitRefundRequest(
  ownerUid: string,
  orderId: string,
  amount: number,
  networkId: NetworkId,
  destinationAddress: string,
  reason: string
): Promise<void> {
  const refundId = makeId('ref');
  const refund: RefundRecord = {
    refundId,
    ownerUid,
    orderId,
    amount,
    networkId,
    destinationAddress: destinationAddress.trim().slice(0, 128),
    reason: reason.trim().slice(0, 300),
    status: 'requested',
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'refunds', refundId), refund);
}

export async function fetchUserDashboardData(uid: string) {
  const [entriesSnap, ordersSnap, notifsSnap, walletsSnap, historySnap] = await Promise.all([
    getDocs(query(collection(db, 'ranking_entries'), where('ownerUid', '==', uid), orderBy('createdAt', 'desc'), limit(50))),
    getDocs(query(collection(db, 'payment_orders'), where('ownerUid', '==', uid), orderBy('createdAt', 'desc'), limit(50))),
    getDocs(query(collection(db, 'notifications'), where('recipientUid', '==', uid), orderBy('createdAt', 'desc'), limit(50))),
    getDocs(query(collection(db, 'user_wallets'), where('ownerUid', '==', uid), limit(20))),
    getDocs(query(collection(db, 'ranking_history'), orderBy('createdAt', 'desc'), limit(30))),
  ]);

  return {
    entries: entriesSnap.docs.map((d) => d.data() as RankingEntry),
    orders: ordersSnap.docs.map((d) => d.data() as PaymentOrder),
    notifications: notifsSnap.docs.map((d) => d.data() as AppNotification),
    wallets: walletsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as UserWallet),
    recentHistory: historySnap.docs.map((d) => d.data() as RankingHistoryItem),
  };
}

export type { TestCaseResult };
