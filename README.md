# ExpenseIQ — Personal Expense Management System

ExpenseIQ is a full-stack **MERN** personal finance web application built to help users track income and expenses, manage monthly category budgets, analyze spending trends, export financial reports, organize custom transaction categories, and manage account security with both Email/Password and Mobile OTP authentication.

**Live Demo:** https://expense-iq-jt5y.vercel.app

## Key Features

- **Authentication & Account Security**
  - JWT-based registration, login, and protected routes with `bcryptjs` password hashing.
  - **Account Settings & Profile Management:** Update full name, bio, email address (with verification code flow), mobile number (with OTP verification), and password (invalidating older JWT sessions via `passwordChangedAt`).
  - **Dual Login Methods:** Email + Password login and Mobile Number + 6-digit OTP login (45-second resend cooldown, 5-minute TTL expiry, max-attempt lockout).
- **Transaction Management**
  - Full CRUD for income and expense transactions with search, type/category/date-range filters, sorting, and pagination.
  - Strict user-ownership enforcement on every read, update, and delete operation.
- **Custom Category Management**
  - Dedicated MongoDB `Category` model supporting private user-defined Income and Expense categories with custom icons and colors alongside all 16 default categories.
  - Inline `+ Create Custom Category` option inside transaction and budget dropdowns, plus full management in **Settings** with duplicate prevention and safe reassignment before deleting in-use categories.
- **Monthly Budget Management**
  - Category-wise monthly limits with live MongoDB aggregation for `spent`, `remaining`, `utilizationPercentage`, and visual `safe` / `warning` / `exceeded` indicators.
  - Compound unique index preventing duplicate budgets for the same user, category, month, and year.
- **Dashboard, Analytics & Reports**
  - Live KPI cards (Total Income, Total Expenses, Available Balance, Monthly Savings & Savings Rate).
  - Interactive **Recharts** visualizations (6-month Income vs. Expenses, Category Breakdown donut, Monthly Trends, Savings Trend, Budget Utilization) with frosted `GlassTooltip`.
  - Monthly and Yearly financial reports with print-friendly `.no-print` styling and RFC-4180 **CSV export** (including spreadsheet formula-injection protection).
- **Apple-Inspired Liquid Glass UI**
  - 4-tier translucent glassmorphism design system with **Light Glass** and **Dark Glass** themes (persisted in `localStorage`), collapsible desktop sidebar, responsive mobile drawer, keyboard-accessible modals, and `prefers-reduced-motion` support.

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React.js, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM, Axios, Recharts, Lucide React |
| **Backend** | Node.js, Express.js (CommonJS), Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit`, Morgan |
| **Database** | MongoDB Atlas (Replica Set) |
| **Testing** | Jest, Supertest (backend integration suite), Node native test runner (`node --test`) |

## Architecture & Project Structure

```text
ExpenseIQ/
├── client/                     # React + Vite frontend
│   └── src/
│       ├── components/         # Reusable Liquid Glass UI, Auth Guards, Settings sections
│       ├── context/            # AuthContext, ThemeContext, ToastContext, CategoryContext
│       ├── layouts/            # MainLayout (floating glass sidebar & header)
│       ├── pages/              # Dashboard, Transactions, Budgets, Analytics, Reports, Settings, Auth
│       ├── services/           # Axios API clients
│       └── utils/              # INR formatters, category icon registry, unit tests
├── server/                     # Node.js + Express backend
│   └── src/
│       ├── config/             # MongoDB Atlas connection
│       ├── controllers/        # Auth, User/OTP, Category, Transaction, Budget, Dashboard, Analytics, Report
│       ├── middleware/         # JWT protect, Zod validate, NoSQL sanitize, centralized errorHandler
│       ├── models/             # User, Transaction, Budget, Category, OtpVerification
│       ├── routes/             # REST API route definitions
│       ├── services/           # otpService, smsService (Twilio / MSG91 / dev terminal fallback)
│       ├── tests/              # Jest + Supertest integration test suites
│       ├── utils/              # apiResponse, constants, jwt, categoryResolver
│       └── validators/         # Zod request validation schemas
└── screenshots/                # Application screenshots
```

## Database Schema Overview

- **`User`:** `name`, `email` (unique), `password` (bcrypt hashed, `select: false`), `emailVerified`, `pendingEmail`, `mobileNumber` (partial unique when verified), `mobileVerified`, `pendingMobileNumber`, `bio`, `preferredLoginMethod`, `passwordChangedAt`.
- **`Transaction`:** `userId` (indexed), `title`, `amount`, `type` (`income` | `expense`), `category`, `date`, `paymentMethod`, `notes`.
- **`Budget`:** `userId`, `category`, `monthlyLimit`, `month`, `year` — unique compound index `{ userId, category, month, year }`.
- **`Category`:** `userId`, `name`, `normalizedName`, `type` (`income` | `expense`), `icon`, `color` — unique compound index `{ userId, type, normalizedName }`.
- **`OtpVerification`:** `userId`, `target`, `purpose`, `codeHash` (bcrypt), `attempts`, `consumed`, `expiresAt` (MongoDB TTL index).

## REST API Documentation

| Module | Method & Endpoint | Description |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Server & MongoDB connection status |
| **Auth** | `POST /api/auth/register` | Register a new account and return JWT |
| **Auth** | `POST /api/auth/login` | Login with email and password |
| **Auth** | `GET /api/auth/me` | Fetch authenticated user profile |
| **Auth (OTP)** | `POST /api/auth/send-otp` | Send 6-digit login OTP to verified mobile number |
| **Auth (OTP)** | `POST /api/auth/verify-otp` | Verify OTP and issue JWT |
| **Account** | `GET /api/users/profile` / `PUT /api/users/profile` | View or update profile info |
| **Account** | `POST /api/users/change-email` / `verify-email` | Request & verify email change |
| **Account** | `POST /api/users/change-mobile` / `verify-mobile` | Request & verify mobile number |
| **Account** | `PUT /api/users/change-password` | Change password & invalidate prior JWTs |
| **Categories** | `GET / POST / PUT /:id / DELETE /:id` `/api/categories` | Manage default + private custom categories (`?reassignTo=` supported on delete) |
| **Transactions** | `GET / POST / GET /:id / PUT /:id / DELETE /:id` `/api/transactions` | Full CRUD with search, filters, sort & pagination |
| **Budgets** | `GET / POST / PUT /:id / DELETE /:id` `/api/budgets` | Monthly budgets with live spent/remaining aggregation |
| **Dashboard** | `GET /api/dashboard/summary`, `/recent-transactions` | KPIs, 6-month trend, category breakdown, recent activity |
| **Analytics** | `GET /api/analytics/overview`, `/monthly`, `/categories` | Detailed financial analytics |
| **Reports** | `GET /api/reports/monthly`, `/yearly`, `/export` | Structured reports & authenticated CSV download |

## Local Installation & Setup

### 1. Clone the Repository
```bash
git clone [https://github.com/pattanashit-byte/ExpenseIQ.git](https://github.com/pattanashit-byte/ExpenseIQ.git)
cd ExpenseIQ
```

### 2. Backend Setup (`server/.env`)
Copy `server/.env.example` to `server/.env` and configure:
```env
PORT=5001
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/expenseiq?retryWrites=true&w=majority
JWT_SECRET=<your-strong-64-char-secret>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
SMS_PROVIDER=console
```
```bash
cd server
npm install
npm run dev
```

### 3. Frontend Setup (`client/.env`)
Copy `client/.env.example` to `client/.env`:
```env
VITE_API_URL=http://localhost:5001/api
```
```bash
cd ../client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

## Automated Testing

```bash
cd server && npm test
cd client && npm test && npm run build
```

- **Backend:** 30/30 Jest + Supertest integration tests passing (`expenseiq.test.js`, `accountAndOtp.test.js`, `category.test.js`).
- **Frontend:** 3/3 unit tests passing (`formatters.test.js`) + clean Vite production build.

## Screenshots

### Dashboard
<img width="1259" height="707" alt="Dashboard" src="https://github.com/user-attachments/assets/dd7457af-e447-431c-b2fe-ac5dcba57510" />


### Analytics 
<img width="1247" height="679" alt="analytics " src="https://github.com/user-attachments/assets/f197f289-487b-45a8-ab2f-07902d4955f6" />



### Analytics2
<img width="972" height="640" alt="analytics2" src="https://github.com/user-attachments/assets/d4471926-9121-4c3a-a831-fe9988a87f5c" />

### Budgets
<img width="1266" height="683" alt="budgets" src="https://github.com/user-attachments/assets/78cbed7b-c68a-46b2-92c8-8c4b5e017d1d" />


### Reports
<img width="1251" height="578" alt="reports" src="https://github.com/user-attachments/assets/ea15fef6-e406-41ea-bfc8-35e3bdbf543a" />


### Reports2
<img width="1244" height="686" alt="reports2" src="https://github.com/user-attachments/assets/ccb6bf14-38c7-479e-bbeb-fd775dd90bc4" />


### Settings
<img width="1252" height="693" alt="settings" src="https://github.com/user-attachments/assets/9760f3f9-7f39-43b0-9fda-d8b9ccfa9b38" />


### Settings2
<img width="964" height="635" alt="settings2" src="https://github.com/user-attachments/assets/83dbb5bd-09c7-48c5-9b02-f1089753e163" />


### Transactions
<img width="1277" height="672" alt="transactions" src="https://github.com/user-attachments/assets/d54817a9-b93d-49e5-bdde-f5fe250fafa8" />


## Frigga Cloud Code0 Activities

The **Frigga Cloud Code0** VS Code extension was installed and used during development for targeted security and edge-case code reviews:

1. **JWT Authentication & Session Invalidation Audit (`server/src/middleware/authMiddleware.js`, `server/src/models/User.js`, `server/src/tests/accountAndOtp.test.js`)**
   - **Prompt:** *"Review this JWT authentication middleware for edge cases in token expiry and passwordChangedAt session invalidation."*
   - **Key Findings Identified by Code0:**
     - **[P2] Same-Second Password Change Boundary:** Identified that backdating `passwordChangedAt` by 1 second against second-precision JWT `iat` claims leaves a brief (~1s) window where a token issued earlier in the same second as a password change could remain valid (noting that `accountAndOtp.test.js` waits 1.1s before changing the password). Recommended a per-user `tokenVersion` counter or token revocation store if immediate sub-second invalidation is required.
     - **[P3] Explicit `exp` & `iat` Claim Enforcement:** Confirmed expired tokens properly flow to the error handler with `401`, and recommended explicitly requiring valid `exp` and numeric `iat` claims in `authMiddleware.js` as defense-in-depth against alternate or future token issuers.
   - **Takeaway:** Verified existing `401` expiry handling and recorded `tokenVersion`-based revocation and strict `exp`/`iat` checks as tracked production hardening items.

2. **CSV Export Security & RFC-4180 Compliance Audit (`server/src/controllers/reportController.js`)**
   - **Prompt:** *"Review the CSV export logic for RFC-4180 escaping and spreadsheet formula-injection safety."*
   - **Key Findings Identified by Code0:**
     - **[P2] LF vs. RFC-4180 CRLF Line Endings (`reportController.js:363`):** Flagged that exported CSV records are joined with `\n` (LF) rather than `\r\n` (CRLF), which strict RFC-4180 consumers expect.
     - **[P2] Leading LF in Formula-Injection Guard (`reportController.js:15`):** Noted that the formula-injection sanitizer checks leading `=`, `+`, `-`, `@`, tab, and CR, but omits leading LF (`\n`). While standard transaction create/update routes trim input, records written through other paths could reach export without neutralization.
     - **Test Coverage Gap:** Highlighted that existing tests verify CSV headers and transaction rows, and recommended adding assertions for CRLF endings, quoted escaping, and formula-like values.
   - **Takeaway:** Documented CRLF line-ending alignment, leading-LF formula sanitization, and expanded CSV edge-case tests as concrete next hardening improvements.

## Known Limitations & Future Improvements

- **SMS & Email OTP Delivery in Development:** Without funded Twilio/MSG91 or SMTP credentials in `server/.env`, OTP codes log strictly to the local non-production server terminal (`[DEV-ONLY OTP]`) and are never exposed in API responses.
- **Database Network Policy:** Development uses an open MongoDB Atlas IP rule (`0.0.0.0/0`); production deployments should restrict IP allowlists and rotate database credentials and `JWT_SECRET`.
- **Planned Enhancements:** Multi-account wallet transfers, recurring scheduled transactions, receipt OCR uploads, and live SMTP/SMS provider delivery.
  
