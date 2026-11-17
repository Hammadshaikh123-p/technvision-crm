# TechVision CRM — Assignment Starter (Phase 1)

This is a working starter, NOT the completed 34-collection CRM. Includes organization registration, login, JWT authentication, tenant-scoped client CRUD API and a React client dashboard. Later phases will implement leads, deals, projects, tasks, invoicing, permissions, and the other collections in the assignment PDF.

## Prerequisites
- Node.js 20+
- MongoDB Community Server running locally, or MongoDB Atlas
- MongoDB Compass (optional GUI)

## Backend
```bash
cd backend
cp .env.example .env
# Edit .env: use your MongoDB connection string and set a strong JWT_SECRET
npm install
npm run dev
```
Windows PowerShell: `Copy-Item .env.example .env` instead of `cp`.

Health check: http://localhost:5000/api/health

## Frontend
In another terminal:
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## First use
1. Select **Create an organization**, register your organization and admin account.
2. In MongoDB Compass, open `crm_database` -> `organizations`, and copy your organization's `_id` hex string.
3. Enter this ID, email and password in the login form.
4. Click **Refresh clients**; add a client and refresh to confirm it persists in MongoDB.

## Security / assignment notes
- Passwords are hashed using bcrypt, not stored as plain text.
- Tenant scope comes from the signed JWT, not client request body.
- This is a development starter only: registration rate limiting, email verification, stricter input validation, admin-only registration controls, robust error handling, audit logs, and comprehensive tests are still required before deployment.
- All future data models should include organizationId and enforce tenant isolation.
