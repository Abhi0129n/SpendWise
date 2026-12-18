# SpendWise – Intelligent Expense Tracker

**SpendWise** is a full-stack personal finance and expense tracking web application designed to help users record, categorize, and understand their spending habits cleanly and efficiently.

> **Status:** Initial project skeleton — application features are not yet implemented.

---

## Technology Stack

- **Frontend:** React.js (Vite)
- **Styling:** Tailwind CSS *(to be configured)*
- **Backend:** Python with FastAPI & SQLAlchemy
- **Database:** PostgreSQL (Supabase) with Alembic migrations
- **Version Control:** Git & GitHub

---

## Project Structure

```text
SpendWise/
├── frontend/               # React + Vite frontend application
│   ├── public/             # Static assets served as-is
│   ├── src/
│   │   ├── assets/         # Images, icons, fonts, and media
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Route-level page components
│   │   ├── layouts/        # Shared page layouts (navigation, shells)
│   │   ├── services/       # API client and HTTP request modules
│   │   ├── hooks/          # Custom React hooks
│   │   └── utils/          # Frontend helper functions and formatters
│   └── .env.example        # Frontend environment variable template
├── backend/                # FastAPI backend service
│   ├── app/
│   │   ├── routes/         # API endpoint routers
│   │   ├── models/         # Database ORM models
│   │   ├── schemas/        # Pydantic validation schemas
│   │   ├── services/       # Business logic and ML orchestration
│   │   ├── core/           # Config, security, and shared core helpers
│   │   │   ├── config.py   # Pydantic settings & DATABASE_URL configuration
│   │   │   └── security.py # Password hashing, JWT helpers, and auth dependency
│   │   ├── main.py         # FastAPI app initialization & health check
│   │   └── database.py     # PostgreSQL SQLAlchemy engine & session setup
│   ├── tests/              # Existing backend unit/integration tests
│   ├── alembic.ini         # Alembic configuration pointing to database/migrations
│   ├── requirements.txt    # Python dependencies
│   └── .env.example        # Backend environment variable template
├── ml/                     # Machine learning modules (separate from API routes)
│   ├── data/               # Dataset documentation and safe sample data
│   ├── preprocessing/      # Data cleaning and feature engineering
│   ├── categorisation/     # Expense category prediction
│   ├── forecasting/        # Time-series expense forecasting
│   ├── anomaly_detection/  # Unusual spending detection
│   ├── clustering/         # Spending behaviour analysis and K-Means
│   ├── recommendations/    # Personalised spending recommendations
│   ├── explainability/     # SHAP-based model explanations
│   ├── evaluation/         # Model metrics and experiment reports
│   └── artifacts/          # Versioned model bundles (no secrets or raw user data)
├── database/               # Database scripts and schemas
│   ├── migrations/         # Alembic migration environment & versioned scripts
│   ├── seeds/              # Seed data scripts
│   └── schema.sql          # Base PostgreSQL / Supabase schema script
├── tests/                  # Repository-wide test suites
│   ├── backend/            # Backend API and service tests
│   ├── frontend/           # Frontend component and application tests
│   └── ml/                 # ML preprocessing, training, and evaluation tests
├── docs/                   # Project documentation
│   ├── architecture/       # System architecture documentation
│   ├── api/                # API documentation
│   ├── ml/                 # ML methodology and model documentation
│   ├── experiments/        # Experiment results and comparisons
│   └── database-architecture.md # Supabase PostgreSQL setup & schema notes
├── .env.example            # Root environment variable template
├── .gitignore              # Git ignore rules for Node, Python, and env files
└── README.md               # Project overview and setup instructions
```

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **Python** (3.10+ recommended)
- **Supabase Account** (hosted PostgreSQL) or local **PostgreSQL** (14+ recommended)
- **Git**

---

## Local Setup (Skeleton)

### 1. Environment Variables
Copy the example environment files before running either service and replace placeholder values with your Supabase PostgreSQL `DATABASE_URL` and local settings:

```bash
# Root / Backend / Frontend
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Set `DATABASE_URL` in `backend/.env` (and `.env`) using your Supabase connection string from **Project Settings → Database**:

```env
DATABASE_URL=postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
```

> Never commit real passwords, API keys, or `.env` files to Git.

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```

### 3. Backend (`backend/`)
```bash
cd backend
python -m venv .venv
# Activate on Windows PowerShell:
.venv\Scripts\Activate.ps1
# Activate on macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload
```

### 4. Database (`database/`)
You can initialize your Supabase PostgreSQL database in either of two ways:

1. **Base Schema (`database/schema.sql`)**: Paste `database/schema.sql` into the Supabase SQL Editor (or run it via `psql "$DATABASE_URL" -f database/schema.sql`) to provision the core tables (`users`, `categories`, `recurring_transactions`, `transactions`, `budgets`, `notifications`), foreign keys, and indexes.
2. **Alembic Migrations (`database/migrations/`)**: From `backend/`, run Alembic commands (which read `DATABASE_URL` from the environment):
   ```bash
   cd backend
   alembic upgrade head
   ```

See [docs/database-architecture.md](docs/database-architecture.md) for detailed connection pooling, schema design, and migration notes.

ORM and JWT testing finished 




15th dec 2026 

-45% of the overall project, and 100% of the full-stack finance MVP).

-Abhi Backend & Data Foundation (Phases 1–3): You set up the Supabase PostgreSQL schema, SQLAlchemy 2.0 ORM models, JWT authentication, and all core REST APIs (default/custom Categories, Transactions CRUD + search/filters, Budgets, and Dashboard aggregations), verified with 14 passing pytest tests.

-Tamil Frontend & Integration (Phases 4–5): Your friend built the complete React + Vite + Tailwind UI (Login, Register, Dashboard with Recharts, Transactions, Budgets, and the AI Insights layout), connected it to your live FastAPI endpoints with real Supabase data, and organized the modular ml/, docs/, and tests/ repository structure.

-What Remains (Phases 6–15): With the core web application finished and working end-to-end, your remaining work shifts directly to your AI/ML specialization—training, evaluating, and integrating the Expense Categorisation, Anomaly Detection, Expenditure Forecasting, and SHAP Explainability modules before final deployment.




18 th december 2026 

vapid pubic and private key set for notification pushing 
