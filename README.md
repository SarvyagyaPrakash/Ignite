# Event Ticket Booking System (Ignite)

A full-stack Event Ticket Booking System built with FastAPI, MongoDB Atlas (PyMongo async), React, Vite, and Tailwind CSS. Users can register, sign in, browse and search upcoming events, book tickets safely without overselling, and cancel eligible bookings. Admins can create, edit, delete events, and add seats.

---

## Features

- **Authentication & Authorization**: Registration (Argon2 password hashing), JWT login (`HS256`, 60-minute expiry), logout, per-IP and per-email login rate limiting, and role-based access control (`user` vs `admin` read from the database).
- **Upcoming Events & Search**: Lists upcoming events soonest first; searches by partial name, partial venue, category, date range, and price range (with regex metacharacters escaped as plain text).
- **Safe Ticket Booking**: Atomic conditional seat updates inside a MongoDB transaction (`session.with_transaction`) to prevent overselling, plus optional `Idempotency-Key` support.
- **My Bookings & Cancellation**: Lists a user's bookings newest first with venue, event start time, and `can_cancel` status; owners can cancel before the event starts (once), returning seats in the same transaction.
- **Admin Event Management**: Add, update (without modifying seats directly), add seats, and delete events (blocked if confirmed bookings exist).
- **Responsive Ticket-Stub UI**: Date block, category colors, seats-left progress bar, Sold Out / Started states, booking modal with quantity stepper and live total, inline confirmation bars, and toast notifications.

---

## Tech Stack

- **Backend**: Python 3.13, FastAPI, MongoDB Atlas (`pymongo` async `AsyncMongoClient`), `argon2-cffi`, `PyJWT`, `pydantic-settings`, `pytest`, `pytest-cov`
- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router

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

### 3. Admin & Demo Seed Scripts
Run from `backend/` with the virtual environment active (or `.venv/bin/python`):

- **Create or promote an admin** (prompts for name, email, and hidden password via `getpass`):
  ```bash
  python -m scripts.create_admin
  ```
- **Seed 8 varied future demo events** (safe to re-run without duplicates):
  ```bash
  python -m scripts.seed_events
  ```

---

## Environment Variables

### Backend (`backend/.env`)
- `MONGODB_URI`
- `DATABASE_NAME`
- `JWT_SECRET` (minimum 32 characters)
- `FRONTEND_ORIGIN` (comma-separated allowed origins, defaults to `http://localhost:5173,http://127.0.0.1:5173`)

### Frontend (`frontend/.env`)
- `VITE_API_URL` (defaults to `http://localhost:8000`)

---

## Design Decisions

- **SOLID Layering**: Routes (`app/routes/`), business logic (`app/services/`), database access (`app/repositories/`), and validation schemas (`app/schemas/`) are kept strictly separate.
- **No Overselling**: Bookings use an atomic conditional `find_one_and_update` (`seats_available >= tickets` and `starts_at > now`) inside `session.with_transaction`.
- **Idempotency**: Optional `Idempotency-Key` header backed by a unique partial index on `(user_id, idempotency_key)` in MongoDB; repeated identical requests return the original booking, while mismatched payloads return `409`.
- **Money & Time Representation**: Prices are accepted in rupees (up to 2 decimal places) and stored as integer paise; datetimes require a timezone and are normalized to UTC.
- **Normalized Codes & Categories**: Event codes are trimmed and stored lowercase (unique index); categories are stored lowercase.
- **Database-Verified Roles**: `require_user` and `require_admin` read the user's current role from MongoDB rather than trusting the JWT role claim.
- **Seat Protection**: `PUT /api/events/{id}` forbids `seats_available`; only `POST /api/events/{id}/add-seats` can add seats.
- **Delete Protection**: Deleting an event runs in a transaction and returns `409` if any confirmed bookings exist; cancelled bookings preserve `event_name`.

---

## Limitations

- **In-memory rate limiter**: Login rate limiting (5 per email+IP, 10 per email per 15 minutes) is stored in memory, so it resets on server restart and is per worker process.
- **Screenshots**: Visual screenshots in `docs/screenshots/` need to be captured and saved before final submission.

---

## Business Rules Traceability

| Business Rule | Test File | Test Function(s) |
| --- | --- | --- |
| Health check returns 200 when DB reachable, 503 when unreachable | `backend/tests/test_health.py` | `test_health_returns_ok_when_database_is_reachable`, `test_health_returns_503_when_database_is_unreachable` |
| Registration creates `user` role, omits password/hash, stores Argon2 hash | `backend/tests/test_auth_register.py` | `test_register_success_returns_201_with_user_fields_and_no_password`, `test_register_stores_password_as_argon2_hash` |
| Registration rejects duplicate email (any case), invalid email, blank name, short/long password, and `role` field | `backend/tests/test_auth_register.py` | `test_register_duplicate_email_any_case_returns_409`, `test_register_invalid_email_returns_422`, `test_register_blank_name_returns_422`, `test_register_password_under_8_chars_returns_422`, `test_register_password_over_128_chars_returns_422`, `test_register_sending_role_field_returns_422` |
| Login returns JWT + user; wrong password & unknown email share 401 message; rate limits after 5 failures | `backend/tests/test_auth_login.py` | `test_login_success_returns_token_and_user`, `test_login_wrong_password_and_unknown_email_give_same_401_message`, `test_login_rate_limits_after_5_failed_attempts_for_same_email_and_ip` |
| Auth dependencies reject missing/bad/expired tokens (401), enforce admin role from DB (403), and support `create_or_promote_admin` | `backend/tests/test_auth_dependencies.py` | `test_require_user_and_admin_reject_missing_token_with_401`, `test_require_user_and_admin_reject_bad_token_with_401`, `test_require_user_and_admin_reject_expired_token_with_401`, `test_normal_user_allowed_on_user_route_and_forbidden_on_admin_route`, `test_admin_route_reads_role_from_database_not_from_token`, `test_admin_user_allowed_on_admin_route`, `test_create_or_promote_admin_promotes_existing_user` |
| Event creation is admin-only, enforces unique trimmed/case-insensitive code, validates fields/price/seats/timezone | `backend/tests/test_events_create.py` | `test_create_event_admin_returns_201`, `test_create_event_normal_user_returns_403`, `test_create_event_without_token_returns_401`, `test_create_event_duplicate_code_any_case_returns_409_with_clear_message`, `test_create_event_blank_fields_return_422`, `test_create_event_negative_price_returns_422`, `test_create_event_negative_or_decimal_seats_return_422`, `test_create_event_date_without_timezone_returns_422` |
| List & search require login, return upcoming soonest first, filter safely, escape regex, reject min > max | `backend/tests/test_events_search.py` | `test_list_and_search_require_login`, `test_list_events_returns_only_upcoming_soonest_first`, `test_search_by_partial_name_and_venue_ignoring_case`, `test_search_by_category_date_range_price_range_and_combined`, `test_search_treats_special_regex_characters_as_plain_text`, `test_search_min_greater_than_max_returns_422` |
| Add seats (admin only, strict 1..1,000,000), update event (forbids `seats_available`, rejects duplicate code), delete protection | `backend/tests/test_events_manage.py` | `test_add_seats_admin_succeeds_and_user_forbidden`, `test_add_seats_invalid_values_return_422`, `test_add_seats_unknown_or_bad_id_returns_404`, `test_update_event_admin_only_and_rejects_seats_and_duplicate_code`, `test_delete_event_protection_blocks_confirmed_bookings_and_allows_unbooked` |
| Booking validates tickets, rejects past/sold-out/unknown events, preserves total price, prevents overselling under 100 concurrent requests, enforces `Idempotency-Key` | `backend/tests/test_bookings_book.py` | `test_book_requires_login`, `test_book_success_lowers_seats_stores_fields_and_keeps_total_after_price_change`, `test_book_invalid_ticket_counts_return_422`, `test_book_more_than_available_returns_409_and_changes_nothing`, `test_book_past_event_returns_409_and_changes_nothing`, `test_book_unknown_or_bad_id_returns_404`, `test_book_100_simultaneous_requests_on_10_seats_exactly_10_succeed`, `test_book_idempotency_key_returns_original_and_rejects_mismatched_details`, `test_book_5_simultaneous_requests_with_same_idempotency_key_book_once` |
| My Bookings lists newest first with venue/time/`can_cancel`; cancel is owner-only, before start, once (full or partial seats), returns seats, keeps name after event deletion | `backend/tests/test_bookings_manage.py` | `test_my_bookings_requires_login`, `test_my_bookings_returns_newest_first_with_event_details_and_can_cancel`, `test_cancel_booking_owner_only_once_returns_seats_and_keeps_name_after_delete`, `test_cancel_booking_after_event_started_returns_409`, `test_cancel_unknown_booking_returns_404`, `test_partial_cancel_returns_chosen_seats_and_keeps_remaining_confirmed` |
| CORS & security headers (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`) | `backend/tests/test_security_headers.py` | `test_security_headers_present_on_responses`, `test_cors_allows_configured_origin_and_blocks_unknown_origin` |
| Frontend SPA (login, ticket card, booking dialog stepper & `Idempotency-Key`, partial/full cancel in My Bookings) | `frontend/src/test/*.test.jsx` | `LoginPage.test.jsx`, `EventTicketCard.test.jsx`, `BookingDialog.test.jsx`, `MyBookingsPage.test.jsx` |

---

## Screenshots

*(Add screenshots to `docs/screenshots/` before final submission:)*
- Login & Register: `docs/screenshots/login.png`
- Upcoming Events & Search: `docs/screenshots/events.png`
- Booking Dialog: `docs/screenshots/booking-dialog.png`
- My Bookings: `docs/screenshots/my-bookings.png`
- Admin Manage Events: `docs/screenshots/admin-events.png`

---

## My AI Usage

- **Tools used**: Antigravity and Claude wrote most of the code in this repository.
- **Workflow**: Work up through event listing and search was developed test-first (TDD RED → GREEN). From ticket booking onwards, as well as the React frontend screens, implementation was built first and backend tests were added afterwards. Prompt history is recorded in `prompts/`.
- **Personal Reflection**: `[TODO: Write your personal reflection here before submitting.]`
