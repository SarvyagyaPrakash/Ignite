import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { cancelBooking, listMyBookings } from "../api/client";
import {
  PosterEmptyState,
  PosterErrorBanner,
  PosterLoadingGrid,
} from "../components/PosterStates";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatPosterDate, formatPrice } from "../utils/formatters";
import { downloadIgniteTicket } from "../utils/ticketGenerator";

function BookingStubCard({
  booking,
  isConfirming,
  isCancelling,
  cancelCount,
  onChangeCancelCount,
  onRequestCancel,
  onDownloadTicket,
  onKeep,
  onConfirmCancel,
}) {
  const bookedAt = formatPosterDate(booking.booking_time);
  const eventAt = formatPosterDate(booking.starts_at);
  const unitPrice = booking.tickets > 0 ? booking.total_price / booking.tickets : 0;

  return (
    <article className="border border-pink/45 bg-ink text-pink">
      <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
        <div>
          <p className="mono-label text-xs text-pink/75">
            STATUS: {booking.status.toUpperCase()} // BOOKED {bookedAt.dateLabel}
          </p>
          <h3 className="font-poster-sub mt-2 text-2xl text-pink">
            {booking.event_name}
          </h3>
          <p className="mt-1 text-xs uppercase tracking-wider text-pink/80">
            {booking.venue || "VENUE UNAVAILABLE"} — {eventAt.dateLabel} /{" "}
            {eventAt.timeLabel}
          </p>
        </div>

        <div className="sm:text-right">
          <p className="mono-label text-xs text-pink/75">
            {booking.tickets} {booking.tickets === 1 ? "TICKET" : "TICKETS"}
          </p>
          <p className="font-poster-sub mt-1 text-2xl text-pink">
            {formatPrice(booking.total_price)}
          </p>
        </div>
      </div>

      {/* Perforated divider */}
      <div className="border-t-2 border-dashed border-pink/35" />

      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs uppercase tracking-wider">
        <span className="font-mono text-pink/65">ID: {booking.id}</span>

        <div className="flex flex-wrap items-center gap-2">
          {booking.status === "confirmed" && (
            <button
              type="button"
              onClick={() => onDownloadTicket(booking)}
              className="mono-label border border-pink/70 bg-ink px-4 py-2 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              DOWNLOAD TICKET -&gt;
            </button>
          )}
          {booking.can_cancel && !isConfirming && (
            <button
              type="button"
              disabled={isCancelling}
              onClick={() => onRequestCancel(booking)}
              className="mono-label border border-pink bg-oxblood px-4 py-2 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:opacity-50"
            >
              {isCancelling ? "CANCELLING..." : "CANCEL ->"}
            </button>
          )}
        </div>
      </div>

      {isConfirming && (
        <div className="flex flex-col gap-4 border-t border-pink bg-oxblood px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mono-label text-xs text-pink">
              SELECT SEATS TO CANCEL (1 TO {booking.tickets}) — REFUND{" "}
              {formatPrice(unitPrice * cancelCount)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isCancelling || cancelCount <= 1}
                onClick={() => onChangeCancelCount(Math.max(1, cancelCount - 1))}
                aria-label="Decrease seats to cancel"
                className="mono-label h-9 w-9 border border-pink bg-ink text-sm font-bold text-pink hover:bg-pink hover:text-ink disabled:opacity-40"
              >
                -
              </button>
              <input
                aria-label="Seats to cancel"
                type="number"
                min={1}
                max={booking.tickets}
                step={1}
                disabled={isCancelling}
                value={cancelCount}
                onChange={(e) => {
                  const val = Math.max(
                    1,
                    Math.min(booking.tickets, Number(e.target.value) || 1)
                  );
                  onChangeCancelCount(val);
                }}
                className="no-spinner h-9 w-16 border border-pink bg-oxblood text-center text-sm font-bold text-pink focus-visible:outline-2 focus-visible:outline-pink"
              />
              <button
                type="button"
                disabled={isCancelling || cancelCount >= booking.tickets}
                onClick={() =>
                  onChangeCancelCount(Math.min(booking.tickets, cancelCount + 1))
                }
                aria-label="Increase seats to cancel"
                className="mono-label h-9 w-9 border border-pink bg-ink text-sm font-bold text-pink hover:bg-pink hover:text-ink disabled:opacity-40"
              >
                +
              </button>
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => onChangeCancelCount(booking.tickets)}
                className="mono-label h-9 border border-pink/70 px-3 text-xs text-pink hover:bg-pink hover:text-ink"
              >
                ALL ({booking.tickets})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isCancelling}
              onClick={onKeep}
              className="mono-label border border-pink/60 px-3 py-2 text-xs text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              KEEP
            </button>
            <button
              type="button"
              disabled={isCancelling}
              onClick={() => onConfirmCancel(booking.id, cancelCount)}
              className="mono-label border border-pink bg-ink px-4 py-2 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:opacity-50"
            >
              {isCancelling
                ? "CANCELLING..."
                : `CONFIRM CANCEL (${cancelCount}) ->`}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const [cancelCount, setCancelCount] = useState(1);
  const [cancellingId, setCancellingId] = useState(null);

  const { logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listMyBookings();
      setBookings(data);
    } catch (err) {
      if (err.status === 401) {
        logout();
        return;
      }
      setError(err.message || "Could not load bookings");
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleConfirmCancel = async (bookingId, ticketsToCancel) => {
    setError("");
    setCancellingId(bookingId);
    try {
      await cancelBooking(bookingId, ticketsToCancel);
      setConfirmId(null);
      showToast(
        ticketsToCancel === 1
          ? "1 seat cancelled and returned."
          : `${ticketsToCancel} seats cancelled and returned.`
      );
      await fetchBookings();
    } catch (err) {
      setError(err.message || "Could not cancel booking");
    } finally {
      setCancellingId(null);
    }
  };

  const handleRequestCancel = (booking) => {
    if (booking.tickets <= 1) {
      // Single-seat booking cancels right away
      handleConfirmCancel(booking.id, 1);
      return;
    }
    setCancelCount(1);
    setConfirmId(booking.id);
  };

  const { upcomingBookings, pastOrCancelled } = useMemo(() => {
    const now = new Date();
    const upcoming = [];
    const archived = [];
    bookings.forEach((b) => {
      const isUpcomingConfirmed =
        b.status === "confirmed" &&
        b.starts_at &&
        new Date(b.starts_at) > now;
      if (isUpcomingConfirmed) {
        upcoming.push(b);
      } else {
        archived.push(b);
      }
    });
    return { upcomingBookings: upcoming, pastOrCancelled: archived };
  }, [bookings]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="border-b border-pink/40 pb-6">
        <p className="mono-label text-xs text-pink/80">PASS HOLDER LEDGER</p>
        <h1 className="font-poster mt-2 text-[clamp(2.5rem,7vw,5rem)] text-pink">
          MY BOOKINGS
        </h1>
      </div>

      {error && (
        <div className="mt-6">
          <PosterErrorBanner message={error} onRetry={fetchBookings} />
        </div>
      )}

      {loading && (
        <div className="mt-8">
          <PosterLoadingGrid count={2} />
        </div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <div className="mt-8">
          <PosterEmptyState
            title="NO BOOKINGS YET"
            detail="BROWSE UPCOMING EVENTS TO RESERVE YOUR FIRST TICKET STUB."
            actionLabel="BROWSE EVENTS ->"
            onAction={() => navigate("/events")}
          />
        </div>
      )}

      {!loading && bookings.length > 0 && (
        <div className="mt-10 space-y-12">
          <section aria-label="Upcoming bookings">
            <h2 className="mono-label border-b border-pink/40 pb-2 text-xs font-semibold text-pink">
              UPCOMING ({upcomingBookings.length})
            </h2>
            {upcomingBookings.length === 0 ? (
              <p className="mono-label mt-4 text-xs text-pink/70">
                NO UPCOMING CONFIRMED BOOKINGS.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {upcomingBookings.map((booking) => (
                  <BookingStubCard
                    key={booking.id}
                    booking={booking}
                    isConfirming={confirmId === booking.id}
                    isCancelling={cancellingId === booking.id}
                    cancelCount={cancelCount}
                    onChangeCancelCount={setCancelCount}
                    onRequestCancel={handleRequestCancel}
                    onDownloadTicket={(b) => {
                      downloadIgniteTicket(b);
                      showToast("E-ticket downloaded.");
                    }}
                    onKeep={() => setConfirmId(null)}
                    onConfirmCancel={handleConfirmCancel}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-label="Past or cancelled bookings">
            <h2 className="mono-label border-b border-pink/40 pb-2 text-xs font-semibold text-pink/80">
              PAST OR CANCELLED ({pastOrCancelled.length})
            </h2>
            {pastOrCancelled.length === 0 ? (
              <p className="mono-label mt-4 text-xs text-pink/70">
                NO PAST OR CANCELLED BOOKINGS.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {pastOrCancelled.map((booking) => (
                  <BookingStubCard
                    key={booking.id}
                    booking={booking}
                    isConfirming={confirmId === booking.id}
                    isCancelling={cancellingId === booking.id}
                    cancelCount={cancelCount}
                    onChangeCancelCount={setCancelCount}
                    onRequestCancel={handleRequestCancel}
                    onDownloadTicket={(b) => {
                      downloadIgniteTicket(b);
                      showToast("E-ticket downloaded.");
                    }}
                    onKeep={() => setConfirmId(null)}
                    onConfirmCancel={handleConfirmCancel}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
