# AwrShop Firestore Security Specification

## 1. Data Invariants
1. Public catalog collections (`siteSettings`, `heroSlides`, `adBanners`, `categories`, `products`) are readable by all visitors on any mobile or desktop without login, and writable ONLY by verified admins (`vivibazar23@gmail.com` with `email_verified == true` or `/admins/{uid}`).
2. `siteSettings` never stores passwords, password hashes, API secrets, or GitHub tokens.
3. Every document ID must pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
4. Every string and array field has explicit size limits matching `firebase-blueprint.json`.
5. `reviews` only expose `status == 'approved'` to public visitors; pending reviews are visible only to admins.
6. Non-admin review submissions must set `status == 'pending'`, empty `reply`, and `authorUid == request.auth.uid`.
7. `orders` contain PII (`mobile`, `address`, `customerName`) and are readable strictly by the owning authenticated user (`userUid == request.auth.uid`) or admins.
8. All `updatedAt` and `createdAt` fields must equal server `request.time`.
9. Orders cannot transition out of terminal statuses (`Delivered`, `Cancelled`) unless updated by an admin.
10. `/admins/{uid}` is strictly read-only for the user matching `{uid}` and closed to all client writes.

## 2. Dirty Dozen Attack Payloads
1. Unauthenticated write to `/products/p-hack` with price `0`.
2. Verified non-admin Google user updating `/siteSettings/main` `upiId`.
3. Spoofed admin email (`vivibazar23@gmail.com`) with `email_verified: false` updating `/products/p-1`.
4. Shadow field injection: admin payload on `/products/p-1` containing extra key `isVerified: true`.
5. ID poisoning: creating `/categories/` with 300-character document ID containing spaces/symbols.
6. Public review scrape: unauthenticated `list` on `/reviews` without `status == 'approved'` constraint.
7. Review spoofing: non-admin creating `/reviews/r-x` with `status: 'approved'` and non-empty `reply`.
8. Forged authorUid: user A creating `/reviews/r-y` with `authorUid: 'user-B'`.
9. Order PII read: user A reading `/orders/ORD123` belonging to user B.
10. Order status shortcut: non-admin updating `/orders/ORD123` to `status: 'Delivered'`.
11. Timestamp forgery: creating `/orders/ORD999` with client-supplied past `createdAt`.
12. Privilege escalation: user writing `/admins/{ownUid}` to grant themselves admin rights.

## 3. Verification Checklist
All 12 payloads must evaluate to `PERMISSION_DENIED` against `firestore.rules`.
