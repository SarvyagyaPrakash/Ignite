import { useRef, useState } from "react";
import { bookEvent } from "../api/client";

function formatEventDate(isoString) {
  const date = new Date(isoString);
  return {
    dateLabel: date.toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    timeLabel: date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export default function EventTicketCard({ event, onBooked }) {
  const [tickets, setTickets] = useState(1);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const pendingAttemptRef = useRef(null);

  const { dateLabel, timeLabel } = formatEventDate(event.starts_at);
  const soldOut = event.seats_available <= 0;
  const hasStarted = new Date(event.starts_at) <= new Date();
  const disabled = soldOut || hasStarted || booking;

  const parsedTickets = Number(tickets);
  const validTickets =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 1;
  const totalPrice = (validTickets * Number(event.ticket_price)).toFixed(2);

  const handleBook = async () => {
    setError("");
    setSuccess("");

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError("Please enter a whole number of tickets (at least 1).");
      return;
    }

    const existingAttempt = pendingAttemptRef.current;
    const idempotencyKey =
      existingAttempt &&
      existingAttempt.eventId === event.id &&
      existingAttempt.tickets === parsedTickets
        ? existingAttempt.key
        : crypto.randomUUID();

    pendingAttemptRef.current = {
      key: idempotencyKey,
      eventId: event.id,
      tickets: parsedTickets,
    };

    setBooking(true);
    try {
      const result = await bookEvent(event.id, parsedTickets, idempotencyKey);
      pendingAttemptRef.current = null;
      setSuccess(
        `Booked ${result.tickets} ticket(s) — Total ₹${Number(
          result.total_price
        ).toFixed(2)}`
      );
      if (onBooked) {
        await onBooked();
      }
    } catch (err) {
      setError(err.message || "Booking failed");
    } finally {
      setBooking(false);
    }
  };

  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:shadow-md sm:flex-row">
      {/* Left accent stripe */}
      <div className="h-2 w-full bg-amber-600 sm:h-auto sm:w-2.5 sm:shrink-0" />

      {/* Main ticket body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-800 ring-1 ring-amber-200">
              {event.category}
            </span>
            <span className="font-mono text-xs font-medium uppercase tracking-wider text-stone-400">
              #{event.code}
            </span>
          </div>

          <h2 className="mt-3 text-xl font-bold tracking-tight text-stone-900">
            {event.name}
          </h2>
          <p className="mt-1 text-sm font-medium text-stone-600">
            {event.venue}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-100 pt-3 text-xs text-stone-500">
          <span className="font-medium text-stone-700">{dateLabel}</span>
          <span>{timeLabel}</span>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
          >
            {success}
          </div>
        )}
      </div>

      {/* Perforated divider with ticket notches */}
      <div className="relative flex items-center justify-center border-t-2 border-dashed border-stone-200 sm:border-t-0 sm:border-l-2">
        <span
          aria-hidden="true"
          className="ticket-notch-top -left-2.5 -top-2.5 hidden sm:block"
        />
        <span
          aria-hidden="true"
          className="ticket-notch-bottom -bottom-2.5 -left-2.5 hidden sm:block"
        />
      </div>

      {/* Right stub */}
      <div className="flex flex-col justify-between gap-3 bg-stone-50/70 p-5 sm:w-52 sm:shrink-0">
        <div className="flex items-center justify-between sm:block sm:text-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Ticket Price
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-stone-900">
              ₹{Number(event.ticket_price).toFixed(2)}
            </p>
          </div>

          <div className="sm:mt-2">
            {soldOut ? (
              <span className="inline-flex rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
                Sold Out
              </span>
            ) : hasStarted ? (
              <span className="inline-flex rounded-full bg-stone-200 px-3 py-1 text-xs font-semibold text-stone-700">
                Started
              </span>
            ) : (
              <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                {event.seats_available} seats left
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-stone-200/80 pt-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`tickets-${event.id}`}
              className="text-xs font-medium text-stone-600"
            >
              Tickets
            </label>
            <input
              id={`tickets-${event.id}`}
              type="number"
              min={1}
              max={Math.max(1, event.seats_available)}
              step={1}
              disabled={disabled}
              value={tickets}
              onChange={(e) => setTickets(e.target.value)}
              className="w-20 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-right text-sm font-medium outline-none focus:border-amber-600 disabled:bg-stone-100"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-stone-600">
            <span>Total</span>
            <span className="font-bold text-stone-900">₹{totalPrice}</span>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={handleBook}
            className="w-full rounded-xl bg-amber-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
          >
            {booking
              ? "Booking..."
              : soldOut
              ? "Sold Out"
              : hasStarted
              ? "Event Started"
              : "Book"}
          </button>
        </div>
      </div>
    </article>
  );
}
