import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { listEvents, searchEvents } from "../api/client";
import BookingDialog from "../components/BookingDialog";
import EventTicketCard from "../components/EventTicketCard";
import {
  PosterEmptyState,
  PosterErrorBanner,
  PosterLoadingGrid,
} from "../components/PosterStates";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  formatPosterDate,
  formatPrice,
  isEventSoldOut,
  isEventStarted,
  toEndOfDayWithTimezone,
  toStartOfDayWithTimezone,
} from "../utils/formatters";

const FILTER_KEYS = [
  "name",
  "venue",
  "category",
  "date_from",
  "date_to",
  "min_price",
  "max_price",
];

function readFiltersFromParams(searchParams) {
  const result = {};
  FILTER_KEYS.forEach((key) => {
    result[key] = searchParams.get(key) || "";
  });
  return result;
}

export default function EventsDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlFilters = useMemo(
    () => readFiltersFromParams(searchParams),
    [searchParams]
  );

  const [formFilters, setFormFilters] = useState(urlFilters);
  const [allUpcoming, setAllUpcoming] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);

  const { logout } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    setFormFilters(urlFilters);
  }, [urlFilters]);

  const loadEvents = useCallback(
    async (activeFilters) => {
      setLoading(true);
      setError("");
      try {
        const upcoming = await listEvents();
        setAllUpcoming(upcoming);

        const hasAnyFilter = FILTER_KEYS.some(
          (key) => String(activeFilters[key] || "").trim() !== ""
        );
        if (!hasAnyFilter) {
          setEvents(upcoming);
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
          const filtered = await searchEvents(query);
          setEvents(filtered);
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
    loadEvents(urlFilters);
  }, [urlFilters, loadEvents]);

  const applyFiltersToUrl = (nextFilters) => {
    const params = new URLSearchParams();
    FILTER_KEYS.forEach((key) => {
      const val = String(nextFilters[key] || "").trim();
      if (val) params.set(key, val);
    });
    setSearchParams(params);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    applyFiltersToUrl(formFilters);
  };

  const handleClear = () => {
    const empty = {};
    FILTER_KEYS.forEach((k) => {
      empty[k] = "";
    });
    setFormFilters(empty);
    setSearchParams(new URLSearchParams());
  };

  const handleCategoryClick = (cat) => {
    const nextCategory = urlFilters.category === cat ? "" : cat;
    applyFiltersToUrl({ ...urlFilters, category: nextCategory });
  };

  // Real categories derived from loaded upcoming events
  const categories = useMemo(() => {
    const counts = {};
    allUpcoming.forEach((ev) => {
      const cat = ev.category.toLowerCase();
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0]));
  }, [allUpcoming]);

  // Timetable groups all upcoming events by date
  const timetableGroups = useMemo(() => {
    const groups = new Map();
    allUpcoming.forEach((ev) => {
      const { dateKey, timeLabel } = formatPosterDate(ev.starts_at);
      if (!groups.has(dateKey)) {
        groups.set(dateKey, []);
      }
      groups.get(dateKey).push({ ...ev, timeLabel });
    });
    return Array.from(groups.entries());
  }, [allUpcoming]);

  const heroEvent = allUpcoming[0] || null;

  return (
    <main className="bg-oxblood text-pink">
      {/* a. HERO: Next upcoming event */}
      <section className="relative overflow-hidden border-b border-pink/40 px-4 py-10 sm:px-6 sm:py-14">
        <div
          aria-hidden="true"
          className="font-poster pointer-events-none select-none absolute -right-8 top-0 text-[clamp(5rem,20vw,16rem)] text-ghost"
        >
          NEXT
        </div>
        <div className="relative mx-auto max-w-7xl">
          <p className="mono-label text-xs text-pink/80">
            NEXT UPCOMING EVENT
          </p>
          {heroEvent ? (
            <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div>
                <h1 className="font-poster text-[clamp(2.5rem,7vw,5.5rem)] text-pink">
                  {heroEvent.name}
                </h1>
                <p className="mono-label mt-4 text-xs text-pink/90">
                  {formatPosterDate(heroEvent.starts_at).dateLabel} /{" "}
                  {formatPosterDate(heroEvent.starts_at).timeLabel} —{" "}
                  {heroEvent.venue} — {formatPrice(heroEvent.ticket_price)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(heroEvent)}
                className="mono-label shrink-0 border border-pink bg-ink px-6 py-4 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
              >
                {isEventSoldOut(heroEvent)
                  ? "SOLD OUT ->"
                  : isEventStarted(heroEvent)
                  ? "EVENT STARTED ->"
                  : "BOOK ->"}
              </button>
            </div>
          ) : (
            <h1 className="font-poster mt-4 text-[clamp(2.5rem,7vw,5rem)] text-pink">
              UPCOMING EVENTS
            </h1>
          )}
        </div>
      </section>

      {/* b. CATEGORY STRIP */}
      {categories.length > 0 && (
        <section
          aria-label="Filter by category"
          className="border-b border-pink/40"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-2 sm:grid-cols-4 lg:grid-cols-8">
            {categories.map(([cat, count]) => {
              const active = urlFilters.category.toLowerCase() === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryClick(cat)}
                  aria-pressed={active}
                  className={`relative overflow-hidden border-r border-b border-pink/30 p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink ${
                    active
                      ? "bg-ink text-pink"
                      : "bg-oxblood text-pink hover:bg-ink/60"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="font-poster pointer-events-none select-none absolute -bottom-3 right-1 text-6xl text-ghost"
                  >
                    {cat[0].toUpperCase()}
                  </span>
                  <span className="mono-label relative block text-xs font-semibold">
                    {cat}
                  </span>
                  <span className="mono-label relative mt-1 block text-[11px] text-pink/75">
                    {count} {count === 1 ? "EVENT" : "EVENTS"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* c. SEARCH AND FILTERS */}
      <section className="border-b border-pink/40 px-4 py-6 sm:px-6">
        <form
          onSubmit={handleSearchSubmit}
          className="mx-auto max-w-7xl border border-pink/40 p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="filter-name"
                className="mono-label block text-[11px] text-pink/80"
              >
                NAME
              </label>
              <input
                id="filter-name"
                type="text"
                value={formFilters.name}
                onChange={(e) =>
                  setFormFilters((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="EVENT NAME"
                className="mt-1 w-full border-0 border-b border-pink/50 bg-transparent py-1.5 text-sm text-pink placeholder:text-pink/35 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-pink"
              />
            </div>

            <div>
              <label
                htmlFor="filter-venue"
                className="mono-label block text-[11px] text-pink/80"
              >
                VENUE
              </label>
              <input
                id="filter-venue"
                type="text"
                value={formFilters.venue}
                onChange={(e) =>
                  setFormFilters((p) => ({ ...p, venue: e.target.value }))
                }
                placeholder="VENUE NAME"
                className="mt-1 w-full border-0 border-b border-pink/50 bg-transparent py-1.5 text-sm text-pink placeholder:text-pink/35 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-pink"
              />
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="mono-label block text-[11px] text-pink/80"
              >
                CATEGORY
              </label>
              <input
                id="filter-category"
                type="text"
                value={formFilters.category}
                onChange={(e) =>
                  setFormFilters((p) => ({ ...p, category: e.target.value }))
                }
                placeholder="MUSIC / TECH"
                className="mt-1 w-full border-0 border-b border-pink/50 bg-transparent py-1.5 text-sm text-pink placeholder:text-pink/35 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-pink"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="filter-min-price"
                  className="mono-label block text-[11px] text-pink/80"
                >
                  MIN INR
                </label>
                <input
                  id="filter-min-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formFilters.min_price}
                  onChange={(e) =>
                    setFormFilters((p) => ({
                      ...p,
                      min_price: e.target.value,
                    }))
                  }
                  placeholder="0"
                  className="mt-1 w-full border-0 border-b border-pink/50 bg-transparent py-1.5 text-sm text-pink placeholder:text-pink/35 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-pink"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-max-price"
                  className="mono-label block text-[11px] text-pink/80"
                >
                  MAX INR
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formFilters.max_price}
                  onChange={(e) =>
                    setFormFilters((p) => ({
                      ...p,
                      max_price: e.target.value,
                    }))
                  }
                  placeholder="5000"
                  className="mt-1 w-full border-0 border-b border-pink/50 bg-transparent py-1.5 text-sm text-pink placeholder:text-pink/35 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-pink"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-date-from"
                className="mono-label block text-[11px] text-pink/80"
              >
                DATE FROM
              </label>
              <input
                id="filter-date-from"
                type="date"
                value={formFilters.date_from}
                onChange={(e) =>
                  setFormFilters((p) => ({ ...p, date_from: e.target.value }))
                }
                className="mt-1 w-full border-0 border-b border-pink/50 bg-transparent py-1.5 text-sm text-pink focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-pink"
              />
            </div>

            <div>
              <label
                htmlFor="filter-date-to"
                className="mono-label block text-[11px] text-pink/80"
              >
                DATE TO
              </label>
              <input
                id="filter-date-to"
                type="date"
                value={formFilters.date_to}
                onChange={(e) =>
                  setFormFilters((p) => ({ ...p, date_to: e.target.value }))
                }
                className="mt-1 w-full border-0 border-b border-pink/50 bg-transparent py-1.5 text-sm text-pink focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-pink"
              />
            </div>

            <div className="flex items-end gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={loading}
                className="mono-label flex-1 border border-pink bg-ink px-4 py-2.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:opacity-50"
              >
                SEARCH -&gt;
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={loading}
                className="mono-label border border-pink/50 px-4 py-2.5 text-xs text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:opacity-50"
              >
                CLEAR
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* d. EVENT GRID */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between border-b border-pink/35 pb-3">
          <h2 className="mono-label text-xs text-pink">
            PROGRAMME // {events.length} {events.length === 1 ? "EVENT" : "EVENTS"}
          </h2>
        </div>

        {error && (
          <div className="mb-6">
            <PosterErrorBanner
              message={error}
              onRetry={() => loadEvents(urlFilters)}
            />
          </div>
        )}

        {loading && <PosterLoadingGrid count={4} />}

        {!loading && !error && events.length === 0 && (
          <PosterEmptyState
            title="NO MATCHING EVENTS"
            detail="NO UPCOMING EVENTS MATCH YOUR CURRENT FILTERS."
            actionLabel="CLEAR FILTERS ->"
            onAction={handleClear}
          />
        )}

        {!loading && !error && events.length > 0 && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {events.map((event) => (
              <EventTicketCard
                key={event.id}
                event={event}
                onSelect={setSelectedEvent}
              />
            ))}
          </div>
        )}
      </section>

      {/* e. TIMETABLE (Inverted pale pink with oxblood ink) */}
      <section
        aria-label="Event Timetable"
        className="border-t border-oxblood bg-pink px-4 py-12 text-oxblood sm:px-6 sm:py-16"
      >
        <div className="mx-auto max-w-7xl">
          <div className="border-b border-oxblood/40 pb-4">
            <p className="mono-label text-xs text-oxblood/80">
              FULL SCHEDULE
            </p>
            <h2 className="font-poster mt-2 text-[clamp(2.2rem,6vw,4.5rem)] text-oxblood">
              TIMETABLE
            </h2>
          </div>

          {timetableGroups.length === 0 ? (
            <p className="mono-label mt-6 text-xs text-oxblood/80">
              NO UPCOMING EVENTS SCHEDULED.
            </p>
          ) : (
            <div className="mt-8 space-y-8">
              {timetableGroups.map(([dateKey, items]) => (
                <div key={dateKey}>
                  <h3 className="mono-label border-b-2 border-oxblood pb-2 text-xs font-semibold text-oxblood">
                    {dateKey}
                  </h3>
                  <div className="divide-y divide-oxblood/30">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-1 items-center gap-2 py-3.5 sm:grid-cols-12 sm:gap-4"
                      >
                        <span className="mono-label text-xs font-semibold sm:col-span-2">
                          {item.timeLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(item)}
                          className="font-poster-sub text-left text-lg text-oxblood hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood sm:col-span-5"
                        >
                          {item.name}
                        </button>
                        <span className="text-xs uppercase tracking-wider sm:col-span-3">
                          {item.venue}
                        </span>
                        <span className="mono-label border border-oxblood px-2 py-0.5 text-center text-[11px] sm:col-span-2">
                          {item.category}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <BookingDialog
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={async (booking) => {
          showToast(
            `Booked ${booking.tickets} ticket(s) for ${booking.event_name}.`
          );
          await loadEvents(urlFilters);
        }}
      />
    </main>
  );
}
