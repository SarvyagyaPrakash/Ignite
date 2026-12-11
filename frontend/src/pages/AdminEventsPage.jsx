import { useCallback, useEffect, useState } from "react";
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
} from "../api/client";
import { PosterEmptyState, PosterErrorBanner } from "../components/PosterStates";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  formatPosterDate,
  formatPrice,
  toLocalDateTimeInput,
} from "../utils/formatters";

const EMPTY_EVENT_FORM = {
  code: "",
  name: "",
  venue: "",
  category: "",
  starts_at: "",
  ticket_price: "",
  seats_available: "",
};

function SidePanel({ title, subtitle, onClose, busy, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/80"
      onClick={() => !busy && onClose()}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-panel-title"
        className="h-full w-full max-w-lg overflow-y-auto border-l border-oxblood bg-pink p-6 text-oxblood sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-oxblood/40 pb-4">
          <div>
            <p className="mono-label text-xs text-oxblood/75">{subtitle}</p>
            <h2 id="admin-panel-title" className="font-poster-sub mt-1 text-2xl">
              {title}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close panel"
            className="mono-label border border-oxblood px-3 py-1.5 text-xs text-oxblood hover:bg-oxblood hover:text-pink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood"
          >
            CLOSE
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </aside>
    </div>
  );
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [panelError, setPanelError] = useState("");
  const [busy, setBusy] = useState(false);

  // panelMode: null | { type: "create" } | { type: "edit", event } | { type: "seats", event }
  const [panel, setPanel] = useState(null);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM);
  const [seatsToAdd, setSeatsToAdd] = useState("10");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const { logout } = useAuth();
  const { showToast } = useToast();

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listEvents();
      setEvents(data);
    } catch (err) {
      if (err.status === 401) {
        logout();
        return;
      }
      setError(err.message || "Could not load events");
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const openCreatePanel = () => {
    setPanelError("");
    setEventForm(EMPTY_EVENT_FORM);
    setPanel({ type: "create" });
  };

  const openEditPanel = (event) => {
    setPanelError("");
    setEventForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: toLocalDateTimeInput(event.starts_at),
      ticket_price: String(event.ticket_price),
      seats_available: "",
    });
    setPanel({ type: "edit", event });
  };

  const openSeatsPanel = (event) => {
    setPanelError("");
    setSeatsToAdd("10");
    setPanel({ type: "seats", event });
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setPanelError("");
    setBusy(true);
    try {
      if (panel.type === "create") {
        await createEvent({
          code: eventForm.code,
          name: eventForm.name,
          venue: eventForm.venue,
          category: eventForm.category,
          starts_at: new Date(eventForm.starts_at).toISOString(),
          ticket_price: Number(eventForm.ticket_price),
          seats_available: Number(eventForm.seats_available),
        });
        showToast("Event created.");
      } else if (panel.type === "edit") {
        await updateEvent(panel.event.id, {
          code: eventForm.code,
          name: eventForm.name,
          venue: eventForm.venue,
          category: eventForm.category,
          starts_at: new Date(eventForm.starts_at).toISOString(),
          ticket_price: Number(eventForm.ticket_price),
        });
        showToast("Event updated.");
      }
      setPanel(null);
      await fetchEvents();
    } catch (err) {
      setPanelError(err.message || "Request failed");
    } finally {
      setBusy(false);
    }
  };

  const handleAddSeatsSubmit = async (e) => {
    e.preventDefault();
    const parsed = Number(seatsToAdd);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setPanelError("Seats to add must be a whole number of at least 1.");
      return;
    }
    setPanelError("");
    setBusy(true);
    try {
      await addEventSeats(panel.event.id, parsed);
      showToast(`Added ${parsed} seat(s).`);
      setPanel(null);
      await fetchEvents();
    } catch (err) {
      setPanelError(err.message || "Could not add seats");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (eventId) => {
    setError("");
    setBusy(true);
    try {
      await deleteEvent(eventId);
      setConfirmDeleteId(null);
      showToast("Event deleted.");
      await fetchEvents();
    } catch (err) {
      setError(err.message || "Could not delete event");
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    "mt-1.5 w-full border-0 border-b border-oxblood/60 bg-transparent py-2 text-sm text-oxblood placeholder:text-oxblood/45 focus:border-oxblood focus:outline-none focus-visible:outline-2 focus-visible:outline-oxblood";

  return (
    <main className="min-h-[calc(100vh-57px)] bg-pink px-4 py-10 text-oxblood sm:px-6 sm:py-12">
      <div className="mx-auto max-w-7xl">
        {/* Ledger Header */}
        <div className="flex flex-col justify-between gap-4 border-b-2 border-oxblood pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="mono-label text-xs text-oxblood/80">
              ADMIN LEDGER // UPCOMING EVENTS
            </p>
            <h1 className="font-poster mt-2 text-[clamp(2.4rem,6vw,4.5rem)] text-oxblood">
              EVENT LEDGER
            </h1>
          </div>
          <button
            type="button"
            onClick={openCreatePanel}
            className="mono-label shrink-0 border border-oxblood bg-ink px-5 py-3 text-xs font-semibold text-pink hover:bg-oxblood focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood"
          >
            + ADD EVENT -&gt;
          </button>
        </div>

        {error && (
          <div className="mt-6">
            <PosterErrorBanner message={error} onRetry={fetchEvents} inverted />
          </div>
        )}

        {loading && (
          <div aria-busy="true" className="mt-8 space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="border border-oxblood/40 p-5 text-xs uppercase tracking-wider"
              >
                LOADING LEDGER ROW...
              </div>
            ))}
          </div>
        )}

        {!loading && !error && events.length === 0 && (
          <div className="mt-8">
            <PosterEmptyState
              inverted
              title="NO EVENTS IN LEDGER"
              detail="CREATE YOUR FIRST UPCOMING EVENT TO PUBLISH IT."
              actionLabel="+ ADD EVENT ->"
              onAction={openCreatePanel}
            />
          </div>
        )}

        {!loading && events.length > 0 && (
          <div className="mt-6 divide-y divide-oxblood/35 border-b border-oxblood/40">
            {events.map((event) => {
              const { dateLabel, timeLabel } = formatPosterDate(event.starts_at);
              const isConfirming = confirmDeleteId === event.id;

              return (
                <article key={event.id} className="py-5">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div>
                      <p className="mono-label text-xs text-oxblood/75">
                        #{event.code} // {event.category} // {dateLabel} {timeLabel}
                      </p>
                      <h2 className="font-poster-sub mt-1.5 text-2xl text-oxblood">
                        {event.name}
                      </h2>
                      <p className="mt-1 text-xs uppercase tracking-wider text-oxblood/85">
                        {event.venue} — {formatPrice(event.ticket_price)} —{" "}
                        <strong>{event.seats_available} SEATS</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openSeatsPanel(event)}
                        className="mono-label border border-oxblood px-3 py-2 text-xs text-oxblood hover:bg-oxblood hover:text-pink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood"
                      >
                        + SEATS
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPanel(event)}
                        className="mono-label border border-oxblood px-3 py-2 text-xs text-oxblood hover:bg-oxblood hover:text-pink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood"
                      >
                        EDIT
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(event.id)}
                        className="mono-label border border-oxblood bg-oxblood px-3 py-2 text-xs text-pink hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood"
                      >
                        DELETE
                      </button>
                    </div>
                  </div>

                  {isConfirming && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-oxblood bg-oxblood px-4 py-3 text-pink">
                      <p className="mono-label text-xs">
                        PERMANENTLY DELETE &ldquo;{event.name}&rdquo;?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="mono-label border border-pink/60 px-3 py-1.5 text-xs text-pink hover:bg-pink hover:text-ink"
                        >
                          KEEP
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(event.id)}
                          className="mono-label border border-pink bg-ink px-3 py-1.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink"
                        >
                          {busy ? "DELETING..." : "CONFIRM DELETE ->"}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Side Panel */}
      {(panel?.type === "create" || panel?.type === "edit") && (
        <SidePanel
          title={panel.type === "create" ? "ADD EVENT" : "EDIT EVENT"}
          subtitle={
            panel.type === "create"
              ? "NEW RECORD"
              : `EDITING #${panel.event.code} (SEATS UNCHANGED)`
          }
          busy={busy}
          onClose={() => setPanel(null)}
        >
          {panelError && (
            <div className="mb-5">
              <PosterErrorBanner message={panelError} inverted />
            </div>
          )}

          <form onSubmit={handleSaveEvent} className="space-y-5">
            <div>
              <label htmlFor="admin-code" className="mono-label block text-xs">
                EVENT CODE
              </label>
              <input
                id="admin-code"
                type="text"
                required
                value={eventForm.code}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, code: e.target.value }))
                }
                placeholder="ROCK-2027"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="admin-name" className="mono-label block text-xs">
                EVENT NAME
              </label>
              <input
                id="admin-name"
                type="text"
                required
                value={eventForm.name}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="MIDNIGHT JAZZ"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="admin-venue" className="mono-label block text-xs">
                VENUE
              </label>
              <input
                id="admin-venue"
                type="text"
                required
                value={eventForm.venue}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, venue: e.target.value }))
                }
                placeholder="MAIN ARENA"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="admin-category"
                className="mono-label block text-xs"
              >
                CATEGORY
              </label>
              <input
                id="admin-category"
                type="text"
                required
                value={eventForm.category}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, category: e.target.value }))
                }
                placeholder="MUSIC"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="admin-starts-at"
                className="mono-label block text-xs"
              >
                START DATE &amp; TIME
              </label>
              <input
                id="admin-starts-at"
                type="datetime-local"
                required
                value={eventForm.starts_at}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, starts_at: e.target.value }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="admin-price" className="mono-label block text-xs">
                TICKET PRICE (INR)
              </label>
              <input
                id="admin-price"
                type="number"
                required
                min="0"
                step="0.01"
                value={eventForm.ticket_price}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, ticket_price: e.target.value }))
                }
                placeholder="499.00"
                className={inputClass}
              />
            </div>

            {panel.type === "create" && (
              <div>
                <label
                  htmlFor="admin-seats"
                  className="mono-label block text-xs"
                >
                  INITIAL SEATS AVAILABLE
                </label>
                <input
                  id="admin-seats"
                  type="number"
                  required
                  min="0"
                  step="1"
                  value={eventForm.seats_available}
                  onChange={(e) =>
                    setEventForm((p) => ({
                      ...p,
                      seats_available: e.target.value,
                    }))
                  }
                  placeholder="100"
                  className={inputClass}
                />
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="mono-label flex-1 border border-oxblood bg-ink px-4 py-3 text-xs font-semibold text-pink hover:bg-oxblood focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood disabled:opacity-50"
              >
                {busy
                  ? "SAVING..."
                  : panel.type === "create"
                  ? "CREATE EVENT ->"
                  : "SAVE CHANGES ->"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPanel(null)}
                className="mono-label border border-oxblood px-4 py-3 text-xs text-oxblood hover:bg-oxblood hover:text-pink"
              >
                CANCEL
              </button>
            </div>
          </form>
        </SidePanel>
      )}

      {/* Add Seats Side Panel */}
      {panel?.type === "seats" && (
        <SidePanel
          title="ADD SEATS"
          subtitle={`${panel.event.name} (${panel.event.seats_available} CURRENT)`}
          busy={busy}
          onClose={() => setPanel(null)}
        >
          {panelError && (
            <div className="mb-5">
              <PosterErrorBanner message={panelError} inverted />
            </div>
          )}

          <form onSubmit={handleAddSeatsSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="admin-add-seats"
                className="mono-label block text-xs"
              >
                SEATS TO ADD (1 TO 1,000,000)
              </label>
              <input
                id="admin-add-seats"
                type="number"
                required
                min={1}
                max={1000000}
                step={1}
                value={seatsToAdd}
                onChange={(e) => setSeatsToAdd(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={busy}
                className="mono-label flex-1 border border-oxblood bg-ink px-4 py-3 text-xs font-semibold text-pink hover:bg-oxblood focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood disabled:opacity-50"
              >
                {busy ? "ADDING..." : "ADD SEATS ->"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPanel(null)}
                className="mono-label border border-oxblood px-4 py-3 text-xs text-oxblood hover:bg-oxblood hover:text-pink"
              >
                CANCEL
              </button>
            </div>
          </form>
        </SidePanel>
      )}
    </main>
  );
}
