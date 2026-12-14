# Collab Board API

## Setup

Use Node.js 20+. From the repository root, install all workspace dependencies:

```powershell
npm install
Copy-Item backend\.env.example backend\.env
```

Set MongoDB and JWT secrets in `backend\.env`. The two JWT secrets must be different and at least 32 characters long. SMTP, Google OAuth, and Redis settings are needed only when those integrations are used.

## Commands

```powershell
npm run dev:backend
npm run build:backend
npm run typecheck:backend
```

The backend listens on port `4000` by default, serves JSON endpoints beneath `/api/v1`, and stores uploaded avatars under `backend/uploads`.

## Authentication

- Access tokens are bearer JWTs that expire after 15 minutes.
- Refresh tokens are persisted and rotated, and use an `httpOnly`, strict same-site cookie that expires after seven days.
- Password reset tokens and workspace invitation tokens are random one-time values; only their SHA-256 hashes are persisted.
- Google OAuth is enabled only when the Google client ID and secret are configured.
- The Vite frontend proxies API and Socket.IO requests, so the server does not configure CORS.

See the root README for endpoint details and setup instructions.
