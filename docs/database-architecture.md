# SpendWise Database Architecture (Supabase PostgreSQL)

## Overview

SpendWise uses **PostgreSQL** hosted on **Supabase** as its primary relational database, accessed from the FastAPI backend through **SQLAlchemy** (`psycopg2-binary`) and managed via **Alembic** migrations.

---

## Connection Architecture

- **Configuration (`backend/app/core/config.py`)**:
  `Settings` (built on `pydantic-settings`) loads `DATABASE_URL` from the environment or `.env` file and normalizes any legacy `postgres://` scheme to `postgresql://` for SQLAlchemy 2.x compatibility.
- **Engine & Session (`backend/app/database.py`)**:
  SQLAlchemy's `create_engine` is initialized with `pool_pre_ping=True`. Because managed cloud databases and Supabase connection poolers drop idle TCP connections, `pool_pre_ping=True` runs a lightweight liveness check before checking out a pooled connection so stale connections are transparently recycled.
- **Supabase Pooler vs. Direct Connection**:
  - **Runtime (`6543`, Transaction/Session Pooler)**: Use the Supabase pooler `DATABASE_URL` for FastAPI application traffic:
    ```env
    DATABASE_URL=postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
    ```
  - **Migrations (`5432`, Direct Connection or Session Mode)**: Use a direct connection (port `5432`) when running DDL migrations (`alembic upgrade head` or `psql`) to avoid transaction-pooler prepared-statement or lock restrictions:
    ```env
    DATABASE_URL=postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres
    ```

---

## Core Schema (`database/schema.sql`)

All core tables use standard PostgreSQL types (`BIGINT GENERATED ALWAYS AS IDENTITY`, `NUMERIC(12, 2)` for currency amounts, `TIMESTAMP WITH TIME ZONE` for timestamps, and `BOOLEAN` for flags):

| Table | Purpose | Key Relationships & Indexes |
| --- | --- | --- |
| `users` | Application user accounts, base currency, and status | Unique `email`; index on `is_active` |
| `categories` | System default and user-defined income/expense categories | Optional `user_id` FK → `users(id)` (`ON DELETE CASCADE`); case-insensitive unique indexes per user and for system defaults |
| `recurring_transactions` | Scheduled income/expense templates and run cadence | `user_id` FK → `users(id)`, `category_id` FK → `categories(id)`; partial index on active `next_run_date` |
| `transactions` | Individual income and expense ledger entries | `user_id` FK → `users(id)`, `category_id` FK → `categories(id)`, `recurring_transaction_id` FK → `recurring_transactions(id)`; composite index on `(user_id, transaction_date DESC)` |
| `budgets` | Category spending limits and alert thresholds | `user_id` FK → `users(id)`, `category_id` FK → `categories(id)`; index on `(user_id, is_active)` |
| `notifications` | Budget threshold alerts and user notifications | `user_id` FK → `users(id)`, `budget_id` FK → `budgets(id)`; index on `(user_id, is_read, created_at DESC)` |

An automatic `set_updated_at()` trigger function keeps `updated_at` current on row updates.

---

## Alembic Migrations (`database/migrations/`)

- `backend/alembic.ini` sets `script_location = %(here)s/../database/migrations` and `prepend_sys_path = .`.
- `database/migrations/env.py` loads `.env` files (`backend/.env` and root `.env`), resolves `DATABASE_URL` from the environment (or `app.core.config.settings`), and binds `Base.metadata` from `app.database`.

### Common Commands (run from `backend/`)

```bash
# Create a new migration after adding/updating SQLAlchemy ORM models
alembic revision --autogenerate -m "describe_change"

# Apply all pending migrations
alembic upgrade head

# Roll back the most recent migration
alembic downgrade -1
```
