# Ignite — Event Ticket Booking System

**One-line pitch:** A full-stack Event Ticket Booking System built with FastAPI, MongoDB Atlas, React, Vite, and Tailwind CSS — featuring atomic transaction-backed seat reservations, idempotent bookings, partial seat cancellation, and a print-poster UI.

- **Live Frontend (Vercel):** https://ignite-sp-12.vercel.app
- **Live Backend API Docs (Render):** https://event-ticket-booking-system-c0xd.onrender.com/docs

---

## Screenshots

### Landing / Login
![Ignite Login](docs/screenshots/login.png)

### Upcoming Events & Search
![Ignite Events Dashboard](docs/screenshots/events.png)

### Booking Side Panel & Printed Stub
![Ignite Booking Dialog](docs/screenshots/booking-dialog.png)

### My Bookings & Partial/Full Cancellation
![Ignite My Bookings](docs/screenshots/my-bookings.png)

### Admin Event Ledger
![Ignite Admin Ledger](docs/screenshots/admin-events.png)

---

## Architecture

```mermaid
flowchart LR
    UI["React + Vite + Tailwind SPA (Vercel)"] -->|"HTTPS + JWT + Idempotency-Key"| Routes["FastAPI Routes (app/routes/)"]
    Routes -->|"Pydantic Schemas (app/schemas/)"| Services["Business Services (app/services/)"]
    Services -->|"session.with_transaction"| Repos["Repositories (app/repositories/)"]
    Repos -->|"PyMongo AsyncMongoClient"| DB["MongoDB Atlas (users, events, bookings)"]
```

- **`app/routes/`**: HTTP routing, status codes, and auth dependencies (`require_user`, `require_admin`).
- **`app/services/`**: Business rules, Argon2 hashing, JWT signing, atomic booking/cancellation transactions.
- **`app/repositories/`**: All MongoDB queries, atomic conditional updates, and unique index error translation.
- **`app/schemas/`**: Strict Pydantic v2 input/output validation (`StrictInt`, timezone-aware datetimes, `extra="forbid"`).

---

## Build Story (Including the Mistakes)

1. **Skeleton & Strict TDD Foundation**: Started with `AGENTS.md`, `.gitignore`, `/api/health`, `POST /api/auth/register`, `POST /api/auth/login`, `require_user`/`require_admin`, `POST /api/events`, and `GET /api/events` + `/api/events/search` using Red–Green TDD cycles.
2. **Where I Rushed Ahead**: For booking (`POST /api/events/{id}/book`), cancellation, admin management, and the React frontend, I switched to build-first before writing tests, then went back to add full backend integration tests (including 100 simultaneous booking requests on 10 seats) and Vitest frontend component tests.
3. **Real Bugs Caught & Fixed**:
   - **Hosted `"Load failed"` on login**: Caused by `VITE_API_URL` being blocked as a `Secret` in Vercel (had to switch visibility to `Config` and redeploy) plus `FRONTEND_ORIGIN` CORS configuration on Render.
   - **Render MongoDB Atlas startup crash**: Resolved by adding `0.0.0.0/0` in Atlas Network Access for Render's dynamic IPs.
   - **GitHub Actions CI MongoDB failure**: Docker's `rs.initiate()` advertised the container ID instead of `localhost:27017`, fixed in `.github/workflows/ci.yml`.
   - **Partial cancellation visibility**: Cancelling 2 of 5 seats initially left no entry under *Past or Cancelled* — fixed by inserting a `cancelled` record inside the same transaction.

---

## Design Decisions & Limitations

### Design Decisions
- **No overselling**: `decrement_seats_if_available` uses an atomic conditional `find_one_and_update` (`starts_at > now` and `seats_available >= tickets`) inside `session.with_transaction`.
- **Idempotency**: Optional `Idempotency-Key` header backed by a unique partial index on `(user_id, idempotency_key)` so repeated requests return the original booking and mismatched details return `409`.
- **Money & time**: `ticket_price` accepts rupees with at most 2 decimal places and is stored as integer `price_paise`; `starts_at` requires a timezone and is stored in UTC.
- **Database-verified roles**: `require_user` reads the user's current `role` from MongoDB on every request instead of trusting the JWT payload.
- **Seat & delete protection**: `PUT /api/events/{id}` forbids `seats_available` (`422`); only `POST /api/events/{id}/add-seats` changes seats. `DELETE /api/events/{id}` returns `409` if confirmed bookings exist, while cancelled bookings retain `event_name`.

### Limitations
- **In-memory login rate limiter**: Tracks failed attempts (5 per email+IP, 10 per email in 15 minutes) in memory, so counts reset on server restart and are per worker process.
- **Render free-tier cold start**: The first request after ~15 minutes of inactivity can take 30–50 seconds while the backend wakes up.

---

## Local Setup

### 1. Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Fill in your values in backend/.env
uvicorn app.main:app --reload
```

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env
# Set VITE_API_URL if not using http://localhost:8000
npm run dev
```

### 3. Admin & Seed Scripts
Run from `backend/` using the virtual environment:
```bash
# Create or promote an admin (prompts for name, email, and hidden password via getpass)
.venv/bin/python -m scripts.create_admin

# Seed 8 varied future demo events without duplicates
.venv/bin/python -m scripts.seed_events
```

### Environment Variable Names
- **Backend (`backend/.env`)**: `MONGODB_URI`, `DATABASE_NAME`, `JWT_SECRET`, `FRONTEND_ORIGIN`
- **Frontend (`frontend/.env`)**: `VITE_API_URL`

---

## Business Rules Traceability

| Business Rule | Test File | Test Function(s) |
| --- | --- | --- |
| Health check returns 200 when DB reachable, 503 when unreachable | `backend/tests/test_health.py` | `test_health_returns_ok_when_database_is_reachable`, `test_health_returns_503_when_database_is_unreachable` |
| Registration assigns `user`, omits password/hash, stores Argon2 hash | `backend/tests/test_auth_register.py` | `test_register_success_returns_201_with_user_fields_and_no_password`, `test_register_stores_password_as_argon2_hash` |
| Registration rejects duplicate email (any case), invalid email, blank name, short/long password, and `role` | `backend/tests/test_auth_register.py` | `test_register_duplicate_email_any_case_returns_409`, `test_register_invalid_email_returns_422`, `test_register_blank_name_returns_422`, `test_register_password_under_8_chars_returns_422`, `test_register_password_over_128_chars_returns_422`, `test_register_sending_role_field_returns_422` |
| Login returns JWT + user; wrong password & unknown email share 401; rate limits after 5 failures | `backend/tests/test_auth_login.py` | `test_login_success_returns_token_and_user`, `test_login_wrong_password_and_unknown_email_give_same_401_message`, `test_login_rate_limits_after_5_failed_attempts_for_same_email_and_ip` |
| Auth dependencies reject missing/bad/expired tokens (401), read role from DB (403), support `create_or_promote_admin` | `backend/tests/test_auth_dependencies.py` | `test_require_user_and_admin_reject_missing_token_with_401`, `test_require_user_and_admin_reject_bad_token_with_401`, `test_require_user_and_admin_reject_expired_token_with_401`, `test_normal_user_allowed_on_user_route_and_forbidden_on_admin_route`, `test_admin_route_reads_role_from_database_not_from_token`, `test_admin_user_allowed_on_admin_route`, `test_create_or_promote_admin_promotes_existing_user` |
| Event creation is admin-only, enforces unique trimmed/case-insensitive code, validates fields/price/seats/timezone | `backend/tests/test_events_create.py` | `test_create_event_admin_returns_201`, `test_create_event_normal_user_returns_403`, `test_create_event_without_token_returns_401`, `test_create_event_duplicate_code_any_case_returns_409_with_clear_message`, `test_create_event_blank_fields_return_422`, `test_create_event_negative_price_returns_422`, `test_create_event_negative_or_decimal_seats_return_422`, `test_create_event_date_without_timezone_returns_422` |
| List & search require login, return upcoming soonest first, escape regex, reject min > max, ignore blank search | `backend/tests/test_events_search.py` | `test_list_and_search_require_login`, `test_list_events_returns_only_upcoming_soonest_first`, `test_search_by_partial_name_and_venue_ignoring_case`, `test_search_by_category_date_range_price_range_and_combined`, `test_search_treats_special_regex_characters_as_plain_text`, `test_search_min_greater_than_max_returns_422`, `test_blank_name_search_returns_all_upcoming_events` |
| Add seats, update event (forbids `seats_available`, rejects duplicate code), delete protection | `backend/tests/test_events_manage.py` | `test_add_seats_admin_succeeds_and_user_forbidden`, `test_add_seats_invalid_values_return_422`, `test_add_seats_unknown_or_bad_id_returns_404`, `test_update_event_admin_only_and_rejects_seats_and_duplicate_code`, `test_delete_event_protection_blocks_confirmed_bookings_and_allows_unbooked` |
| Booking validates tickets, rejects past/sold-out/unknown events, prevents overselling under 100 concurrent requests, enforces `Idempotency-Key` per user | `backend/tests/test_bookings_book.py` | `test_book_requires_login`, `test_book_success_lowers_seats_stores_fields_and_keeps_total_after_price_change`, `test_book_invalid_ticket_counts_return_422`, `test_book_more_than_available_returns_409_and_changes_nothing`, `test_book_past_event_returns_409_and_changes_nothing`, `test_book_unknown_or_bad_id_returns_404`, `test_book_100_simultaneous_requests_on_10_seats_exactly_10_succeed`, `test_book_idempotency_key_returns_original_and_rejects_mismatched_details`, `test_book_5_simultaneous_requests_with_same_idempotency_key_book_once`, `test_same_idempotency_key_for_two_users_makes_two_bookings` |
| My Bookings newest first; cancel is owner-only, before start, once (full or partial), returns seats, preserves name after delete | `backend/tests/test_bookings_manage.py` | `test_my_bookings_requires_login`, `test_my_bookings_returns_newest_first_with_event_details_and_can_cancel`, `test_cancel_booking_owner_only_once_returns_seats_and_keeps_name_after_delete`, `test_cancel_booking_after_event_started_returns_409`, `test_cancel_unknown_booking_returns_404`, `test_partial_cancel_returns_chosen_seats_and_keeps_remaining_confirmed` |
| CORS & security headers (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`) | `backend/tests/test_security_headers.py` | `test_security_headers_present_on_responses`, `test_cors_allows_configured_origin_and_blocks_unknown_origin` |
| Frontend UI (Register, Login, Ticket Card, Booking Dialog stepper & `Idempotency-Key`, My Bookings partial/full cancel) | `frontend/src/test/*.test.jsx` | `RegisterPage.test.jsx`, `LoginPage.test.jsx`, `EventTicketCard.test.jsx`, `BookingDialog.test.jsx`, `MyBookingsPage.test.jsx` |

---

## Test Report

### Backend (`test-report-backend.txt`)
```text
Name                                     Stmts   Miss  Cover   Missing
----------------------------------------------------------------------
app/__init__.py                              0      0   100%
app/config.py                               16      0   100%
app/database.py                             34      2    94%   48-49
app/main.py                                 38      0   100%
app/rate_limit.py                           41      0   100%
app/repositories/__init__.py                 0      0   100%
app/repositories/booking_repository.py      35      4    89%   53-54, 63, 79
app/repositories/event_repository.py        54      7    87%   33, 56, 64, 71-72, 99-100
app/repositories/user_repository.py         22      3    86%   20, 26-27
app/routes/__init__.py                       0      0   100%
app/routes/auth.py                          28      0   100%
app/routes/bookings.py                      22      0   100%
app/routes/events.py                        61      1    98%   108
app/schemas/__init__.py                      0      0   100%
app/schemas/auth.py                         25      0   100%
app/schemas/booking.py                      19      0   100%
app/schemas/event.py                       100      7    93%   53, 87, 95, 103, 110, 117, 119
app/security.py                             33      2    94%   40, 60
app/services/__init__.py                     0      0   100%
app/services/auth_service.py                38      0   100%
app/services/booking_service.py            104     10    90%   44, 88-89, 123-130, 209
app/services/event_service.py               88      3    97%   35, 128, 146
----------------------------------------------------------------------
TOTAL                                      758     39    95%
======================== 75 passed in 226.17s (0:03:46) ========================
```

### Frontend (`cd frontend && npm test && npm run build`)
- Vitest: **5 test files, 9 tests passed**
- Vite production build: **passed**

---

## My AI Usage

- **Tools used**: **Claude** (planning, architectural explanations, and reviewing requirements) and **Antigravity** (generating backend/frontend code, tests, CI workflow, and debugging).
- **How they were used**: Used Claude to plan the data model, SOLID folder structure, and TDD steps; used Antigravity inside the IDE to scaffold and implement the FastAPI routes/services/repositories, pytest suite, React + Tailwind print-poster UI, and Vitest tests.
- **Prompt history (`prompts/`)**:
  - `prompts/claude-planning-chat.md` — public share link to the Claude planning session.
  - `prompts/antigravity-part1.jsonl` — unedited Antigravity conversation transcript.

### Personal Reflection
Having almost little to no previous experience building with both FastAPI and MongoDB, AI had me get up to speed on this quite quickly as Antigravity wrote most of the boilerplates, tests, and React screens, with Claude telling me why each was necessary. The backend code at first used red-green TDD but later I rushed things too far and coded the booking system and the screens before adding any tests to it. Debugging my login process that would just say "Load failed" helped me realize that AI's output is only trustworthy once I run it myself.
