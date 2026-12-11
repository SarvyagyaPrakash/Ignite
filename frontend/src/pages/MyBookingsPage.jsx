import { useCallback, useEffect, useState } from "react";
import { cancelBooking, listMyBookings } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

function formatDateTime(isoString) {
  if (!isoString) return "Event removed";
  return new Date(isoString).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const { logout } = useAuth();
  const { showToast } = useToast();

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

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-600">
          Your Passes
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-stone-900">
          My Bookings
        </h1>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="space-y-4" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white p-5"
            />
          ))}
        </div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-stone-800">
            You have no bookings yet
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Head over to Upcoming Events to book your first ticket.
          </p>
        </div>
      )}

      {!loading && bookings.length > 0 && (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const isConfirmed = booking.status === "confirmed";
            const isConfirming = confirmId === booking.id;
            const isCancelling = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          isConfirmed
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-stone-200 text-stone-600"
                        }`}
                      >
                        {booking.status}
                      </span>
                      <span className="text-xs text-stone-400">
                        Booked {formatDateTime(booking.booking_time)}
                      </span>
                    </div>

                    <h2 className="mt-2 text-lg font-bold text-stone-900">
                      {booking.event_name}
                    </h2>
                    <p className="text-sm text-stone-600">
                      {booking.venue || "Venue unavailable"} •{" "}
                      {formatDateTime(booking.starts_at)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <div className="sm:text-right">
                      <p className="text-xs text-stone-500">
                        {booking.tickets}{" "}
                        {booking.tickets === 1 ? "ticket" : "tickets"}
                      </p>
                      <p className="text-xl font-extrabold text-stone-900">
                        ₹{Number(booking.total_price).toFixed(2)}
                      </p>
                    </div>

                    {booking.can_cancel && !isConfirming && (
                      <button
                        type="button"
                        onClick={() => setConfirmId(booking.id)}
                        className="rounded-xl border border-rose-300 px-3.5 py-1.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {isConfirming && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                    <p className="text-sm font-medium text-rose-800">
                      Cancel this booking and return {booking.tickets} seat(s)?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isCancelling}
                        onClick={() => setConfirmId(null)}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        Keep Booking
                      </button>
                      <button
                        type="button"
                        disabled={isCancelling}
                        onClick={() => handleConfirmCancel(booking.id)}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        {isCancelling ? "Cancelling..." : "Confirm Cancel"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
