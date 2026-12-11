import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { bookEvent } from "../api/client";
import {
  formatPosterDate,
  formatPrice,
  isEventSoldOut,
  isEventStarted,
} from "../utils/formatters";
import { PosterErrorBanner } from "./PosterStates";

export default function BookingDialog({ event, onClose, onSuccess }) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const pendingAttemptRef = useRef(null);

  useEffect(() => {
    setTickets(1);
    setError("");
    setConfirmedBooking(null);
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

  const { dateLabel, timeLabel } = formatPosterDate(event.starts_at);
  const soldOut = isEventSoldOut(event);
  const started = isEventStarted(event);
  const bookingDisabled = soldOut || started || submitting;

  const maxSeats = Math.max(1, event.seats_available);
  const parsed = Number(tickets);
  const validQty = Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
  const liveTotal = validQty * Number(event.ticket_price);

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
      setConfirmedBooking(booking);
      if (onSuccess) {
        await onSuccess(booking);
      }
    } catch (err) {
      setError(err.message || "Booking failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/80"
      onClick={() => !submitting && onClose()}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-detail-title"
        className="flex h-full w-full max-w-lg flex-col justify-between overflow-y-auto border-l border-pink bg-oxblood p-6 text-pink sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-start justify-between gap-4 border-b border-pink/40 pb-4">
            <div>
              <p className="mono-label text-xs text-pink/80">
                {event.category} // #{event.code}
              </p>
              <h2
                id="event-detail-title"
                className="font-poster-sub mt-2 text-2xl sm:text-3xl"
              >
                {event.name}
              </h2>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              aria-label="Close event panel"
              className="mono-label border border-pink/60 px-3 py-1.5 text-xs text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              CLOSE
            </button>
          </div>

          {/* All Event Facts */}
          <dl className="mt-5 divide-y divide-pink/25 border-y border-pink/40 text-xs uppercase tracking-wider">
            <div className="flex justify-between py-2.5">
              <dt className="text-pink/70">VENUE</dt>
              <dd className="text-right font-medium text-pink">{event.venue}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-pink/70">DATE &amp; TIME</dt>
              <dd className="text-right font-medium text-pink">
                {dateLabel} / {timeLabel}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-pink/70">TICKET PRICE</dt>
              <dd className="text-right font-medium text-pink">
                {formatPrice(event.ticket_price)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-pink/70">AVAILABILITY</dt>
              <dd className="text-right font-semibold text-pink">
                {soldOut
                  ? "SOLD OUT"
                  : started
                  ? "EVENT STARTED"
                  : `${event.seats_available} SEATS AVAILABLE`}
              </dd>
            </div>
          </dl>

          {error && (
            <div className="mt-5">
              <PosterErrorBanner message={error} />
            </div>
          )}

          {confirmedBooking ? (
            /* Printed-stub confirmation */
            <section
              aria-label="Booking confirmation stub"
              className="mt-6 border border-pink bg-ink p-5 text-pink"
            >
              <p className="mono-label text-xs text-pink/75">
                PRINTED STUB // CONFIRMED
              </p>
              <h3 className="font-poster-sub mt-2 text-2xl">
                {confirmedBooking.event_name}
              </h3>

              <div className="my-4 border-t-2 border-dashed border-pink/40" />

              <dl className="space-y-2 text-xs uppercase tracking-wider">
                <div className="flex justify-between gap-2">
                  <dt className="text-pink/65">BOOKING ID</dt>
                  <dd className="font-mono text-right">{confirmedBooking.id}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-pink/65">TICKETS</dt>
                  <dd className="text-right">{confirmedBooking.tickets}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-pink/65">TOTAL PAID</dt>
                  <dd className="text-right font-semibold">
                    {formatPrice(confirmedBooking.total_price)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-pink/65">BOOKED AT</dt>
                  <dd className="text-right">
                    {formatPosterDate(confirmedBooking.booking_time).dateLabel}{" "}
                    {formatPosterDate(confirmedBooking.booking_time).timeLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-pink/65">STATUS</dt>
                  <dd className="text-right font-semibold">
                    {confirmedBooking.status}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/bookings"
                  onClick={onClose}
                  className="mono-label border border-pink bg-oxblood px-4 py-2.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
                >
                  MY BOOKINGS -&gt;
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="mono-label border border-pink/50 px-4 py-2.5 text-xs text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
                >
                  DONE
                </button>
              </div>
            </section>
          ) : (
            <form onSubmit={handleConfirmBooking} className="mt-6 space-y-6">
              <div>
                <label
                  htmlFor="dialog-ticket-count"
                  className="mono-label block text-xs text-pink"
                >
                  TICKET QUANTITY
                </label>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={bookingDisabled || validQty <= 1}
                    onClick={() => stepTickets(-1)}
                    aria-label="Decrease ticket count"
                    className="mono-label h-11 w-11 border border-pink bg-ink text-base font-bold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    -
                  </button>
                  <input
                    id="dialog-ticket-count"
                    type="number"
                    min={1}
                    max={maxSeats}
                    step={1}
                    required
                    disabled={bookingDisabled}
                    value={tickets}
                    onChange={(e) => setTickets(e.target.value)}
                    className="no-spinner h-11 w-24 border border-pink bg-oxblood text-center text-base font-bold text-pink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:opacity-40"
                  />
                  <button
                    type="button"
                    disabled={bookingDisabled || validQty >= maxSeats}
                    onClick={() => stepTickets(1)}
                    aria-label="Increase ticket count"
                    className="mono-label h-11 w-11 border border-pink bg-ink text-base font-bold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border border-pink/40 bg-ink p-4">
                <span className="mono-label text-xs text-pink/75">
                  LIVE TOTAL ({validQty} X {formatPrice(event.ticket_price)})
                </span>
                <span className="font-poster-sub text-2xl text-pink">
                  {formatPrice(liveTotal)}
                </span>
              </div>

              <button
                type="submit"
                disabled={bookingDisabled}
                className="mono-label w-full border border-pink bg-ink px-5 py-3.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting
                  ? "CONFIRMING BOOKING..."
                  : soldOut
                  ? "SOLD OUT"
                  : started
                  ? "EVENT STARTED"
                  : `CONFIRM BOOKING (${formatPrice(liveTotal)}) ->`}
              </button>
            </form>
          )}
        </div>

        <p className="mono-label mt-6 border-t border-pink/25 pt-4 text-[10px] text-pink/60">
          PRESS ESC TO CLOSE PANEL
        </p>
      </aside>
    </div>
  );
}
