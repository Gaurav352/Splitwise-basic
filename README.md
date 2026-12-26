# SplitWise — Group Expense Sharing Application

SplitWise is a full-stack MERN application built to make splitting shared expenses simple and transparent for friends, roommates, trip groups, and small teams.

Instead of tracking bills in spreadsheets or manually figuring out who owes whom after a trip, users create shared rooms, log expenses using flexible split methods, invite others by email, and let the backend automatically compute net balances and the minimum set of payments needed to settle up.

---

## Demo & Screenshots

### Demo

[Watch Demo Video](https://drive.google.com/file/d/1sWperu7XlKiOKiUpiVGCV_K6CqP-qeUW/view?usp=sharing)

### Screenshots

![Dashboard](./screenshots/image1.png)

![Group Details & Expenses](./screenshots/image2.png)

![Smart Settlements & Invites](./screenshots/image3.png)

---

## The Problem It Solves

Group expenses get messy quickly once multiple people pay for different things with uneven shares. People end up making unnecessary circular payments (for example, A pays B, B pays C, C pays A) or losing track of partial repayments.

SplitWise handles this end to end:

- Every expense and settlement is stored safely in integer **paise** to avoid floating-point rounding bugs.
- Net balances are computed automatically from transaction history.
- A greedy debt simplification algorithm reduces cyclic balances down to the fewest practical settlements.
- Room invitations expire automatically after **2 days** using a MongoDB TTL index.

---

## Features & Functionality

### Authentication
- Register, login, logout, and persistent session restoration (`GET /api/auth/me`).
- Password hashing with `bcrypt`.
- JWT authentication stored in HTTP-only cookies with `sameSite: "lax"`.
- Protected API routes and protected frontend routes with automatic redirect on expired sessions.

### Multi-Room Group Management
- Create multiple expense-sharing groups (rooms), so one user can belong to several independent groups.
- Add registered users directly or send email invitations.
- View group members, pending invites (with cancel option), and remove settled members.
- Strict authorization middleware ensures only group members can view or modify a group's data.

### Email Invitations with Auto-Expiry
- Send room invites using **Nodemailer** (`SMTP`).
- Each invite has a 2-day expiration window and a MongoDB TTL index (`expireAfterSeconds: 0`) that automatically deletes expired documents from the database.
- Dedicated **Invites** page where users can view pending invites sent to their email, check remaining time, and accept or decline.
- Live pending invite count badge in the sidebar navigation.

### Expense Management & 4 Split Methods
- Add, edit, filter by category, and delete expenses with title, amount, category, description, date, payer, and participants.
- Supports all four split methods with **live individual share preview** before submitting:
  - **Equal** — splits evenly with deterministic remainder distribution in paise.
  - **Exact Amount** — assigns custom amounts validated to match the total.
  - **Percentage** — validates percentages sum to 100% with largest-remainder rounding.
  - **Shares** — proportional splits such as `2:1:1`.

### Automatic Balance Calculation & Debt Simplification
- Calculates exact net balance for every group member from all expenses and settlements.
- Implements a greedy two-pointer debt simplification algorithm that outputs the minimum practical transactions.
- Example: instead of `A owes B ₹500`, `B owes C ₹500`, and `C owes A ₹200`, it simplifies to `A pays C ₹300` and `B pays C ₹200`.
- Dedicated APIs return both group-level settlement plans and a personalized view showing whom you need to pay, who needs to pay you, and whether you are settled.

### Settlement Management
- Record full or partial payments between members.
- Uses MongoDB multi-document transactions with a group version lock to prevent race conditions during concurrent settlements.
- Prevents overpayments and rejects duplicate processing via `idempotencyKey`.
- Full settlement history across groups.

### Dashboard & Analytics
- Main dashboard showing total group expenses, amount you owe, amount owed to you, net balance, recent expenses, and recent settlements.
- Interactive **Recharts** visualizations: monthly spending trend, category-wise breakdown, and individual paid-vs-share comparison per group.

---

## Tech Stack

### Backend
- Node.js & Express.js (ES6 modules)
- MongoDB & Mongoose
- JWT (`jsonwebtoken`) with HTTP-only cookies & `bcrypt`
- Zod for request validation
- Nodemailer for email invitations
- Helmet, CORS, Cookie Parser, dotenv
- Jest, Supertest & `mongodb-memory-server` (replica set) for testing

### Frontend
- React 18 (JSX) with Vite
- Tailwind CSS (clean light theme, no gradients)
- React Router DOM
- Axios (centralized client with `withCredentials: true`)
- Zustand (auth, invite count, and toast state)
- Recharts & Lucide React

---

## Application Architecture

```text
FRIGGA-SPLITWISE/
├── .gitignore
├── backend/
│   ├── .env.example
│   ├── jest.config.js
│   ├── package.json
│   ├── server.js
│   ├── src/
│   │   ├── app.js
│   │   ├── config/          # MongoDB connection
│   │   ├── constants/       # Enums and shared constants
│   │   ├── controllers/     # Route handlers (MVC)
│   │   ├── middlewares/     # Auth, group access, validation, error handling
│   │   ├── models/          # User, Group, Expense, Settlement, Invite
│   │   ├── routes/          # Express route modules
│   │   ├── services/        # Split math, balances, debt simplification, analytics, mail
│   │   ├── utils/           # ApiError, asyncHandler, money (paise), JWT helpers
│   │   └── validators/      # Zod schemas
│   └── tests/               # Jest + Supertest unit & integration suites
└── client/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── components/      # Modals, forms, cards, states, toast notifications
        ├── hooks/           # Reusable hooks
        ├── layouts/         # AppLayout (responsive sidebar) & AuthLayout
        ├── pages/           # Dashboard, Groups, GroupDetails, Settlements, Invites, Analytics, Auth
        ├── services/        # Axios instance & API wrappers
        ├── store/           # Zustand stores (auth, invites, toasts)
        └── utils/           # Currency/date formatters & constants
```

---

## API Endpoints

| Area | Method & Endpoint | Description |
| --- | --- | --- |
| Health | `GET /api/health` | Server health check |
| Auth | `POST /api/auth/register` | Register user & set HTTP-only JWT cookie |
| Auth | `POST /api/auth/login` | Login user & set cookie |
| Auth | `POST /api/auth/logout` | Clear auth cookie |
| Auth | `GET /api/auth/me` | Get authenticated user |
| Groups | `POST /api/groups` | Create a new group/room |
| Groups | `GET /api/groups` | List all groups the user belongs to |
| Groups | `GET /api/groups/:groupId` | Get group details & members |
| Groups | `POST /api/groups/:groupId/members` | Add a registered member directly |
| Groups | `DELETE /api/groups/:groupId/members/:memberId` | Remove a settled member |
| Invites | `POST /api/groups/:groupId/invites` | Send an email invite (2-day TTL) |
| Invites | `GET /api/groups/:groupId/invites` | List pending invites for a group |
| Invites | `DELETE /api/groups/:groupId/invites/:inviteId` | Cancel a pending invite |
| Invites | `GET /api/invites/me` | List pending invites for the current user |
| Invites | `POST /api/invites/:inviteId/accept` | Accept invite & join group |
| Invites | `POST /api/invites/:inviteId/decline` | Decline & remove invite |
| Expenses | `POST /api/groups/:groupId/expenses` | Add expense (equal/exact/percentage/shares) |
| Expenses | `GET /api/groups/:groupId/expenses` | List expense history (supports `?category=`) |
| Expenses | `PATCH /api/groups/:groupId/expenses/:expenseId` | Update an expense & recalculate splits |
| Expenses | `DELETE /api/groups/:groupId/expenses/:expenseId` | Delete an expense |
| Balances | `GET /api/groups/:groupId/balances` | Get net balances for a group |
| Balances | `GET /api/groups/:groupId/settlements/suggestions` | Simplified settlement suggestions for a group |
| Balances | `GET /api/balances/me/suggestions` | Aggregated suggestions across all user groups |
| Settlements | `POST /api/groups/:groupId/settlements` | Record full/partial settlement (transactional) |
| Settlements | `GET /api/groups/:groupId/settlements` | View group settlement history |
| Analytics | `GET /api/groups/:groupId/analytics` | Totals, individual spend, categories & monthly trend |

---

## Setup & Installation

### Prerequisites
- Node.js 18+ (tested on Node.js 24)
- MongoDB Atlas cluster or local MongoDB **replica set** (required for settlement transactions)
- Optional: Gmail App Password or any SMTP account for live email invitations

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd FRIGGA-SPLITWISE
```

### 2. Configure the backend
```bash
cd backend
npm install
cp .env.example .env
```

Update `backend/.env` with your values:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/frigga_splitwise?retryWrites=true&w=majority
JWT_SECRET=your_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourgmail@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=yourgmail@gmail.com
```

### 3. Configure the frontend
```bash
cd ../client
npm install
```

In development, Vite proxies `/api` requests to `http://localhost:5000` so HTTP-only cookies work seamlessly on the same origin.

---

## Running the Application

Start both servers in separate terminals:

**Backend**
```bash
cd backend
npm run dev
```

**Frontend**
```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Testing & Verification

The backend includes **9 Jest + Supertest test suites (21 tests)** running against an in-memory MongoDB replica set (`mongodb-memory-server`), covering:

- Authentication lifecycle (register, login, logout, protected routes, duplicate email, invalid password)
- Group creation, member management, authorization blocking non-members (`403`), and blocking removal of members with unsettled balances
- All 4 split methods with exact integer paise conservation and validation errors
- Expense creation, editing, category filtering, and deletion
- Automatic balance calculation (`A=3000, B=1500, C=0` scenario)
- Greedy debt simplification and personalized settlement views
- Transactional settlements: partial payments, overpayment prevention, duplicate `idempotencyKey`, and concurrent settlement requests
- Dashboard analytics aggregations
- Room invitations: 2-day expiry, TTL index verification (`expireAfterSeconds: 0`), accept, decline, wrong-user rejection, and expired invite handling

Run the backend tests:
```bash
cd backend
npm test
```

Verify the frontend production build:
```bash
cd client
npm run build
```

---

## Known Limitations

- **Replica set required for settlements**: Recording settlements uses MongoDB multi-document transactions, so local standalone MongoDB instances without replica set enabled will fail on that endpoint. MongoDB Atlas works out of the box.
- **SMTP fallback**: If `SMTP_USER` or `SMTP_PASS` is not configured in `backend/.env`, invites are still created and usable from the **Invites** page, and the link is logged to the backend console instead of sending an email.
- **TTL deletion timing**: MongoDB's background TTL monitor runs roughly every 60 seconds. To prevent stale invites from being accepted during that window, the backend also checks `expiresAt` explicitly and removes expired invites immediately when accessed.

---

## AI Development Experience (Code0 VS Code Extension)

I used the **Code0 VS Code Extension** during development to speed up scaffolding, review edge cases, and keep the codebase structured cleanly while making sure I understood and verified every piece of logic myself.

### Specific Tasks Where Code0 Helped

1. **MVC Backend Architecture & Integer Paise Money Handling**
   - *How it helped*: Helped structure the separation between routes, controllers, services, validators, and models, and suggested distributing rounding remainders in integer paise so expense splits always add up exactly to the total.
   - *What I independently verified*: Tested uneven splits (such as ₹10 across 3 people) and exact/percentage/shares mismatch cases via `tests/split.test.js` and confirmed zero floating-point drift.
   - *Outcome*: A clean, modular backend where every monetary calculation runs safely in integer paise.

2. **Greedy Debt Simplification Algorithm**
   - *How it helped*: Assisted in translating the balance net-sum model into a clear two-pointer greedy algorithm and separating the user-specific settlement summary (`toPay`, `toReceive`, `isSettled`) from raw group transactions.
   - *What I independently verified*: Traced the cyclic `A/B/C` example by hand and ran automated tests in `tests/debtSimplification.test.js` and `tests/balance.test.js` to confirm minimum transactions and accurate net balances.
   - *Outcome*: Reliable, explainable debt simplification served directly from dedicated API endpoints.

3. **Transactional Settlements & Concurrency Safety**
   - *How it helped*: Helped wire up Mongoose sessions with a group-level `balanceVersion` increment and partial unique index on `idempotencyKey` to protect against race conditions and duplicate requests.
   - *What I independently verified*: Added a concurrent settlement test firing two simultaneous payments against the remaining balance using `MongoMemoryReplSet` and verified that exactly one succeeds (`201`) and the other is rejected (`400`).
   - *Outcome*: Consistent balances even under concurrent payment requests, with overpayment and duplicate prevention built in.

4. **Nodemailer Invitations with 2-Day MongoDB TTL Expiry**
   - *How it helped*: Assisted with setting up the `Invite` model, Nodemailer email transport, graceful fallback when SMTP credentials are missing, and the frontend **Invites** page and modal tabs.
   - *What I independently verified*: Confirmed the MongoDB TTL index (`expiresAt: 1, expireAfterSeconds: 0`) via `tests/invite.test.js`, verified expired invites return `410 Gone`, and checked that accepting/declining an invite updates the sidebar badge immediately via Zustand.
   - *Outcome*: A complete email invitation flow with automatic cleanup after 2 days.

5. **Frontend Edge-Case Audit & Debugging**
   - *How it helped*: Helped identify subtle UI state bugs such as a stale sidebar invite badge after responding to an invite, missing default share values when re-checking a participant in `SHARES` mode, and missing 2-decimal validation in the settle-up modal.
   - *What I independently verified*: Fixed each issue, added a pending invites management card on the group details page, and ran `npm run build` plus the full backend test suite to confirm everything works together cleanly.
   - *Outcome*: A responsive, stable React UI with proper loading, empty, and error states across every page.
