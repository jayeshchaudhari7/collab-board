# Collab Board

A full-stack team project board with account authentication, workspace roles, task lanes, team chat, and live board updates. The interface uses the supplied project-board reference as its visual direction: light neutral surfaces, compact cards, and indigo/violet accents.

## Architecture

- `backend/`: TypeScript, Express, Mongoose, JWT access tokens and rotating `httpOnly` refresh cookies.
- `frontend/`: React + TypeScript + Vite, Tailwind CSS, Redux Toolkit, RTK Query, and Axios.
- Frontend source is divided into four layers: `src/ui` contains routes and screens, `src/apis` contains Axios/RTK Query and API types, `src/hooks` exposes typed Redux and feature hooks to UI, and `src/state` contains the store and auth slice. UI components consume API behavior through hooks.
- API prefix: `/api/v1`. Vite proxies `/api/v1` and `/socket.io` to the backend; the API does not enable CORS.
- Socket.IO authenticates with the access token, checks workspace membership, persists chat messages, and broadcasts task/presence events. When `REDIS_URL` is configured, Redis backs both task-list caching and Socket.IO scaling.
- Third-party email and Google OAuth integrations are optional environment-configured providers.

## Requirements

- Node.js 20+
- MongoDB (local or hosted)
- Optional: SMTP credentials for password resets and workspace invitations
- Optional: Google OAuth web credentials
- Optional: Redis for Socket.IO multi-instance scaling

## Install and run

From the project root:

```powershell
npm install
Copy-Item backend\.env.example backend\.env
```

Set the required values in `backend\.env`, then run each server in a separate terminal:

```powershell
npm run dev:backend
npm run dev:frontend
```

The Vite app is served at `http://localhost:5173`; the API listens on `http://localhost:4000`.

Build both applications:

```powershell
npm run build:backend
npm run build:frontend
```

Run type checks:

```powershell
npm run typecheck:backend
npm run typecheck:frontend
```

## Environment configuration

Copy `backend\.env.example` to `backend\.env`. Generate two different random secrets, each at least 32 characters, for `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET`. Configure `MONGODB_URI` and `FRONTEND_URL`. Never commit `backend\.env`.

Google sign-in requires `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a registered callback matching `GOOGLE_CALLBACK_URL` (default `http://localhost:4000/api/v1/auth/google/callback`). SMTP host, port, user, password, and sender are needed for email-based recovery and invitations. Redis is optional.

## API endpoints

All endpoints are under `/api/v1`.

| Method | Path | Access |
|---|---|---|
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| POST | `/auth/refresh` | Refresh cookie |
| POST | `/auth/logout` | Refresh cookie |
| GET | `/auth/me` | Bearer access token |
| POST | `/auth/forgot-password` | Public; SMTP configured |
| POST | `/auth/reset-password` | Public; one-time token |
| PATCH | `/auth/profile` | Bearer access token |
| POST | `/auth/avatar` | Bearer access token; multipart `avatar` |
| GET | `/auth/google` | Public; Google configured |
| GET | `/auth/google/callback` | Google OAuth callback |
| GET/POST | `/workspaces` | Bearer access token |
| GET/PATCH/DELETE | `/workspaces/:workspaceId` | Member / workspace Admin for writes |
| POST/GET | `/workspaces/:workspaceId/invitations` | Workspace Admin |
| POST | `/workspaces/invitations/accept` | Bearer access token; matching email |
| GET/POST | `/workspaces/:workspaceId/tasks` | Workspace member |
| PATCH/DELETE | `/workspaces/:workspaceId/tasks/:taskId` | Workspace member |
| GET | `/health` | Public |

The authenticated Socket.IO connection uses `auth: { token }`. Join a workspace with `workspace:join`, send chat with `chat:send`, receive messages through `chat:message`, presence through `presence:changed`, and board changes through `board:updated`.

## Roles and token behavior

Workspace creators are `Admin`; invited users are `Member`. Only workspace admins may edit/delete a workspace or invite teammates. Access JWTs expire after 15 minutes. Refresh JWTs expire after seven days, are persisted per user, rotated on refresh, and only sent as a strict same-site `httpOnly` cookie.
