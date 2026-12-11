import { useEffect, useRef, useState } from "react";
import { bookEvent } from "../api/client";

export default function BookingDialog({ event, onClose, onSuccess }) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const pendingAttemptRef = useRef(null);

  useEffect(() => {
    setTickets(1);
    setError("");
    pendingAttemptRef.current = null;
  }, [event?.id]);

  useEffect(() => {
    if (!event) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [event, submitting, onClose]);

  if (!event) return null;

  const maxSeats = Math.max(1, event.seats_available);
  const parsed = Number(tickets);
  const validQty = Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
  const liveTotal = (validQty * Number(event.ticket_price)).toFixed(2);

  const stepTickets = (delta) => {
    setError("");
    setTickets((prev) => {
      const next = Number(prev) + delta;
      if (next < 1) return 1;
      if (next > maxSeats) return maxSeats;
      return next;
    });
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setError("");

    if (!Number.isInteger(parsed) || parsed < 1) {
      setError("Ticket count must be a whole number of at least 1.");
      return;
    }

    const existing = pendingAttemptRef.current;
    const idempotencyKey =
      existing && existing.eventId === event.id && existing.tickets === parsed
        ? existing.key
        : crypto.randomUUID();

    pendingAttemptRef.current = {
      key: idempotencyKey,
      eventId: event.id,
      tickets: parsed,
    };

    setSubmitting(true);
    try {
      const booking = await bookEvent(event.id, parsed, idempotencyKey);
      pendingAttemptRef.current = null;
      await onSuccess(booking);
    } catch (err) {
      setError(err.message || "Booking failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-dialog-title"
        className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-600">
              Confirm Tickets
            </p>
            <h2
              id="booking-dialog-title"
              className="mt-1 text-xl font-bold text-stone-900"
            >
              {event.name}
            </h2>
            <p className="mt-0.5 text-sm text-stone-500">
              {event.venue} • {event.seats_available} seats available
            </p>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
          >
            ✕
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleConfirmBooking} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="dialog-ticket-count"
              className="block text-sm font-medium text-stone-700"
            >
              Number of Tickets
            </label>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                disabled={submitting || validQty <= 1}
                onClick={() => stepTickets(-1)}
                aria-label="Decrease ticket count"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-300 text-lg font-bold text-stone-700 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:opacity-40"
              >
                −
              </button>
              <input
                id="dialog-ticket-count"
                type="number"
                min={1}
                max={maxSeats}
                step={1}
                required
                value={tickets}
                onChange={(e) => setTickets(e.target.value)}
                className="h-10 w-24 rounded-xl border border-stone-300 text-center text-base font-bold text-stone-900 outline-none focus-visible:border-amber-600 focus-visible:ring-2 focus-visible:ring-amber-600/30"
              />
              <button
                type="button"
                disabled={submitting || validQty >= maxSeats}
                onClick={() => stepTickets(1)}
                aria-label="Increase ticket count"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-300 text-lg font-bold text-stone-700 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-stone-50 px-4 py-3">
            <div>
              <p className="text-xs font-medium text-stone-500">
                Total ({validQty} × ₹{Number(event.ticket_price).toFixed(2)})
              </p>
              <p className="text-2xl font-extrabold text-stone-900">
                ₹{liveTotal}
              </p>
            </div>
            <span className="font-mono text-xs text-stone-400">
              #{event.code}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {submitting ? "Booking..." : `Confirm Booking (₹${liveTotal})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
