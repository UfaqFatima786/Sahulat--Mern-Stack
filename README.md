# Sahulat: local services platform (MERN)

Customers book home / health / tutoring services, providers manage jobs, and admins run the marketplace. Every sensitive action is checked on the backend by role and ownership.

## Declaration of AI tools
AI coding tools were used during development. Generated code was reviewed and tested.

## Architecture
```mermaid
flowchart LR
  subgraph Browser
    UI[React + Vite + Tailwind<br/>Redux, Axios, RHF]
  end
  UI -- REST /api (JWT) --> API[Express API]
  UI -- Polling for updates --> API
  API --- MW[Middleware: protect, allow role, ownership]
  API --> DB[(MongoDB Atlas)]
  API -- server-side uploads --> IK[ImageKit]
```
Hosting: separate client and server projects on **Vercel**, with MongoDB Atlas and ImageKit. The API runs as a Vercel serverless function; the client polls for updates because serverless functions cannot keep Socket.IO connections open.

## Core tasks and where they live
| Task | Implementation |
|---|---|
| 1. Auth + RBAC | `server/src/routes/auth.js`, `middleware/auth.js` (`protect`, `allow`). bcrypt (12 rounds), JWT. Admin sign-up needs `ADMIN_INVITE_CODE`. Ownership checked in `routes/bookings.js` (`canView`) |
| 2. Provider management | `routes/providers.js` (Multer memory storage, JPG/PNG/WebP/PDF, up to 1 MB per file for Vercel request limits, ImageKit), admin verify/reject in `routes/admin.js`. Verified badge in UI |
| 3. Booking lifecycle | `routes/bookings.js`. One-hour slots run daily from 9:00 AM to 9:00 PM Pakistan time, with one active booking per service/slot; cancellation releases the slot. Tracking no. `SH-2026-0001` via atomic counter. Status flow in `config/constants.js` (`FLOW`). History is append-only: only `$push`, model hooks reject any edit |
| 4. Updates and notifications | Notifications are stored in MongoDB. Client polling refreshes notifications every 30 seconds, booking details every 12 seconds, provider jobs every 15 seconds, and admin analytics every 60 seconds |
| 5. Wallet payment | `routes/payments.js`. `Idempotency-Key` header + unique index. Atomic balance debit. Partial unique index = one live payment per booking. Receipt page `/receipt/:id` |
| 6. Admin dashboard | `routes/admin.js` (aggregations, 14-day booking/revenue trends, filters, search) + `client/src/pages/Admin*.jsx`. Colorful charts show booking status, category, area, revenue, and users; data refreshes every 60 seconds |

Stretch goals done: **QR on receipt + public tracking page** (`/track/:trackingNo`, limited info), filtered **CSV/PDF booking reports**, and completed-booking provider reviews with aggregated ratings.
Not done: availability calendar.

## Run locally
Needs Node.js 22.x and a MongoDB (Atlas free tier or local).
```bash
cd server
copy .env.example .env   # fill MONGO_URI, JWT_SECRET, ADMIN_INVITE_CODE
npm install
npm run seed
node server.js           # http://localhost:5000

# Client (new terminal)
cd client
copy .env.example .env   # set VITE_API_URL=http://localhost:5000
npm install
npm run dev              # http://localhost:5173
```
For local development, uploads use ImageKit when `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, and `IMAGEKIT_URL_ENDPOINT` are set, Cloudinary as a fallback, and local disk otherwise. Production Vercel deployments require ImageKit or Cloudinary; Vercel function storage is temporary.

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
3. B: Accept job, then I'm on the way, Start work. A sees status changes on the next poll.
4. A: Pay from wallet. Click pay twice quickly or retry: no double charge. Open the receipt (QR).
5. B: Mark completed. Admin: dashboard numbers update, filter bookings, export CSV.
6. Register a new provider, upload a document, admin verifies it, provider now sees open jobs.

## Deploy both projects on Vercel

The client and API are two separate Vercel projects in this repository. Use Node.js **22.x** for both. Deploy the API first, then set the client API URL and deploy the frontend.

### 1. Prepare MongoDB Atlas and ImageKit

- Create an Atlas database user and database, then copy its `mongodb+srv://` connection string. Atlas must allow connections from Vercel serverless functions; Vercel Hobby does not provide fixed outbound IPs. Use Vercel static egress if available, or allow `0.0.0.0/0` in Atlas Network Access with a strong, database-scoped password.
- Keep your ImageKit credentials ready. Uploads require `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, and `IMAGEKIT_URL_ENDPOINT`. The private key belongs only in the server project's Vercel environment variables.
- Configure and deploy the server before relying on the client. Never commit `.env` files or paste secrets into source code.

### 2. Deploy the API as a Vercel project

Create a Vercel project from this repository and set **Root Directory** to `server` (leave “Include files outside the root directory” off). Use the Express framework preset, Node.js 22.x, and the default npm install command. Vercel serves the Express app exported from `app.js` as one serverless function; `vercel.json` sets its maximum duration. The health endpoint is `/api/health`.

Add these **server project** environment variables for Production (and Preview if you use previews):

| Variable | Value |
|---|---|
| `MONGO_URI` | Atlas connection string |
| `JWT_SECRET` | Long, randomly generated secret |
| `ADMIN_INVITE_CODE` | Private code for admin registration |
| `CLIENT_URL` | Exact client Vercel production URL, e.g. `https://your-client.vercel.app` (no trailing slash). Separate multiple allowed client origins with commas |
| `IMAGEKIT_PUBLIC_KEY` | ImageKit public key |
| `IMAGEKIT_PRIVATE_KEY` | ImageKit private key |
| `IMAGEKIT_URL_ENDPOINT` | ImageKit URL endpoint |

Deploy, then confirm `https://<server-project>.vercel.app/api/health` returns `{"ok":true,...}`; this endpoint connects to Atlas, so it also checks database readiness. Configure `CLIENT_URL` with the exact production client URL (and any preview URLs you intend to use), then redeploy the API.

### 3. Deploy the client as a separate Vercel project

Create another Vercel project from the same repository and set **Root Directory** to `client`. Select the Vite preset, Node.js 22.x, and default build settings (`npm run build`, output directory `dist`). Add this **client project** environment variable:

| Variable | Value |
|---|---|
| `VITE_API_URL` | API project origin, e.g. `https://your-api-project.vercel.app` (no `/api` suffix and no trailing slash) |

Deploy or redeploy after setting the variable. `client/vercel.json` rewrites React Router routes to `index.html`, so refreshing nested client pages works.

### Vercel deployment notes

- Socket.IO has been replaced with authenticated API polling: notifications refresh every 30 seconds, provider jobs every 15 seconds, booking details every 12 seconds, and admin charts every 60 seconds. Updates are not instant.
- Vercel limits function request payloads. Uploads are limited to **1 MB per file**, with at most three files per request; this keeps multi-file requests below the platform payload limit. Production uploads require ImageKit or Cloudinary.
- For local API development, run `node server.js` in `server`; Vercel uses `app.js` to export the same Express app.
- `npm run seed` deletes existing users, providers, services, bookings, payments, and notifications before reseeding. Run it only against a fresh database or when intentionally wiping that data.

## Security notes
- Passwords are hashed with bcrypt; JWT is verified on every protected route.
- Role (`allow`) and ownership (`canView`, `customer`/`provider` filters) are enforced on the server; the React route guards are only for UX.
- Request fields are coerced to strings (`str()`) to block NoSQL operator injection; helmet, CORS allow-list, rate limit on auth routes, upload type/size limits, CSV formula-injection guard.
- No secrets in the repo: `.env` is git-ignored, only `.env.example` is committed.

## Known issues / honest limits
- Uploaded photos and documents use public ImageKit/Cloudinary/local URLs (not signed), so anyone with the link can open them. Avoid uploading highly sensitive material.
- Wallet and revenue are simulated. No real payment gateway.
- Wallet debit and payment record are two separate writes (no multi-document transaction), so a crash between them could leave a pending payment. A production version should use a MongoDB transaction (needs a replica set; Atlas has one).
- A provider who cancels an accepted job cancels the booking (it is not re-opened to other providers).
- Automated tests are not included; the Postman collection in `postman/` is the API test aid.
