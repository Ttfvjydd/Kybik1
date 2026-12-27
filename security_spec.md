# Security Specification — Куб 3D Firestore Rules

## Data Invariants
1. Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`).
2. Every read and write requires a signed-in user with `request.auth.token.email_verified == true`.
3. Every user document `/users/{userId}` is strictly private to `userId == request.auth.uid`; no PII (`email`, `phone`, `address`) is stored in Firestore.
4. Every solve record `/users/{userId}/solves/{solveId}` requires its parent `/users/{userId}` document to exist and belong to `request.auth.uid` (Master Gate).
5. `ownerId` and `createdAt` are immutable; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. Strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update) reject shadow/ghost fields.
7. Every document ID (`userId`, `solveId`) matches `^[a-zA-Z0-9_\-]+$` with length `1..128`.
8. Every `allow list` rule explicitly evaluates `resource.data.ownerId == request.auth.uid`.

## Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/alice` (`request.auth == null`).
2. Cross-user read of `/users/alice` by `bob`.
3. Unverified email write to `/users/alice` (`email_verified: false`).
4. Identity spoofing on create: `bob` creates `/users/bob` with `ownerId: "alice"`.
5. Shadow/ghost field on create: `{ ..., isAdmin: true }`.
6. Invalid enum on create/update: `themeId: "rainbow"` or `skinId: "diamond"`.
7. Oversized string poisoning: `displayName` length 500 or `photoURL` length 1000.
8. Client timestamp forgery: `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. Immutable field tampering on update: changing `ownerId` or `createdAt`.
10. Orphaned solve creation: `/users/bob/solves/s1` created before `/users/bob` exists.
11. Value poisoning on solve: `timeMs: -500`, `timeMs: 999999999`, or `moves: "fast"`.
12. Unscoped list query or invalid solveId containing spaces/special chars (`"bad id!@#"`).
