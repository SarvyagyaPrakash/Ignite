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

function BookingStubCard({
  booking,
  isConfirming,
  isCancelling,
  onRequestCancel,
  onKeep,
  onConfirmCancel,
}) {
  const bookedAt = formatPosterDate(booking.booking_time);
  const eventAt = formatPosterDate(booking.starts_at);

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

        {booking.can_cancel && !isConfirming && (
          <button
            type="button"
            onClick={() => onRequestCancel(booking.id)}
            className="mono-label border border-pink bg-oxblood px-4 py-2 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
          >
            CANCEL -&gt;
          </button>
        )}
      </div>

      {isConfirming && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-pink bg-oxblood px-5 py-4">
          <p className="mono-label text-xs text-pink">
            CONFIRM CANCELLATION AND RETURN {booking.tickets} SEAT(S)?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isCancelling}
              onClick={onKeep}
              className="mono-label border border-pink/60 px-3 py-1.5 text-xs text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              KEEP
            </button>
            <button
              type="button"
              disabled={isCancelling}
              onClick={() => onConfirmCancel(booking.id)}
              className="mono-label border border-pink bg-ink px-4 py-1.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:opacity-50"
            >
              {isCancelling ? "CANCELLING..." : "CONFIRM CANCEL ->"}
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

  const handleConfirmCancel = async (bookingId) => {
    setError("");
    setCancellingId(bookingId);
    try {
      await cancelBooking(bookingId);
      setConfirmId(null);
      showToast("Booking cancelled and seats returned.");
      await fetchBookings();
    } catch (err) {
      setError(err.message || "Could not cancel booking");
    } finally {
      setCancellingId(null);
    }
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
                    onRequestCancel={setConfirmId}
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
                    onRequestCancel={setConfirmId}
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
