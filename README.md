# TheWriteSpace

TheWriteSpace is a full-stack developer blogging and publishing platform, built on the **MERN stack** (MongoDB, Express.js, React, and Node.js) using JavaScript ES modules.

It pairs a responsive editorial landing page and searchable public article feed with a split-pane Markdown editor, syntax-highlighted code rendering, draft/published workflows, author profiles, and JWT authentication with **Brevo email OTP verification**.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Folder Structure](#folder-structure)
- [Prerequisites](#prerequisites)
- [Installation & Setup](#installation--setup)
- [Environment Variables](#environment-variables)
- [Running Locally](#running-locally)
- [Available npm Scripts](#available-npm-scripts)
- [API Overview](#api-overview)
- [Frontend Routes](#frontend-routes)
- [Security & Validation Highlights](#security--validation-highlights)
- [Deployment](#deployment)

---

## 🌍 Live Demo

🔗 [The WriteSpace](https://thewritespace.vercel.app)

---

## Features

- **Landing Page & Public Feed**: Editorial landing page (`/`) paired with a dedicated Articles page (`/articles`) displaying published posts newest-first, with title keyword search and tag filtering.
- **Topics & Tags Directory**: Browse all active tags (`/tags`) with published post counts and view articles per tag (`/tag/:slug`). Tags used only on drafts are hidden from the public tag directory.
- **Markdown Editor & Live Preview**: Create and edit posts with a live side-by-side Markdown preview, title, content, optional excerpt (auto-generated when omitted), comma-separated tags, and optional cover image URL.
- **Syntax-Highlighted Code Blocks**: Fenced code blocks render via `react-markdown` and `react-syntax-highlighter` (Prism `oneDark` theme) with language headers.
- **Draft & Published Workflow**: Save posts as private drafts (excluded from public feeds, tag pages, and author profiles) or publish immediately. Manage both in a protected **Dashboard** with status filters, edit links, and two-step delete confirmation.
- **JWT Authentication + Email OTP Verification**:
  - Registration hashes passwords and a cryptographically generated 6-digit OTP (`crypto.randomInt`) with `bcryptjs`.
  - Verification codes expire after **10 minutes** and are sent through the **Brevo transactional email API** (`@getbrevo/brevo`).
  - Newly created unverified accounts are rolled back if the initial verification email fails to send (`502`).
  - OTP verification enforces a **5-attempt limit**; resending enforces a **60-second cooldown** and **5 resends per hour**.
  - Unverified accounts are blocked from logging in (`403`) until verified.
  - Sessions persist in `localStorage` and validate against `/api/auth/me` on refresh (clearing the stored token only on `401`, not transient network or `5xx` errors).
  - Pre-OTP legacy user records missing the `isVerified` field remain able to log in safely.
- **Author Profiles & Settings**: Public author pages (`/profile/:id`) showing bio, avatar, and published posts, plus a protected settings page (`/settings`) to edit display name, bio (up to 200 characters), and avatar URL.
- **Automated Backend Tests**: Node.js built-in test runner (`node --test`) suites covering OTP registration/verification/expiration/resend/login restrictions and security/bug-fix regressions.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React (`^19.3.1`), Vite (`^8.4.4`), React Router DOM (`^7.18.8`), Axios (`^1.22.0`), `react-markdown` (`^10.1.0`), `react-syntax-highlighter` (`^16.1.2`), CSS custom properties |
| **Backend** | Node.js (ES Modules), Express (`^5.3.0`), Mongoose (`^9.13.6`), `jsonwebtoken` (`^9.0.3`), `bcryptjs` (`^3.0.3`), `@getbrevo/brevo` (`^6.5.0`), `cors` (`^2.8.6`), `dotenv` (`^18.0.10`), `nodemon` (`^3.1.14` dev) |
| **Database** | MongoDB (Local Community Server or MongoDB Atlas) |
| **Email** | Brevo Transactional Email API |
| **Testing** | Node.js built-in test runner (`node --test`) & `node:assert` |

---

## Folder Structure

```text
TheTheWriteSpace/
├── client/                         # React + Vite frontend
│   ├── public/
│   │   ├── _redirects              # Netlify SPA rewrite rule
│   │   └── favicon.svg
│   ├── src/
│   │   ├── api/
│   │   │   └── axios.js            # Axios client, Bearer interceptor, URL validation
│   │   ├── assets/
│   │   │   └── styles.css          # Theme variables & responsive styles
│   │   ├── components/
│   │   │   ├── common/             # AuthForm, AuthorAvatar, ErrorMessage, LoadingSpinner
│   │   │   ├── editor/             # MarkdownEditor, MarkdownPreview
│   │   │   ├── layout/             # Navbar, Footer, ProtectedRoute
│   │   │   └── post/               # ArticlesFeed, PostCard, PostList, TagPill
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # Auth state, session check, OTP actions
│   │   ├── hooks/
│   │   │   └── useAuth.js          # AuthContext consumer hook
│   │   ├── pages/
│   │   │   ├── Articles.jsx        # Dedicated published articles feed
│   │   │   ├── Dashboard.jsx       # Private post manager (drafts & published)
│   │   │   ├── Feed.jsx            # Landing page + embedded articles feed
│   │   │   ├── Login.jsx
│   │   │   ├── PostDetail.jsx      # Single article view with Markdown rendering
│   │   │   ├── PostEditor.jsx      # Create/edit post with live preview
│   │   │   ├── Profile.jsx         # Public author profile
│   │   │   ├── ProfileSettings.jsx # Edit name, bio, avatar URL
│   │   │   ├── Register.jsx
│   │   │   ├── TagPage.jsx         # Posts filtered by tag slug
│   │   │   ├── Tags.jsx            # Tags directory with published counts
│   │   │   └── VerifyEmail.jsx     # 6-digit OTP verification & resend flow
│   │   ├── App.jsx                 # Route definitions & app shell
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json                 # Vercel SPA rewrite rule
│   └── vite.config.js
├── server/                         # Express + Mongoose REST API
│   ├── config/
│   │   └── db.js                   # MongoDB connection helper
│   ├── controllers/
│   │   ├── authController.js       # Register, verify OTP, resend OTP, login, me
│   │   ├── postController.js       # CRUD, slug generation, search & tag filters
│   │   ├── tagController.js        # Public tags & posts by tag slug
│   │   └── userController.js       # Public profile & own profile update
│   ├── middleware/
│   │   ├── authMiddleware.js       # JWT Bearer verification & verified-user check
│   │   └── errorMiddleware.js      # 404 & JSON error handlers
│   ├── models/
│   │   ├── Post.js
│   │   ├── Tag.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── postRoutes.js
│   │   ├── tagRoutes.js
│   │   └── userRoutes.js
│   ├── tests/
│   │   ├── emailVerification.test.js
│   │   └── securityAndFixes.test.js
│   ├── utils/
│   │   ├── formatUser.js           # Safe user response serializer
│   │   ├── generateToken.js        # JWT signing helper
│   │   ├── sendEmail.js            # Brevo transactional OTP email sender
│   │   ├── slugify.js              # Regex escape, slugify & unique slug generator
│   │   └── validateUrl.js          # HTTP/HTTPS URL validator
│   ├── .env.example
│   ├── package.json
│   └── server.js                   # Express app & server bootstrap
├── .gitignore
├── README.md
└── render.yaml                     # Render backend blueprint
```

---

## Prerequisites

- **Node.js** (v20 LTS or newer recommended) and **npm**
- **MongoDB** (local Community Server at `mongodb://127.0.0.1:27017` or a **MongoDB Atlas** cluster)
- **Brevo account** with a transactional API key and verified sender email (required for sending signup verification OTP emails)

---

## Installation & Setup

1. Clone or download the repository and open the `TheWriteSpace` directory.

2. Install **backend** dependencies:
   ```bash
   cd server
   npm install
   ```

3. Install **frontend** dependencies:
   ```bash
   cd ../client
   npm install
   ```

4. Create local environment files from the templates:
   ```bash
   # From project root (macOS/Linux)
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
   ```powershell
   # From project root (Windows PowerShell)
   Copy-Item server\.env.example server\.env
   Copy-Item client\.env.example client\.env
   ```

5. Fill in the required values in `server/.env` and `client/.env` (see [Environment Variables](#environment-variables)).

---

## Environment Variables

> Never commit `.env` files or real credentials to version control. Both `.env` and `.env.*` (except `.env.example`) are ignored by `.gitignore`.

### Backend (`server/.env`)

Based on [`server/.env.example`](server/.env.example):

```env
PORT=5000
NODE_ENV=development
# Local MongoDB Community Server or MongoDB Atlas connection string
MONGO_URI=mongodb://127.0.0.1:27017/TheWriteSpace
CLIENT_URL=http://localhost:5173
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=verified_sender@yourdomain.com
BREVO_SENDER_NAME=TheWriteSpace
```

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | API server port (defaults to `5000`) |
| `NODE_ENV` | No | Runtime mode (`development`, `production`, or `test`) |
| `MONGO_URI` | Yes | MongoDB connection string. For Atlas URIs, include a database name before `?` (e.g. `/TheWriteSpace`) so Mongoose does not default to `test`. |
| `CLIENT_URL` | No | Allowed CORS origin(s) for browser requests; supports a comma-separated list (defaults to `http://localhost:5173`). |
| `JWT_SECRET` | Yes | Secret key used to sign and verify JWTs |
| `JWT_EXPIRES_IN` | No | Token lifetime passed to `jsonwebtoken` (defaults to `7d`) |
| `BREVO_API_KEY` | Yes (for signup/OTP) | Brevo API key for transactional emails |
| `BREVO_SENDER_EMAIL` | Yes (for signup/OTP) | Verified sender email address in Brevo |
| `BREVO_SENDER_NAME` | No | Display name for OTP emails (defaults to `TheWriteSpace`) |

### Frontend (`client/.env`)

Based on [`client/.env.example`](client/.env.example):

```env
VITE_API_URL=http://localhost:5000/api
```

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | No | Base URL of the backend API (defaults to `http://localhost:5000/api`; automatically appends `/api` if omitted) |

---

## Running Locally

Start the backend and frontend in separate terminals from the project root:

1. **Start the backend API** (`http://localhost:5000`):
   ```bash
   cd server
   npm run dev
   ```
   Verify the server and MongoDB connection at:
   ```text
   GET http://localhost:5000/api/health
   ```

2. **Start the frontend dev server** (`http://localhost:5173`):
   ```bash
   cd client
   npm run dev
   ```

3. Open `http://localhost:5173` in your browser.

### Running Backend Automated Tests

The test suites in `server/tests/` require a local MongoDB instance running on `127.0.0.1:27017`. They use isolated temporary databases (`TheWriteSpace_otp_test_<pid>` and `TheWriteSpace_test_<pid>`) and intercept `api.brevo.com` calls without sending real emails:

```bash
cd server
npm test
```

---

## Available npm Scripts

### Backend (`server/package.json`)

| Script | Command | Description |
|---|---|---|
| `npm start` | `node server.js` | Run the Express API server in standard mode |
| `npm run dev` | `nodemon server.js` | Run the API server with automatic reload on changes |
| `npm test` | `node --test` | Execute backend automated test suites |

### Frontend (`client/package.json`)

| Script | Command | Description |
|---|---|---|
| `npm run dev` | `vite` | Start the Vite development server with HMR |
| `npm run build` | `vite build` | Build the production bundle into `client/dist/` |
| `npm run preview` | `vite preview` | Preview the built production bundle locally |

---

## API Overview

Base URL: `http://localhost:5000/api`  
Protected routes require `Authorization: Bearer <JWT>`.

| Group | Method | Endpoint | Access | Description |
|---|---|---|---|---|
| **Health** | `GET` | `/api/health` | Public | Returns API status, MongoDB state, and timestamp |
| **Auth** | `POST` | `/api/auth/register` | Public | Create unverified user, store hashed 6-digit OTP (10m expiry), send email via Brevo (`201`; `409` duplicate email; `502` on send failure with rollback) |
| **Auth** | `POST` | `/api/auth/verify-email` | Public | Verify 6-digit OTP, activate account, clear OTP fields, return JWT + user |
| **Auth** | `POST` | `/api/auth/resend-otp` | Public | Send fresh OTP (60s cooldown, max 5 resends/hour; rolls back state on `502`) |
| **Auth** | `POST` | `/api/auth/login` | Public | Authenticate user and return JWT (`403` if email is unverified) |
| **Auth** | `GET` | `/api/auth/me` | Protected | Return the currently authenticated user's profile |
| **Posts** | `GET` | `/api/posts` | Public | List published posts newest-first (supports `?search=` and `?tag=`) |
| **Posts** | `GET` | `/api/posts/mine` | Protected | List all drafts and published posts authored by the logged-in user |
| **Posts** | `GET` | `/api/posts/:slug` | Public | Get a single published post by slug (`404` for drafts or missing posts) |
| **Posts** | `POST` | `/api/posts` | Protected | Create a draft or published post with unique slug and auto-generated excerpt |
| **Posts** | `PUT` | `/api/posts/:id` | Protected (owner) | Update own post (preserves slug on title edits for already-published posts) |
| **Posts** | `DELETE` | `/api/posts/:id` | Protected (owner) | Delete own post |
| **Tags** | `GET` | `/api/tags` | Public | List tags with published post counts (excludes draft-only tags) |
| **Tags** | `GET` | `/api/tags/:slug/posts` | Public | List published posts matching a tag slug |
| **Users** | `GET` | `/api/users/:id` | Public | Get public author profile (`name`, `bio`, `avatarUrl`, `createdAt`) and published posts |
| **Users** | `PUT` | `/api/users/me` | Protected | Update own `name`, `bio` (≤ 200 chars), and `avatarUrl` |

---

## Frontend Routes

| Route | Access | Page |
|---|---|---|
| `/` | Public | Landing page with embedded articles feed |
| `/articles` | Public | Full published articles feed with search & tag filter |
| `/post/:slug` | Public | Article reader with Markdown & code syntax highlighting |
| `/tags` | Public | Topics & tags directory |
| `/tag/:slug` | Public | Published posts filtered by tag |
| `/profile/:id` | Public | Author profile and published posts |
| `/login` | Public | Sign-in page (links to verification if account is unverified) |
| `/register` | Public | Sign-up page (redirects to `/verify-email`) |
| `/verify-email` | Public | 6-digit OTP verification and resend countdown |
| `/dashboard` | Protected | Manage own drafts and published posts |
| `/editor/new` | Protected | Create a new post |
| `/editor/:id` | Protected | Edit an existing post |
| `/settings` | Protected | Update own name, bio, and avatar URL |

---

## Security & Validation Highlights

- **Password & OTP Hashing**: Both passwords and 6-digit OTPs are hashed with `bcryptjs`. OTP metadata fields are `select: false` and stripped from JSON serialization.
- **Ownership Enforcement**: `PUT /api/posts/:id` and `DELETE /api/posts/:id` verify `post.author` matches the authenticated user (`403` otherwise).
- **URL Validation**: `coverImage` and `avatarUrl` accept only empty strings or valid absolute `http://` / `https://` URLs on both server and client.
- **Stable Published URLs**: Renaming an already-published post preserves its existing slug so shared links keep working.
- **CORS Allowlist**: Only origins listed in `CLIENT_URL` are permitted for browser requests (`403` on disallowed origins).
- **Safe User Projection**: Public profiles exclude `email`, `password`, and OTP fields.

---

## Deployment

This repository includes deployment configuration files for free-tier hosting (not yet deployed to live production URLs):

1. **Database — MongoDB Atlas (M0 Free Tier)**
   - Create an Atlas cluster, configure a database user, and add your network access rules (e.g. `0.0.0.0/0` for platforms with dynamic outbound IPs, paired with a strong database password).
   - Include your chosen database name before `?` in `MONGO_URI` (for example, `.../TheWriteSpace?ssl=true&...`).

2. **Backend — Render (`render.yaml`)**
   - Deploy as a Node Web Service using [`render.yaml`](render.yaml) (root directory `server`, build `npm install`, start `npm start`, health check `/api/health`).
   - Configure `MONGO_URI`, `CLIENT_URL` (your deployed frontend URL), `JWT_SECRET`, and `JWT_EXPIRES_IN`.
   - **Important:** `render.yaml` does not yet declare the Brevo email variables — also add `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and `BREVO_SENDER_NAME` in the Render dashboard so registration and OTP emails work in production.
   - If Brevo IP restriction is enabled in your Brevo security settings, authorize the backend host's outbound IP or disable IP restriction for dynamic cloud hosts.

3. **Frontend — Vercel or Netlify**
   - Set root directory to `client`, build command `npm run build`, and output directory `dist`.
   - SPA fallback rewrites are already configured in [`client/vercel.json`](client/vercel.json) (Vercel) and [`client/public/_redirects`](client/public/_redirects) (Netlify).
   - Set `VITE_API_URL` to your deployed backend API URL (e.g. `https://<your-service>.onrender.com/api`).
   - Confirm the backend's `CLIENT_URL` matches the deployed frontend origin.
"# TheWriteSpace" 
