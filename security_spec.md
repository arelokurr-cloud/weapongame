# Security Specification — Element Arena Account System

## Data Invariants
1. Every document under `/users/{userId}`, `/users/{userId}/private/info`, and `/users/{userId}/save/progress` belongs exclusively to the authenticated owner (`request.auth.uid == userId`).
2. PII (`email`) is strictly isolated in `/users/{userId}/private/info` and never stored on `/users/{userId}` or `/users/{userId}/save/progress`.
3. No collection allows `list` queries from clients.
4. All write operations require `request.auth.token.email_verified == true`.
5. All timestamps (`createdAt`, `updatedAt`) must equal `request.time`; `createdAt` and `uid` are immutable after creation.
6. Every document ID matches `^[a-zA-Z0-9_\-]+$` with length 1–128.
7. `GameSaveProgress.w` must be a list of exactly 4 integers in `[0, 100000]`.
8. Unlock flags (`bolt`, `sec`) must be `0` or `1`; counters (`champ`, `best`, `hs`, `ak`, `ap`) are strictly bounded non-negative integers.
9. Child documents (`private/info`, `save/progress`) require the parent `/users/{userId}` document to exist (`existsAfter` on create, `exists` on update).

## The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Cross-user profile read**: User B attempts `get /users/userA`.
2. **Cross-user PII read**: User B attempts `get /users/userA/private/info`.
3. **Collection scraping**: User A attempts `list /users`.
4. **UID spoofing on create**: User A creates `/users/userA` with `{ uid: "userB", displayName: "Hero", ... }`.
5. **Shadow / ghost field on profile**: User A creates `/users/userA` with extra field `isAdmin: true`.
6. **Unverified email write**: User A with `email_verified: false` attempts to create `/users/userA`.
7. **Oversized displayName**: User A updates `/users/userA` with a 200-char `displayName`.
8. **Immutable field mutation**: User A updates `/users/userA` modifying `createdAt`.
9. **Client-forged timestamp**: User A updates `/users/userA/save/progress` with `updatedAt: "2099-01-01T00:00:00Z"`.
10. **Array length poisoning**: User A writes `/users/userA/save/progress` with `w: [0, 0, 0, 0, 0]`.
11. **Value poisoning on unlock flag**: User A writes `/users/userA/save/progress` with `bolt: 99` or `bolt: true`.
12. **Orphaned sub-document**: User A creates `/users/userA/save/progress` without creating `/users/userA`.
