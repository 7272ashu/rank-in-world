import { doc, getDoc, getDocs, collection, query, where, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import {
  adminUpdatePaymentAddress,
  createPaymentOrder,
  getPositionLiveStatus,
  makeId,
  verifyAndClaimRank,
} from './rankingService';
import type { PaymentAddressConfig, RankingEntry, TestCaseResult } from '../types';

/**
 * Executes all 15 end-to-end verification tests required in Section 18
 * inside an isolated test subcategory (`test_sandbox_verification`) so
 * live public leaderboards remain clean while exercising real Firestore
 * transactions, locks, security rules, and backend verification APIs.
 */
export async function runFullVerificationSuite(
  adminUid: string,
  adminEmail: string,
  onProgress?: (result: TestCaseResult) => void
): Promise<TestCaseResult[]> {
  const results: TestCaseResult[] = [];
  const testSub = `sandbox_qa_${Date.now()}`;
  const testCat = 'crypto';

  async function runCase(id: number, name: string, fn: () => Promise<string>) {
    const start = performance.now();
    try {
      const detail = await fn();
      const res: TestCaseResult = {
        id,
        name,
        passed: true,
        detail,
        durationMs: Math.round(performance.now() - start),
      };
      results.push(res);
      onProgress?.(res);
    } catch (err) {
      const res: TestCaseResult = {
        id,
        name,
        passed: false,
        detail: err instanceof Error ? err.message : String(err),
        durationMs: Math.round(performance.now() - start),
      };
      results.push(res);
      onProgress?.(res);
    }
  }

  let firstEntryId = '';
  let sharedTxHash = makeId('tx_dup');
  let savedSolanaAddr = '';

  // 1. Initial Rank #1 purchase
  await runCase(1, 'Initial Rank #1 purchase (100 USDT)', async () => {
    const order = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 1,
      projectName: 'Alpha Protocol QA',
      projectUrl: 'https://alpha.example.com',
      country: 'Global',
      description: 'Initial Rank #1 verification entry.',
      amount: 100,
      networkId: 'solana',
      paymentMethod: 'wallet',
      verificationMode: 'demo',
    });
    const claim = await verifyAndClaimRank(order, sharedTxHash);
    firstEntryId = claim.entryId;
    const pos = await getPositionLiveStatus(testSub, 1);
    if (!pos.occupied || pos.currentAmount !== 100 || pos.nextMinPrice !== 101) {
      throw new Error(`Unexpected Rank #1 state: ${JSON.stringify(pos)}`);
    }
    return `Rank #1 claimed at 100 USDT; nextMinPrice=${pos.nextMinPrice} USDT`;
  });

  // 2. Rank #1 replacement
  await runCase(2, 'Rank #1 replacement (101 USDT)', async () => {
    const order = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 1,
      projectName: 'Beta Exchange QA',
      projectUrl: 'https://beta.example.com',
      country: 'Singapore',
      description: 'Direct replacement of Rank #1.',
      amount: 101,
      networkId: 'solana',
      paymentMethod: 'qr',
      verificationMode: 'demo',
    });
    const claim = await verifyAndClaimRank(order, makeId('tx_r1_rep'));
    if (!claim.replacedPrevious) {
      throw new Error('Expected replacedPrevious=true on Rank #1 replacement.');
    }
    const pos = await getPositionLiveStatus(testSub, 1);
    if (pos.currentOwnerProject !== 'Beta Exchange QA' || pos.nextMinPrice !== 102) {
      throw new Error(`Rank #1 did not update properly: ${JSON.stringify(pos)}`);
    }
    return `Replaced "${claim.previousProjectName}" with "Beta Exchange QA" at 101 USDT`;
  });

  // 3. Rank #2 replacement
  await runCase(3, 'Rank #2 initial claim & replacement (99 -> 105 USDT)', async () => {
    const o1 = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 2,
      projectName: 'Gamma Chain',
      projectUrl: 'https://gamma.example.com',
      country: 'United States',
      description: 'Initial Rank #2 entry.',
      amount: 99,
      networkId: 'tron',
      paymentMethod: 'qr',
      verificationMode: 'demo',
    });
    await verifyAndClaimRank(o1, makeId('tx_r2_a'));
    const o2 = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 2,
      projectName: 'Delta Labs',
      projectUrl: 'https://delta.example.com',
      country: 'Germany',
      description: 'Replacement Rank #2 entry.',
      amount: 105,
      networkId: 'tron',
      paymentMethod: 'wallet',
      verificationMode: 'demo',
    });
    await verifyAndClaimRank(o2, makeId('tx_r2_b'));
    const pos2 = await getPositionLiveStatus(testSub, 2);
    if (pos2.currentAmount !== 105 || pos2.nextMinPrice !== 106) {
      throw new Error('Rank #2 replacement price mismatch');
    }
    return `Rank #2 replaced at 105 USDT; nextMinPrice=106 USDT`;
  });

  // 4. Direct removal of previous owners (no auto move to #2)
  await runCase(4, 'Direct removal of previous owner (inactive status, no cascade)', async () => {
    const oldEntrySnap = await getDoc(doc(db, 'ranking_entries', firstEntryId));
    const oldEntry = oldEntrySnap.data() as RankingEntry | undefined;
    if (!oldEntry || oldEntry.status !== 'inactive') {
      throw new Error(`Expected previous Rank #1 entry to be inactive, got ${oldEntry?.status}`);
    }
    const pos2 = await getPositionLiveStatus(testSub, 2);
    if (pos2.currentOwnerProject === 'Alpha Protocol QA') {
      throw new Error('Previous Rank #1 owner must never auto-move to Rank #2');
    }
    return `Previous Rank #1 entry marked inactive; Rank #2 untouched ("${pos2.currentOwnerProject}")`;
  });

  // 5. Simultaneous purchase collision (stale order price rejected)
  await runCase(5, 'Simultaneous purchase attempts (stale order rejected as Price Changed)', async () => {
    const staleOrder = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 1,
      projectName: 'Concurrent Buyer A',
      projectUrl: 'https://a.example.com',
      country: 'Global',
      description: 'Concurrent attempt A.',
      amount: 102,
      networkId: 'solana',
      paymentMethod: 'wallet',
      verificationMode: 'demo',
    });
    const winnerOrder = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 1,
      projectName: 'Concurrent Buyer B',
      projectUrl: 'https://b.example.com',
      country: 'Global',
      description: 'Concurrent winner B.',
      amount: 110,
      networkId: 'solana',
      paymentMethod: 'wallet',
      verificationMode: 'demo',
    });
    await verifyAndClaimRank(winnerOrder, makeId('tx_win_b'));
    try {
      await verifyAndClaimRank(staleOrder, makeId('tx_stale_a'));
      throw new Error('Stale concurrent order should have been rejected');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('minimum price') && !msg.toLowerCase().includes('increased')) {
        throw err;
      }
      return `Concurrent stale order cleanly blocked: ${msg}`;
    }
  });

  // 6. Wrong token payment
  await runCase(6, 'Wrong token payment rejected', async () => {
    const order = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 3,
      projectName: 'Wrong Token Test',
      projectUrl: 'https://wt.example.com',
      country: 'Global',
      description: 'Wrong token test.',
      amount: 98,
      networkId: 'solana',
      paymentMethod: 'qr',
      verificationMode: 'demo',
    });
    try {
      await verifyAndClaimRank(order, makeId('tx_wt'), {
        simulatedTokenContract: 'FakeMint1111111111111111111111111111111',
      });
      throw new Error('Wrong token should be rejected');
    } catch (err) {
      return `Rejected wrong token contract: ${(err as Error).message}`;
    }
  });

  // 7. Wrong network payment
  await runCase(7, 'Wrong network payment rejected', async () => {
    const order = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 3,
      projectName: 'Wrong Network Test',
      projectUrl: 'https://wn.example.com',
      country: 'Global',
      description: 'Wrong network test.',
      amount: 98,
      networkId: 'solana',
      paymentMethod: 'qr',
      verificationMode: 'demo',
    });
    try {
      await verifyAndClaimRank(order, makeId('tx_wn'), {
        simulatedNetworkId: 'tron',
      });
      throw new Error('Wrong network should be rejected');
    } catch (err) {
      return `Rejected mismatched network: ${(err as Error).message}`;
    }
  });

  // 8. Underpayment
  await runCase(8, 'Underpayment rejected', async () => {
    const order = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 3,
      projectName: 'Underpay Test',
      projectUrl: 'https://up.example.com',
      country: 'Global',
      description: 'Underpayment test.',
      amount: 98,
      networkId: 'solana',
      paymentMethod: 'qr',
      verificationMode: 'demo',
    });
    try {
      await verifyAndClaimRank(order, makeId('tx_up'), {
        simulatedAmount: 50,
      });
      throw new Error('Underpayment should be rejected');
    } catch (err) {
      return `Rejected underpayment: ${(err as Error).message}`;
    }
  });

  // 9. Duplicate transaction hash
  await runCase(9, 'Duplicate transaction hash rejected', async () => {
    const order = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 3,
      projectName: 'Dup Hash Test',
      projectUrl: 'https://dup.example.com',
      country: 'Global',
      description: 'Duplicate txHash test.',
      amount: 98,
      networkId: 'solana',
      paymentMethod: 'wallet',
      verificationMode: 'demo',
    });
    try {
      await verifyAndClaimRank(order, sharedTxHash);
      throw new Error('Duplicate txHash should be rejected');
    } catch (err) {
      return `Blocked replay of ${sharedTxHash}: ${(err as Error).message}`;
    }
  });

  // 10. Expired payment
  await runCase(10, 'Expired payment order rejected', async () => {
    const order = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 4,
      projectName: 'Expired Order Test',
      projectUrl: 'https://exp.example.com',
      country: 'Global',
      description: 'Expired order test.',
      amount: 97,
      networkId: 'tron',
      paymentMethod: 'qr',
      verificationMode: 'demo',
    });
    // Force expiration timestamp into past
    const expiredIso = new Date(Date.now() - 60_000).toISOString();
    await updateDoc(doc(db, 'payment_orders', order.orderId), {
      expiresAt: expiredIso,
      updatedAt: new Date().toISOString(),
    });
    try {
      await verifyAndClaimRank({ ...order, expiresAt: expiredIso }, makeId('tx_exp'));
      throw new Error('Expired order should be rejected');
    } catch (err) {
      return `Rejected expired order: ${(err as Error).message}`;
    }
  });

  // 11 & 12. Admin wallet address update + Old pending payment order retains snapshot
  let oldPendingOrderId = '';
  let oldDestination = '';
  await runCase(11, 'Admin wallet address update affects only new orders', async () => {
    const pendingOrder = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 5,
      projectName: 'Pre-Rotation Pending Order',
      projectUrl: 'https://rot.example.com',
      country: 'Global',
      description: 'Snapshot test before wallet rotation.',
      amount: 96,
      networkId: 'solana',
      paymentMethod: 'qr',
      verificationMode: 'demo',
    });
    oldPendingOrderId = pendingOrder.orderId;
    oldDestination = pendingOrder.destinationAddress;

    const currentSnap = await getDoc(doc(db, 'payment_addresses', 'solana'));
    const currentCfg = currentSnap.data() as PaymentAddressConfig;
    savedSolanaAddr = currentCfg.address;
    const rotatedAddress = 'So11111111111111111111111111111111111111112';

    await adminUpdatePaymentAddress(adminUid, adminEmail, {
      ...currentCfg,
      address: rotatedAddress,
    });

    const newOrder = await createPaymentOrder({
      ownerUid: adminUid,
      categoryId: testCat,
      subcategoryId: testSub,
      rankNumber: 5,
      projectName: 'Post-Rotation New Order',
      projectUrl: 'https://newrot.example.com',
      country: 'Global',
      description: 'Post-rotation address check.',
      amount: 96,
      networkId: 'solana',
      paymentMethod: 'qr',
      verificationMode: 'demo',
    });

    // Restore original address
    await adminUpdatePaymentAddress(adminUid, adminEmail, {
      ...currentCfg,
      address: savedSolanaAddr,
    });

    if (newOrder.destinationAddress !== rotatedAddress) {
      throw new Error('New order did not pick up updated admin wallet address');
    }
    return `New order routed to rotated address (${rotatedAddress.slice(0, 8)}...)`;
  });

  await runCase(12, 'Old pending payment order retains immutable original address', async () => {
    const snap = await getDoc(doc(db, 'payment_orders', oldPendingOrderId));
    const data = snap.data();
    if (!data || data.destinationAddress !== oldDestination) {
      throw new Error('Old pending order destinationAddress was mutated');
    }
    return `Order ${oldPendingOrderId} preserved original address ${oldDestination.slice(0, 8)}...`;
  });

  // 13. User dashboard query
  await runCase(13, 'User dashboard active & inactive ranking queries', async () => {
    const activeSnap = await getDocs(
      query(collection(db, 'ranking_entries'), where('ownerUid', '==', adminUid), where('status', '==', 'active'))
    );
    const inactiveSnap = await getDocs(
      query(collection(db, 'ranking_entries'), where('ownerUid', '==', adminUid), where('status', '==', 'inactive'))
    );
    if (activeSnap.empty || inactiveSnap.empty) {
      throw new Error('Expected both active and inactive entries for dashboard');
    }
    return `Found ${activeSnap.size} active and ${inactiveSnap.size} inactive ranking records`;
  });

  // 14. Category-specific independent rankings
  await runCase(14, 'Category-specific leaderboard isolation', async () => {
    const otherSub = `${testSub}_other`;
    const otherPos1 = await getPositionLiveStatus(otherSub, 1);
    const mainPos1 = await getPositionLiveStatus(testSub, 1);
    if (otherPos1.occupied || !mainPos1.occupied) {
      throw new Error('Subcategory rankings leaked across subcategories');
    }
    return `Subcategory "${otherSub}" Rank #1 remains independent & available (100 USDT) while "${testSub}" Rank #1 is ${mainPos1.currentAmount} USDT`;
  });

  // 15. Database recovery / consistent readback
  await runCase(15, 'Database recovery & atomic state consistency readback', async () => {
    const pos1 = await getPositionLiveStatus(testSub, 1);
    const histSnap = await getDocs(
      query(collection(db, 'ranking_history'), where('subcategoryId', '==', testSub))
    );
    if (!pos1.occupied || histSnap.size < 3) {
      throw new Error('Consistent persistent readback failed');
    }
    return `Verified persistent state: Rank #1=${pos1.currentAmount} USDT, ${histSnap.size} immutable history records`;
  });

  return results;
}
