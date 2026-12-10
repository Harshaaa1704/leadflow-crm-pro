# LeadFlow CRM

LeadFlow is a sales-workflow CRM built with React, Express and SQLite. It is designed around the daily loop of qualifying a lead, recording customer context and assigning a concrete follow-up—not around a large set of disconnected admin screens.

## What it does

- **Leads:** create, search, filter, edit, delete and export leads as CSV.
- **Pipeline:** move deals across seven sales stages and persist each change.
- **Contacts and products:** create, search, edit and delete records.
- **Tasks:** assign a due date and priority, edit follow-ups, complete or reopen them.
- **Activity history:** log calls, emails, meetings and notes against a contact.
- **Dashboard and reports:** view lead sources, stage counts, open pipeline value and overdue tasks.
- **Accounts:** register, sign in and update a profile. API records are scoped to the authenticated account.

The interface is responsive and uses a shared API client. During local development, Vite proxies `/api` requests to Express; deployments can set `VITE_API_BASE_URL` to the API origin.

## Stack

- React 18, React Router and Vite
- Express REST API
- SQLite with `better-sqlite3`
- JWT sessions and bcrypt password hashes
- Recharts and Lucide icons

## Run locally

Requirements: Node.js 22 or newer and npm.

```powershell
npm install
npm install --prefix server
npm install --prefix client
Copy-Item server\.env.example server\.env
npm run dev
```

The client is served at `http://localhost:5173`; the API listens on `http://localhost:5000`. The SQLite database is created and seeded on first API start in `server/data/`.

The seeded demo account is `demo@leadflow.local` with password `Leadflow@123`. Use it for local evaluation only. Set a unique `JWT_SECRET` in `server/.env` before exposing the API; production startup fails if it is missing.

## Verify

The API's input-validation tests use Node's built-in test runner and do not start the server:

```powershell
npm test
```

Create a production client bundle with:

```powershell
npm run build
```

## API outline

All routes except health and sign-in/registration require a bearer token.

| Route | Purpose |
| --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login` | Create an account and start a session |
| `GET /api/auth/me`, `PUT /api/profile` | Read or update the signed-in account |
| `/api/leads`, `/api/contacts`, `/api/tasks`, `/api/products` | Account-scoped CRUD |
| `GET/POST /api/activities` | Read and add interaction history |
| `GET /api/dashboard`, `GET /api/reports` | Account-scoped metrics |
| `GET /api/team` | Return the signed-in account only |

## Design and scope

This is a portfolio MVP, not a hosted SaaS product. Every CRM record belongs to one account; shared workspaces, member invitations, role-based permissions, password reset, email delivery, calendar sync, automated backups and production deployment are not implemented. The API validates resource fields and scopes reads, updates and deletes to the authenticated user. The team screen intentionally states that shared workspaces are out of scope rather than exposing unrelated accounts.

## Suggested portfolio walkthrough

1. Sign in with the seeded account and inspect the dashboard.
2. Create and edit a lead, then move it to another pipeline stage.
3. Add a contact, link its name to a follow-up task, and complete that task.
4. Log a customer interaction and compare the dashboard/reports before and after.
5. Export the filtered lead list to CSV.

Only describe a flow as personally verified after trying it in your own environment.
