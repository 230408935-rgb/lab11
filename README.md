# Assignment 11 – Multi-user Reading List

This project extends Assignment 10 with registration, bcrypt password hashing, JWT authentication, user ownership, role authorization and a React session.

## Requirements and configuration

- Node.js current LTS, Docker Compose and MongoDB image `mongo:8`.
- Copy `server/.env.example` to `server/.env`. Set a random `JWT_SECRET` of at least 32 characters. Configure `SEED_PASSWORD`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` for the seed scripts.
- Copy `client/.env.example` to `client/.env`.
- Never commit `.env`, `node_modules`, real credentials or tokens.

Generate a secret locally with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (this one-off shell command uses Node's require in the command-line snippet only; application source uses ES modules).

## Install and run

```bash
docker compose up -d
cd server && npm install
cp .env.example .env
npm run seed
npm run dev
```

In another terminal:

```bash
cd client && npm install
cp .env.example .env
npm run dev
```

Server: `http://localhost:3000`; Vite client: `http://localhost:5173`; MongoDB: `127.0.0.1:27017`.

`npm run seed` recreates two regular users, one admin, four authors and eight books. All seeded accounts use the password configured by `SEED_PASSWORD`. To create or replace the administrator separately, set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then run `cd server && npm run seed-admin`.

## Middleware order

1. `cors`: registered first so OPTIONS preflight is answered without a token.
2. `express.json()`: parses JSON before routes.
3. Request logger: records method, URL, status and elapsed time after response finish; it never logs bodies or authorization headers.
4. Public registration and login routes: deliberately before protected prefixes.
5. `requireAuth` on `/api/me`, `/api/books` and `/api/authors`: validates Bearer JWT, loads the user and assigns `req.user`.
6. `requireRole('admin')` on author PATCH/DELETE: runs after authentication and returns 403 for a non-admin.
7. `validateId`: checks route ObjectIds before database lookup, returning 400 for malformed IDs.
8. `/api` 404 fallback, malformed JSON handler, database-error translator, then final four-argument 500 handler.

All book reads, updates, deletes, counts and statistics include the authenticated user's `owner`. A foreign user's book therefore appears as 404. The owner is always set by the server; request-body `owner` is ignored. Authors are shared, and deletion checks books across all owners.

## Password and token design

Passwords are hashed with bcrypt cost 12. bcrypt processes at most 72 bytes, not 72 JavaScript characters, so the API checks `Buffer.byteLength(password, 'utf8') <= 72`. Passwords and hashes are never returned or logged; `passwordHash` is excluded from normal Mongoose queries and the shared JSON transform removes it as defense in depth. Registration always sets role `user`, ignoring submitted role fields.

JWTs use HS256, carry only `sub` and `role` as application claims, and expire after `JWT_EXPIRES_IN` (default `1h`). Verification pins `algorithms: ['HS256']`. `JWT_SECRET` must be at least 32 characters before the server listens. The client stores only token and public user in localStorage and attaches the token in the Authorization header. This is convenient but an XSS flaw could read localStorage; an httpOnly cookie prevents JavaScript reading the token but introduces CSRF considerations and cookie/SameSite configuration.

## API summary

- Public: `POST /api/auth/register`, `POST /api/auth/login`.
- Authenticated: `GET /api/me`, all `/api/books` endpoints, `GET/POST /api/authors`, `GET /api/stats`.
- Admin only: `PATCH/DELETE /api/authors/:id`.
- 401 means missing/invalid/expired authentication; 403 means authenticated but role is insufficient; 404 hides whether a book belongs to someone else.

## Testing evidence – complete after running locally

Do not submit invented outputs. Paste real `curl --include` output from your own running server for at least 14 cases required by the assignment. Include status line, headers and body. Use two separate users and the seeded admin. Suggested coverage:

1. Register normal user (201; no passwordHash).
2. Register with extra `role: "admin"` (201; role remains user).
3. Duplicate email (409).
4. Invalid email (400).
5. Password shorter than 8 characters (400).
6. Successful login (200; save token in a shell variable, do not paste a real token into GitHub).
7. Wrong password (401, generic body and WWW-Authenticate).
8. Unknown email (same 401 body/header as wrong password).
9. `GET /api/me` with token (200).
10. `GET /api/me` without token (401).
11. Tampered token (401; alter one payload character without resigning).
12. Expired token (401; temporarily use a very short JWT_EXPIRES_IN such as `1s`, log in, wait, retry).
13. Access a book ID owned by the other user (404).
14. Create a book while including a forged `owner` in body; response owner must be the logged-in user.
15. Normal user attempts author deletion (403); admin attempts it (204 if unused, otherwise 409 because books still reference it).
16. Call `/api/stats` using each of the two user tokens and show different totals.

Example commands (replace values with IDs/tokens from your own run):

```bash
curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"reader@example.com","password":"reading123"}'
curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"reader@example.com","password":"reading123"}'
curl --include http://localhost:3000/api/me -H "Authorization: Bearer $TOKEN"
```

### MongoDB evidence

Run `docker compose exec mongo mongosh readinglist` and execute:

```javascript
db.users.findOne()
db.books.findOne()
```

Explain from your output: users contain email, bcrypt `passwordHash`, role and timestamps, but never a plaintext password; the API's JSON transform omits the hash. Book documents store `owner` and `author` as ObjectId references, not embedded user/author objects. Do not publish real hashes or private user information in a public repository.

### Browser preflight evidence

Open DevTools → Network, perform a logged-in book request, and locate the OPTIONS request sent before the GET/POST/PATCH/DELETE carrying Authorization. Record the request's `Access-Control-Request-Headers: authorization` and response's `Access-Control-Allow-Origin`, `Access-Control-Allow-Headers` (including Authorization), and allowed methods. Attach your screenshot or write your actual observed headers here.

## Reasoning questions – write your own experimental observations

1. **Order:** Moving CORS after authentication makes the browser's OPTIONS preflight hit authentication first; it can receive 401 and omit the CORS permission headers, so the browser blocks the actual request. Record the exact console message and first failed request you observe.
2. **Hashing:** bcrypt is deliberately slow and salted, making large-scale guessing expensive; SHA-256 is designed to be fast and is unsuitable alone for password storage. Measure cost 10 and 14 on your machine and record elapsed times; cost 14 should take substantially longer.
3. **Tampering:** Changing the role claim invalidates the signature, so `jwt.verify` rejects the token. `jwt.decode` only parses claims and does not authenticate the signature, so it must never authorize a request.
4. **Status codes:** Missing or invalid token → 401; signed-in normal user deleting an author → 403; a book ID not owned by the caller → 404. The alternatives would misrepresent authentication, permission or resource visibility.
5. **Login messages:** Both unknown email and wrong password return the same 401 message and header. A timing gap can still reveal information, which is why this implementation performs a bcrypt comparison against a dummy hash for unknown users; measure repeated requests and report your results.
6. **Logout:** Client logout removes the token from localStorage but does not revoke an already issued stateless JWT; the old token remains valid until expiry. Immediate revocation would need a server-side denylist/token version or short-lived access tokens with a refresh-token strategy.
7. **Token storage:** The token is stored in localStorage with the public user object; XSS can read it. An httpOnly cookie is inaccessible to page JavaScript but requires CSRF defenses and correct SameSite/secure cookie handling.

## Self-study notes

- **72-byte limit:** bcrypt truncates input beyond 72 bytes; UTF-8 characters can use multiple bytes, so the server measures bytes rather than string length.
- **Dummy hash:** unknown-user login still runs bcrypt compare to reduce obvious timing differences; it does not guarantee perfectly constant timing.
- **Random secret:** Node's `crypto.randomBytes(32).toString('hex')` creates 256 bits of random secret material.
- **JWT verification:** `jwt.verify` checks signature and expiry; `TokenExpiredError` and `JsonWebTokenError` are client-token failures. The algorithm allow-list prevents accepting another algorithm.
- **WWW-Authenticate:** HTTP authentication challenge header; a 401 response should indicate the expected authentication scheme, here Bearer.
- **Expired token test:** issue a token with a short expiry, wait beyond it, then request `/api/me` and observe 401.
- **Refresh tokens:** longer-lived credentials can obtain new short-lived access tokens; this assignment intentionally does not implement them.

## Git workflow

Before starting, in the Assignment 10 repository tag and push its final commit: `git tag assignment10-final && git push origin assignment10-final`. Continue in that repository and make at least 15 meaningful commits after the tag, spread across actual development sessions. Do not fabricate commit dates or create artificial commits solely to meet the count. Example milestones: add User model; add password validation; implement registration; implement login/JWT; add auth middleware; add role middleware; scope books by owner; change unique index; add per-user stats; add seed users; add admin seed; add request helper; add AuthContext; add login/register pages; add protected routing; finish README evidence.

## Challenges

Replace this section with the problems you actually encountered and how you solved them.
#   l a b 1 1  
 