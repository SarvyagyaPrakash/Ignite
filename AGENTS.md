# AGENTS.md — Event Ticket Booking System

## Tech Stack
- **Backend**: Python 3.13, FastAPI, MongoDB Atlas with PyMongo async, `pytest`
- **Frontend**: React, Vite, Tailwind CSS, Vitest
- **Tooling**: Free tools only

## Development Process & Rules
- **Strict TDD**:
  1. Write a failing test, stop, and show it failing.
  2. Write the minimum code needed to make the test pass, then stop.
  3. Refactor if needed, then stop.
  - Always stop after each step so the user can review and commit.
- **SOLID Architecture**: Keep routes, services, and repositories strictly separate.
- **Git Safety**: Never run `git commit` or `git push`.
- **Secrets Safety**: Never read out, print, or hardcode secrets.

## API Endpoints
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/events`
- `POST /api/events`
- `GET /api/events/search` (supports `name`, `venue`, `category`, date range, price range)
- `PUT /api/events/:id`
- `DELETE /api/events/:id`
- `POST /api/events/:id/book` (`{"tickets": n}`)
- `POST /api/events/:id/add-seats` (`{"seats": n}`)
- `GET /api/bookings/me`
- `POST /api/bookings/:id/cancel`

### Auth & Authorization
- All event and booking routes require a valid JWT, including viewing events.
- Only admins can create, update, delete events, and add seats.

## Domain & Validation Rules
- **Event fields**: unique `id`, unique event `code`, `name`, `venue`, `category`, date and time, ticket price, seats available.
- Duplicate event codes are rejected on both add and update.
- Tickets and added seats must be whole numbers `>= 1`.
- Never book more tickets than seats available; failed requests must change nothing.
- Past events cannot be booked.
- **Booking fields**: user, event, tickets, total price at booking time, booking time, status (`confirmed` / `cancelled`).
- Only the booking owner can cancel a booking, only before the event starts, and only once; cancelling returns the seats to the event.

## Frontend Requirements
- Single-page application (SPA), responsive across screen sizes.
- Screens/features:
  - Register and Login
  - Upcoming events list
  - Search and filter
  - Book button with ticket count (disabled if sold out or event has already started)
  - My Bookings with Cancel button where allowed
  - Admin screens to add, update, delete events, and add seats

## Design Decisions
- **No overselling**: Use an atomic conditional update inside a database transaction.
- **Idempotency**: Use an idempotency key so a repeated booking request books only once.
- **Security**: Argon2 password hashing, short-lived JWTs, and login rate limiting.
- **Admin creation**: Registration never accepts a role; admin accounts are created via a seed script.
- **Data representation**: Money is stored as integer paise; times are stored in UTC.
- **Event deletion**: Cannot delete an event that has confirmed bookings.
- **Seat updates**: `PUT /api/events/:id` cannot change seats; only `POST /api/events/:id/add-seats` can.
- **Event codes**: Trimmed and case-insensitive.
- **Event category**: Free text, stored in lowercase.
- **Ticket price**: API accepts `ticket_price` in rupees with at most 2 decimal places, stored in the database as integer paise.
- **Event start time (`starts_at`)**: Must include a timezone; past dates may be created, but are not listed as upcoming.
- **Traceability**: A table in `README.md` maps every rule to its corresponding test.
