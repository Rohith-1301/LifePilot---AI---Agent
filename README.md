# LifePilot AI

**Less life admin. More life.**

LifePilot AI is a full-stack, light-themed personal life administration web application that helps users manage everyday responsibilities—bills, subscriptions, renewals, documents, bookings, travel planning, and groceries—through a natural-language AI assistant with explicit human approval before sensitive actions.

---

## Key Features

- **Overview Dashboard**: Real-time summary cards, sunlit workspace hero, today's priorities, upcoming deadlines timeline, weekly activity chart (Recharts), and quick AI assistant bar.
- **AI Assistant**: Multi-turn natural-language assistant with automatic task classification, slot-filling for missing details (e.g., bill amounts or renewal dates), editable grocery drafts, and optional live LLM integration (`GEMINI_API_KEY` or `OPENAI_API_KEY`) alongside a clearly labeled Demo Mode.
- **Human Approval Center**: Mandatory explicit approval (Approve / Edit / Reject) before financial, cancellation, booking, or form submission actions, backed by an audit log.
- **My Tasks**: List, Kanban board (`To Do`, `In Progress`, `Waiting for Approval`, `Completed`), and monthly Calendar views with priority, category, due date, and status filters.
- **Bills & Payments**: Track upcoming, due-soon, overdue, and paid bills, record manual payments, and review payment history.
- **Subscriptions Manager**: Monitor monthly/annual recurring costs, service emblems, archive/restore flows, and approval-gated cancellation requests.
- **Renewals Manager**: Track insurance, passport, driving licence, and domain renewals with configurable reminder intervals.
- **Forms & Documents**: Upload files, track expiry dates, preview images, and use the AI Form Helper to review extracted fields before requesting submission approval.
- **Bookings Manager**: Organize restaurant, hotel, appointment, and event reservations with lifestyle photography.
- **Travel Planner**: Create day-by-day itineraries, clearly labeled cost estimates, and interactive travel checklists with destination photography.
- **Grocery Manager**: Manage weekly and reusable shopping lists with item-specific product thumbnails and live purchase progress.
- **Notifications & Settings**: Database-driven notifications, onboarding wizard, regional preferences (`Asia/Kolkata`, `INR`, `DD/MM/YYYY`), and one-click demo data management.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts, React Router v6
- **Backend**: Node.js, Express, TypeScript (`tsx`), Multer
- **Database**: SQLite via `sql.js` (persisted locally to `data/lifepilot.db`)

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment (Optional)

Copy `.env.example` to `.env` if you want to customize the port or connect a live LLM API key:

```bash
cp .env.example .env
```

- Leave `GEMINI_API_KEY` and `OPENAI_API_KEY` empty to run in **Demo AI Mode** (all tasks, bills, renewals, approvals, trips, and groceries still persist to SQLite).

### 3. Run Locally

```bash
npm run dev
```

- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:3001`

### 4. Production Build

```bash
npm run build
npm start
```
