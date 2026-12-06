# Sahulat: services platform (MERN + Socket.IO)

FemHack 2026, task MWAD-F (Final). Customers book home / health / tutoring services, providers work jobs in real time, admins run the marketplace. Every sensitive action is checked on the backend by role and ownership.

## Declaration of AI tools
AI coding assistant used: **Claude (Anthropic)** helped generate the first version of the code. I reviewed, ran and can explain every part. *(Edit this section to describe exactly what you did yourself.)*

## Architecture
```mermaid
flowchart LR
  subgraph Browser
    UI[React + Vite + Tailwind<br/>Redux, Axios, RHF]
  end
  UI -- REST /api (JWT) --> API[Express API]
  UI -- WebSocket (JWT) --> IO[Socket.IO]
  API --- MW[Middleware: protect, allow role, ownership]
  API --> DB[(MongoDB Atlas)]
  IO --> DB
  API -- emits events --> IO
  API -- server-side uploads --> IK[ImageKit]
```
Hosting: client on **Vercel**, API + Socket.IO on **Render** (Vercel serverless cannot hold WebSocket connections), DB on MongoDB Atlas.

## Core tasks and where they live
| Task | Implementation |
|---|---|
| 1. Auth + RBAC | `server/src/routes/auth.js`, `middleware/auth.js` (`protect`, `allow`). bcrypt (12 rounds), JWT. Admin sign-up needs `ADMIN_INVITE_CODE`. Ownership checked in `routes/bookings.js` (`canView`) |
| 2. Provider management | `routes/providers.js` (Multer memory storage, JPG/PNG/WebP/PDF, 5 MB, ImageKit), admin verify/reject in `routes/admin.js`. Verified badge in UI |
| 3. Booking lifecycle | `routes/bookings.js`. One-hour slots run daily from 9:00 AM to 9:00 PM Pakistan time, with one active booking per service/slot; cancellation releases the slot. Tracking no. `SH-2026-0001` via atomic counter. Status flow in `config/constants.js` (`FLOW`). History is append-only: only `$push`, model hooks reject any edit |
| 4. Real-time | `sockets/index.js` (JWT handshake, private room per user and role). Events: `new-job`, `status-update`, `booking-updated`, `notification`, and `admin-dashboard-update`. Booking requests, status changes, payments, registrations, and provider reviews notify the relevant users; admin analytics refresh on dashboard events and every 60 seconds |
| 5. Wallet payment | `routes/payments.js`. `Idempotency-Key` header + unique index. Atomic balance debit. Partial unique index = one live payment per booking. Receipt page `/receipt/:id` |
| 6. Admin dashboard | `routes/admin.js` (aggregations, 14-day booking/revenue trends, filters, search) + `client/src/pages/Admin*.jsx`. Colorful charts show booking status, category, area, revenue, and users; updates stream to admins as marketplace activity changes |

Stretch goals done: **QR on receipt + public tracking page** (`/track/:trackingNo`, limited info), filtered **CSV/PDF booking reports**, and completed-booking provider reviews with aggregated ratings.
Not done: availability calendar.

## Run locally
Needs Node 18+ and a MongoDB (Atlas free tier or local).
```bash
# API
cd server
cp .env.example .env     # fill MONGO_URI, JWT_SECRET, ADMIN_INVITE_CODE
npm install
npm run seed             # creates demo users, services, bookings
npm run dev              # http://localhost:5000

# Client (new terminal)
cd client
cp .env.example .env     # VITE_API_URL=http://localhost:5000
npm install
npm run dev              # http://localhost:5173
```
Image uploads use ImageKit when `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, and `IMAGEKIT_URL_ENDPOINT` are set in the server `.env`. Cloudinary remains a fallback; without either provider, files are saved locally to `server/uploads/`.

Customers can attach up to three photos to a booking. Customers and providers can set a profile photo; providers can upload verification documents. Admins can add/edit service listings and upload service images.

## Seeded users (synthetic data)
| Role | Email | Password |
|---|---|---|
| Admin | admin@sahulat.pk | Admin@1234 |
| Customer | ayesha@sahulat.pk | Test@1234 (wallet Rs 10,000) |
| Customer | sara@sahulat.pk | Test@1234 (wallet Rs 5,000) |
| Provider (verified, Home Services) | bilal@sahulat.pk | Test@1234 |
| Provider (verified, Health) | hina@sahulat.pk | Test@1234 |
| Provider (pending, Tutoring) | usman@sahulat.pk | Test@1234 |

## Demo script (2 browsers)
1. Browser A: log in as **ayesha**. Browser B: log in as **bilal**.
2. A books "Plumber visit". B gets a live alert and notification (bell badge).
3. B: Accept job, then I'm on the way, Start work. A sees every status change live.
4. A: Pay from wallet. Click pay twice quickly or retry: no double charge. Open the receipt (QR).
5. B: Mark completed. Admin: dashboard numbers update, filter bookings, export CSV.
6. Register a new provider, upload a document, admin verifies it, provider now sees open jobs.

## Deploy
**Database:** MongoDB Atlas, Network Access allow `0.0.0.0/0`, copy the connection string.

**API on Render** (Web Service): Root `server`, Build `npm install`, Start `node server.js`. Env: `MONGO_URI`, `JWT_SECRET`, `ADMIN_INVITE_CODE`, `CLIENT_URL` (the Vercel URL, no trailing slash), `PUBLIC_URL` (the Render URL), `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT` (or `CLOUDINARY_*` as a fallback). Keep the ImageKit private key on the server only. Run `npm run seed` once from your laptop with the production `MONGO_URI`. Free tier sleeps: open the URL before the demo.

**Client on Vercel**: Root `client`, Framework Vite, env `VITE_API_URL=https://<your-api>.onrender.com`. `client/vercel.json` rewrites all routes to `index.html` so refresh works on React Router pages. After the first deploy, put the Vercel URL into Render's `CLIENT_URL` and redeploy.

## Security notes
- Passwords hashed with bcrypt; JWT verified on every protected route and on every socket handshake.
- Role (`allow`) and ownership (`canView`, `customer`/`provider` filters) are enforced on the server; the React route guards are only for UX.
- Request fields are coerced to strings (`str()`) to block NoSQL operator injection; helmet, CORS allow-list, rate limit on auth routes, upload type/size limits, CSV formula-injection guard.
- No secrets in the repo: `.env` is git-ignored, only `.env.example` is committed.

## Known issues / honest limits
- Uploaded photos and documents use public ImageKit/Cloudinary/local URLs (not signed), so anyone with the link can open them. Avoid uploading highly sensitive material.
- Wallet and revenue are simulated. No real payment gateway.
- Wallet debit and payment record are two separate writes (no multi-document transaction), so a crash between them could leave a pending payment. A production version should use a MongoDB transaction (needs a replica set; Atlas has one).
- A provider who cancels an accepted job cancels the booking (it is not re-opened to other providers).
- Automated tests are not included; the Postman collection in `postman/` is the API test aid.
