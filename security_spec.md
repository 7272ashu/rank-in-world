# Security Specification — RANK IN WORLD

## 1. Data Invariants
1. **Strict Single-Owner Ranking Slot**: Each `ranking_positions/{positionId}` document has at most one `ownerUid` and `activeEntryId`. Replacing a rank atomically increments `currentAmount` (`incoming.currentAmount >= existing.nextMinPrice`), sets the previous `ranking_entries` record to `inactive`, and creates an immutable `ranking_history` record.
2. **Minimum Price & No-Outdated-Price Guard**: An initial claim requires `currentAmount >= initialMinPrice` (`max(1, 101 - rankNumber)`). A replacement requires `currentAmount >= existing.currentAmount + 1` (i.e. `existing.nextMinPrice`).
3. **Payment Order Immutability**: Once created, `payment_orders/{orderId}` cannot mutate `destinationAddress`, `networkId`, `tokenContract`, `amount`, `expectedMinAmount`, `orderId`, `ownerUid`, or `createdAt`. Admin updates to `payment_addresses` only affect subsequent orders.
4. **Unique Transaction Hash Anti-Replay**: `blockchain_transactions/{txHash}` uses the normalized transaction hash as the document ID and forbids `update` or `delete`, guaranteeing a transaction hash can never be processed twice.
5. **PII Isolation**: User email addresses and private profile records in `users/{userId}` are readable only by the owning user (`request.auth.uid == userId`) or verified admin (`isAdmin()`). Public leaderboards expose only project metadata and never email PII.
6. **Admin RBAC & Audit Immutability**: Admin privileges require `email_verified == true` and either membership in `admin_users/{uid}` or the bootstrapped owner email. `admin_audit_logs` and `ranking_history` are append-only (`update` and `delete` denied).

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Privilege Escalation on User Registration**: `POST /users/{uid}` with `role: "admin"` by non-admin user.
2. **Profile Role Self-Update**: `PATCH /users/{uid}` modifying `role` from `"user"` to `"admin"`.
3. **Underpayment Rank Hijack**: `PUT /ranking_positions/crypto_projects__1` with `currentAmount: 50` when `initialMinPrice == 100` or `nextMinPrice == 151`.
4. **Outdated Price Replacement**: `PUT /ranking_positions/crypto_projects__1` with `currentAmount <= existing.currentAmount`.
5. **Duplicate Transaction Hash Replay**: `POST /blockchain_transactions/{existingTxHash}` attempting to reuse an already confirmed `txHash`.
6. **Shadow Field Injection on Payment Order**: `POST /payment_orders/{orderId}` with extra unapproved field `isVerified: true` or `bypassCheck: true`.
7. **Immutable Order Address Tampering**: `PATCH /payment_orders/{orderId}` changing `destinationAddress` or `amount` after creation.
8. **Cross-User PII Read**: Authenticated user A reading `/users/{userB}` (`get` or `list`).
9. **Unauthorized Wallet Config Tampering**: Non-admin user writing `/payment_addresses/solana` to redirect platform proceeds.
10. **Audit Log Erasure**: Any user (even admin) attempting `DELETE /admin_audit_logs/{logId}` or `DELETE /ranking_history/{historyId}`.
11. **ID Poisoning**: Creating `/payment_orders/<200-char-invalid-id>` or special-character document IDs failing `isValidId()`.
12. **Unverified Email Write**: Writing `/payment_orders/{orderId}` when `request.auth.token.email_verified != true`.
