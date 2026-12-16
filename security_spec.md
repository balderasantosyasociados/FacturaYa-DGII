# Security Specification — FacturaYa DGII

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: All contributor records (`onboarding`, `evidences`, `invoices`) live exclusively under `/users/{userId}/...`. Only an authenticated, email-verified user whose `request.auth.uid == userId` can read, create, update, or delete their own documents.
2. **Identity Integrity**: Every document created or updated must set `ownerId == request.auth.uid`, and `ownerId` and `createdAt` are strictly immutable after creation.
3. **Temporal Integrity**: `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on updates.
4. **Schema & Bounds Enforcement**: Every string has explicit `.size()` bounds, RNC must match `^[0-9]{9,11}$`, e-NCF must match `^E[0-9]{12}$`, `items` arrays are bounded (`size() >= 1 && size() <= 25`), and no shadow/unknown keys are allowed (`hasOnly`).
5. **Immutable Issued Invoices**: Once an `ElectronicInvoice` (`e-CF`) is issued, it cannot be altered (`allow update: if false`), preserving fiscal audit integrity.

## 2. The "Dirty Dozen" Payloads (Attack Vectors Blocked)
1. Unauthenticated write to `/users/uid1/onboarding/profile` -> `PERMISSION_DENIED`.
2. Authenticated user `uid2` reading `/users/uid1/onboarding/profile` (PII leak attempt) -> `PERMISSION_DENIED`.
3. User `uid1` with `email_verified: false` creating an onboarding profile -> `PERMISSION_DENIED`.
4. Shadow field injection (`isAdmin: true` or `dgiiBypass: true`) on profile create -> `PERMISSION_DENIED`.
5. Identity spoofing (`ownerId: "uid2"`) inside `/users/uid1/evidences/ev1` -> `PERMISSION_DENIED`.
6. Oversized document ID (`> 128` chars or invalid chars `../admin`) -> `PERMISSION_DENIED`.
7. Invalid RNC format (`rnc: "ABC-123"`) -> `PERMISSION_DENIED`.
8. Client-forged `createdAt` timestamp (`createdAt: "2020-01-01"`) instead of `request.time` -> `PERMISSION_DENIED`.
9. Mutating `ownerId` or `createdAt` on profile update -> `PERMISSION_DENIED`.
10. Unbounded or invalid `items` array (`items: []` or `items.size() > 25`) on invoice creation -> `PERMISSION_DENIED`.
11. Attempting to update/tamper an already-issued e-CF invoice -> `PERMISSION_DENIED`.
12. Querying `list` on `/users/uid1/invoices` by user `uid2` -> `PERMISSION_DENIED`.
