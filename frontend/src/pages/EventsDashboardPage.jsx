import { useCallback, useEffect, useState } from "react";
import { listEvents, searchEvents } from "../api/client";
import BookingDialog from "../components/BookingDialog";
import EventTicketCard from "../components/EventTicketCard";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const INITIAL_FILTERS = {
  name: "",
  venue: "",
  category: "",
  date_from: "",
  date_to: "",
  min_price: "",
  max_price: "",
};

function toStartOfDayWithTimezone(dateString) {
  return new Date(`${dateString}T00:00:00`).toISOString();
}

function toEndOfDayWithTimezone(dateString) {
  return new Date(`${dateString}T23:59:59.999`).toISOString();
}

export default function EventsDashboardPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const { logout } = useAuth();
  const { showToast } = useToast();

  const fetchEvents = useCallback(
    async (activeFilters) => {
      setLoading(true);
      setError("");
      try {
        const hasAnyFilter = Object.values(activeFilters).some(
          (val) => String(val).trim() !== ""
        );
        if (!hasAnyFilter) {
          const data = await listEvents();
          setEvents(data);
        } else {
          const query = {
            name: activeFilters.name,
            venue: activeFilters.venue,
            category: activeFilters.category,
            min_price: activeFilters.min_price,
            max_price: activeFilters.max_price,
          };
          if (activeFilters.date_from) {
            query.date_from = toStartOfDayWithTimezone(activeFilters.date_from);
          }
          if (activeFilters.date_to) {
            query.date_to = toEndOfDayWithTimezone(activeFilters.date_to);
          }
          const data = await searchEvents(query);
          setEvents(data);
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
          return;
        }
        setError(err.message || "Could not load events");
      } finally {
        setLoading(false);
      }
    },
    [logout]
  );

  useEffect(() => {
    fetchEvents(INITIAL_FILTERS);
  }, [fetchEvents]);

  const handleChange = (field) => (e) => {
    setFilters((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchEvents(filters);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    fetchEvents(INITIAL_FILTERS);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-600">
            Live Schedule
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-stone-900">
            Upcoming Events
          </h1>
        </div>
        {!loading && !error && (
          <p className="text-sm text-stone-500">
            Showing {events.length} {events.length === 1 ? "event" : "events"}
          </p>
        )}
      </div>

      {/* Search & Filter Panel */}
      <form
        onSubmit={handleSearch}
        className="mb-8 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-name"
              className="block text-xs font-semibold uppercase tracking-wide text-stone-500"
            >
              Event Name
            </label>
            <input
              id="filter-name"
              type="text"
              value={filters.name}
              onChange={handleChange("name")}
              placeholder="e.g. Summer Fest"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-venue"
              className="block text-xs font-semibold uppercase tracking-wide text-stone-500"
            >
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              value={filters.venue}
              onChange={handleChange("venue")}
              placeholder="e.g. Main Arena"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-category"
              className="block text-xs font-semibold uppercase tracking-wide text-stone-500"
            >
              Category
            </label>
            <input
              id="filter-category"
              type="text"
              value={filters.category}
              onChange={handleChange("category")}
              placeholder="e.g. music, tech"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="filter-min-price"
                className="block text-xs font-semibold uppercase tracking-wide text-stone-500"
              >
                Min ₹
              </label>
              <input
                id="filter-min-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.min_price}
                onChange={handleChange("min_price")}
                placeholder="0"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
              />
            </div>
            <div>
              <label
                htmlFor="filter-max-price"
                className="block text-xs font-semibold uppercase tracking-wide text-stone-500"
              >
                Max ₹
              </label>
              <input
                id="filter-max-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.max_price}
                onChange={handleChange("max_price")}
                placeholder="5000"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="filter-date-from"
              className="block text-xs font-semibold uppercase tracking-wide text-stone-500"
            >
              From Date
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.date_from}
              onChange={handleChange("date_from")}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-date-to"
              className="block text-xs font-semibold uppercase tracking-wide text-stone-500"
            >
              To Date
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.date_to}
              onChange={handleChange("date_to")}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div className="flex items-end gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
            >
              Search Events
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-100 disabled:opacity-60"
            >
              Clear
            </button>
          </div>
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="mb-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 sm:flex-row sm:items-center"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchEvents(filters)}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-2xl border border-stone-200 bg-white p-5"
            >
              <div className="h-4 w-24 rounded bg-stone-200" />
              <div className="mt-4 h-6 w-2/3 rounded bg-stone-200" />
              <div className="mt-2 h-4 w-1/3 rounded bg-stone-200" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && events.length === 0 && (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-stone-800">
            No upcoming events found
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Try clearing your filters or adjusting your date and price range.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-4 rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Ticket-Stub Grid */}
      {!loading && !error && events.length > 0 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {events.map((event) => (
            <EventTicketCard
              key={event.id}
              event={event}
              onSelectBook={setSelectedEvent}
            />
          ))}
        </div>
      )}

      <BookingDialog
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={async (booking) => {
          setSelectedEvent(null);
          showToast(
            `Booked ${booking.tickets} ticket(s) for ${booking.event_name}!`
          );
          await fetchEvents(filters);
        }}
      />
    </main>
  );
}
