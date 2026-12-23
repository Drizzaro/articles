# Pixelo India — Firestore Security Specification

## 1. Data Invariants
1. Public readers may only read documents in `/articles` where `status == 'published'`. Draft articles are readable only by verified administrators.
2. Only verified administrators (`request.auth.token.email_verified == true` and either matching the bootstrapped owner email or listed in `/admins/{uid}`) may create, update, or delete `/articles`, `/categories`, `/brands`, `/redirects`, `/media`, and `/settings`.
3. Public contact submissions (`/contacts/{contactId}`) and newsletter subscriptions (`/subscribers/{subscriberId}`) are strictly write-only for non-admins. PII (emails, phone numbers, messages) can only be read, updated, or deleted by verified administrators.
4. Every document ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
5. Every string and array enforces explicit `.size()` bounds. No arbitrary extra shadow fields are allowed on create (`keys().hasAll(...) && keys().hasOnly(...)`).
6. Timestamps (`createdAt`, `updatedAt`, `submittedAt`, `subscribedAt`) must equal server `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/list of `/articles` without `status == 'published'` -> PERMISSION_DENIED.
2. Unauthenticated `create` on `/articles` -> PERMISSION_DENIED.
3. Non-admin signed-in user trying to `create` an entry in `/admins/{uid}` (self-promotion) -> PERMISSION_DENIED.
4. Signed-in user with `email_verified: false` spoofing the owner email on `/settings/public` update -> PERMISSION_DENIED.
5. Public user trying to `get` or `list` `/contacts` (PII scraping) -> PERMISSION_DENIED.
6. Public user trying to `get` or `list` `/subscribers` (email scraping) -> PERMISSION_DENIED.
7. Public contact submission setting `status: 'resolved'` or `read: true` on create -> PERMISSION_DENIED.
8. Public contact submission injecting ghost field `isAdmin: true` -> PERMISSION_DENIED.
9. Article document with oversized `title` (>220 chars) or `tags` list (>10 items) -> PERMISSION_DENIED.
10. Article document with client-forged `createdAt` not matching `request.time` -> PERMISSION_DENIED.
11. Admin update changing immutable `ownerUid` or `createdAt` -> PERMISSION_DENIED.
12. Document ID containing invalid characters or >128 chars -> PERMISSION_DENIED.
