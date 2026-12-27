# BillMate AI Security Specification

## 1. Data Invariants
1. Every business workspace record (`customers`, `products`, `invoices`, `payments`, `expenses`, `reminders`, `notificationLogs`, `usageRecords`, `auditLogs`, `supportTickets`) MUST contain a valid `businessId` referencing an existing `businesses/{businessId}` document.
2. Users may ONLY read or mutate records inside a `businessId` where they are the workspace `ownerId` or hold an active membership document at `businessMembers/{businessId}_{uid}`.
3. PII (`users/{userId}` containing email/photo) is strictly readable only by the profile owner or a verified platform admin (`email_verified == true` and trusted admin roster/email).
4. Platform admin access (`isAdmin()`) requires `request.auth.token.email_verified == true` matching either `admins/{uid}` or the runtime admin email `itachivideo2030@gmail.com`. Client SDKs cannot write to `/admins/{userId}`.
5. `auditLogs` are append-only: clients can `create` logs scoped to their own `actorUid` and authorized `businessId`, and cannot `update` or `delete` them.
6. Client SDKs cannot forge `source: 'razorpay_verified'` on payments. Manual entries must use `source: 'manual'`.
7. Cancelled or paid invoices cannot regress arbitrarily via unauthorized updates; paid status adjustments require authorized workspace ownership/membership and server timestamps (`request.time`).
8. All timestamps (`createdAt`, `updatedAt`) MUST equal `request.time`. All document IDs MUST match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
9. Every `allow list` query evaluates `resource.data` against `request.auth.uid` or membership rather than trusting client-side filtering.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-Tenant Invoice Read/Write**: Authenticated user B attempts to create an invoice with `businessId` owned by user A.
2. **Identity Spoofing on User Create**: User A writes `/users/userA` with `uid: "userB"` or extra shadow field `isAdmin: true`.
3. **Spoofed Razorpay Payment**: User A creates a payment with `source: "razorpay_verified"` and `status: "verified"` directly from the browser SDK.
4. **Shadow Field Injection on Customer**: User A creates a customer with an undeclared field `creditOverride: 999999`.
5. **Poisoned Document ID**: User A calls `setDoc` on `/customers/<150-char-invalid-id!@#>`.
6. **Unverified Admin Email Spoof**: Caller with `email: "itachivideo2030@gmail.com"` and `email_verified: false` tries to read `/users` or update `/planConfigs/pro`.
7. **Audit Log Tampering**: User A attempts to `update` or `delete` an existing `/auditLogs/{logId}` entry.
8. **Forged Timestamp**: User A creates an invoice with client-controlled `createdAt` in the past instead of `serverTimestamp()`.
9. **Immutable Owner Change**: User A updates an existing invoice attempting to change `ownerId` or `businessId`.
10. **PII Leak on User Profile**: User B attempts to `get` `/users/userA`.
11. **Role Self-Escalation**: Staff member attempts to update `/businessMembers/{biz}_{staff}` to `role: "owner"`.
12. **Unbounded Array Attack**: User A creates an invoice with `items` containing 80 line items (exceeding max 50).

## 3. Red Team Audit Notes
- All `allow update` rules wrap the entire expression with `isValid[Entity](incoming())`.
- `hasOnly` and `hasAll` key checks prevent shadow fields on `create`.
- `affectedKeys().hasOnly(...)` restricts every action-based `update`.
- `list` rules enforce `resource.data.ownerId == request.auth.uid || isBusinessMember(resource.data.businessId)` or `isAdmin()`.
- Note: Full Razorpay webhook verification and server-authoritative paid subscription updates execute on Express server routes using HMAC-SHA256 verification.
