# Smart Booking Service

A full-stack prototype for booking shared resources (meeting rooms, workstations) with temporary holds, Redis-based locking, and conflict protection.

## Tech Stack

- **Backend:** Python 3.13, FastAPI, SQLAlchemy 2.0 (async), Alembic, Redis, JWT
- **Frontend:** Next.js 16, TypeScript, Tailwind CSS, shadcn/ui
- **Database:** PostgreSQL 16
- **Cache / Locking:** Redis 8

## Quick Start

### Prerequisites

- Docker and Docker Compose

### Run with Docker

```bash
cd smart-booking
docker compose up --build
```

Services:

| Service  | URL                        |
|----------|----------------------------|
| Frontend | http://localhost:3000      |
| Backend  | http://localhost:8000      |
| API docs | http://localhost:8000/docs |

On first startup the backend runs Alembic migrations and seeds:

- **Admin:** `admin@booking.local` / `admin123`
- **Categories:** Переговорная комната, Рабочее место
- **Resources:** Арктика (8), Байкал (12), Десна (4)
- **Slots:** next 7 days, 09:00–18:00, 60 min intervals

### Local Development (without Docker)

**Backend:**

```bash
cd backend
uv sync
# Start PostgreSQL and Redis locally, set DATABASE_URL and REDIS_URL
alembic upgrade head
uv run python -m uvicorn app.main:app --reload --port 8000
```

**Frontend:**

```bash
cd frontend
npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

## Booking Flow

1. **Hold** — User selects a free slot → Redis `SET hold:{slot_id} NX EX 300` + DB status `hold`
2. **Confirm** — Within 5 minutes, user confirms → booking created, slot status `booked`
3. **Cancel** — User or admin cancels → booking `cancelled`, slot returns to `free`

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register |
| POST | `/api/v1/auth/login` | Login |
| GET | `/api/v1/auth/me` | Current user |
| GET | `/api/v1/resources` | List resources |
| GET | `/api/v1/slots` | List slots (filters: resource_id, date, status) |
| POST | `/api/v1/bookings/hold` | Hold a slot |
| POST | `/api/v1/bookings/confirm` | Confirm booking |
| DELETE | `/api/v1/bookings/{id}` | Cancel booking |
| GET | `/api/v1/bookings/my` | My bookings |
| GET | `/api/v1/admin/bookings` | All bookings (admin) |
| GET | `/api/v1/admin/users` | All users (admin) |

## Project Structure

```
smart-booking/
├── backend/          # FastAPI application
├── frontend/         # Next.js application
└── docker-compose.yml
```

## Environment Variables

### Backend

| Variable | Default |
|----------|---------|
| `DATABASE_URL` | `postgresql+asyncpg://booking:booking@postgres/booking` |
| `REDIS_URL` | `redis://redis:6379` |
| `SECRET_KEY` | `supersecretkey` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` |

### Frontend

| Variable | Default |
|----------|---------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` |
