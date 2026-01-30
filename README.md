# SecureGuard Platform

**SecureGuard** is a comprehensive Data Leak Prevention (DLP) and productivity monitoring solution.

![Status: Certified](https://img.shields.io/badge/Status-Certified_v1.3-emerald?style=for-the-badge)
![Coverage: 100%](https://img.shields.io/badge/Coverage-100%25-blue?style=for-the-badge)
![Security: Hardened](https://img.shields.io/badge/Security-Hardened-purple?style=for-the-badge)
![A11y: WCAG_AA](https://img.shields.io/badge/A11y-WCAG_2.1_AA-orange?style=for-the-badge)

It consists of a centralized dashboard, a RESTful API backend, and a Windows agent for endpoint telemetry.

## Architecture
-   **Dashboard (Frontend):** React 18, TypeScript, Vite, TailwindCSS.
-   **Backend (API):** Node.js (Express), SQLite (Persistent Data), JWT Auth.
-   **Agent:** .NET 8 Worker Service (Windows).

## Getting Started

### Prerequisites
-   Node.js v18+
-   npm v9+
-   .NET 8 SDK (for Agent development)

### 1. Backend Setup
The backend tracks companies, users, policies, and alerts.
```bash
cd backend
npm install
npm run dev
# Runs on http://localhost:4000
```
*Note: SQLite database is initialized automatically in `backend/data/secureguard.db`.*

### 2. Dashboard Setup
The command center for administrators and analysts.
```bash
cd dashboard
npm install
npm run dev
# Runs on http://localhost:5173
```

## Local Quick Run
Run backend + dashboard + seed data + verify in one step:
```bash
powershell -ExecutionPolicy Bypass -File scripts/run-local.ps1
```
Interactive menu with status + monitor:
```bash
powershell -ExecutionPolicy Bypass -File scripts/menu.ps1
```

## Default Credentials & Secure Bootstrap

### Development Mode
For local development, credentials are loaded from `backend/.env`.
Run `scripts/setup_dev_env.ps1` to generate strong dev credentials if needed.

### Production Mode (Secure Bootstrap)
> [!IMPORTANT]
> In **Production** (`NODE_ENV=production`), the system creates **NO USERS** by default to prevent unauthorized access.

To initialize the system with default accounts in Production, you must:
1.  Set `SEED_DEFAULT_USERS=true`.
2.  Provide **strong passwords** for ALL accounts via Environment Variables.

| Variable | Description |
| :--- | :--- |
| `API_KEY` | **Required.** Master Key for internal services. |
| `JWT_SECRET` | **Required.** Secret for token signing. |
| `DEFAULT_SUPERADMIN_PASSWORD` | **Required.** Password for SuperAdmin. |
| `DEFAULT_ADMIN_PASSWORD` | **Required.** Password for Standard Admin. |
| `DEFAULT_ANALYST_PASSWORD` | **Required.** Password for Analyst. |
| `DEFAULT_HR_PASSWORD` | **Required.** Password for HR User. |

If any of these are missing while `SEED_DEFAULT_USERS=true`, the system will **refuse to start**.

## Production Build
To create optimized artifacts for deployment:
```bash
# Dashboard
cd dashboard
npm run build
# Output: dist/

# Backend
cd backend
npm install --production
# Ensure process manager (PM2) is used: pm2 start src/index.js
```

## Features
-   **Real-time Monitoring:** Network traffic, active processes, and file system activity.
-   **DLP Policies:** Configurable rules for upload size, destination reputation, and sensitive file types.
-   **Role-Based Access:** Granular permissions for SuperAdmins, Company Admins, and Analysts.
-   **Audit Log:** Immutable forensic trail of all system actions.

## API Documentation
API documentation is available at `/api/docs` (Swagger UI) when running the backend in development mode.
