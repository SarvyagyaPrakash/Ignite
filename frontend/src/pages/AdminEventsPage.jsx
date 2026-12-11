import { useCallback, useEffect, useState } from "react";
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
} from "../api/client";
import { useAuth } from "../context/AuthContext";

const EMPTY_CREATE_FORM = {
  code: "",
  name: "",
  venue: "",
  category: "",
  starts_at: "",
  ticket_price: "",
  seats_available: "",
};

function toLocalDateTimeInput(isoString) {
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    code: "",
    name: "",
    venue: "",
    category: "",
    starts_at: "",
    ticket_price: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [seatInputs, setSeatInputs] = useState({});
  const [addingSeatsId, setAddingSeatsId] = useState(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const { logout } = useAuth();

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

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMessage("");
    setCreating(true);
    try {
      await createEvent({
        code: createForm.code,
        name: createForm.name,
        venue: createForm.venue,
        category: createForm.category,
        starts_at: new Date(createForm.starts_at).toISOString(),
        ticket_price: Number(createForm.ticket_price),
        seats_available: Number(createForm.seats_available),
      });
      setCreateForm(EMPTY_CREATE_FORM);
      setStatusMessage("Event created.");
      await fetchEvents();
    } catch (err) {
      setError(err.message || "Could not create event");
    } finally {
      setCreating(false);
    }
  };

  const startEditing = (event) => {
    setError("");
    setStatusMessage("");
    setEditingId(event.id);
    setEditForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: toLocalDateTimeInput(event.starts_at),
      ticket_price: String(event.ticket_price),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMessage("");
    setSavingEdit(true);
    try {
      await updateEvent(editingId, {
        code: editForm.code,
        name: editForm.name,
        venue: editForm.venue,
        category: editForm.category,
        starts_at: new Date(editForm.starts_at).toISOString(),
        ticket_price: Number(editForm.ticket_price),
      });
      setEditingId(null);
      setStatusMessage("Event updated.");
      await fetchEvents();
    } catch (err) {
      setError(err.message || "Could not update event");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddSeats = async (eventId) => {
    const seats = Number(seatInputs[eventId]);
    if (!Number.isInteger(seats) || seats < 1) {
      setError("Seats to add must be a whole number >= 1.");
      return;
    }
    setError("");
    setStatusMessage("");
    setAddingSeatsId(eventId);
    try {
      await addEventSeats(eventId, seats);
      setSeatInputs((prev) => ({ ...prev, [eventId]: "" }));
      setStatusMessage(`Added ${seats} seat(s).`);
      await fetchEvents();
    } catch (err) {
      setError(err.message || "Could not add seats");
    } finally {
      setAddingSeatsId(null);
    }
  };

  const handleDelete = async (eventId) => {
    setError("");
    setStatusMessage("");
    setDeletingId(eventId);
    try {
      await deleteEvent(eventId);
      setConfirmDeleteId(null);
      setStatusMessage("Event deleted.");
      await fetchEvents();
    } catch (err) {
      setError(err.message || "Could not delete event");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-600">
          Admin Console
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-stone-900">
          Manage Events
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

      {statusMessage && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          {statusMessage}
        </div>
      )}

      {/* Create Event Form */}
      <section className="mb-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-stone-900">Add New Event</h2>
        <form
          onSubmit={handleCreate}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <input
            type="text"
            required
            placeholder="Code (e.g. ROCK-2027)"
            value={createForm.code}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, code: e.target.value }))
            }
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600"
          />
          <input
            type="text"
            required
            placeholder="Event Name"
            value={createForm.name}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, name: e.target.value }))
            }
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600"
          />
          <input
            type="text"
            required
            placeholder="Venue"
            value={createForm.venue}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, venue: e.target.value }))
            }
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600"
          />
          <input
            type="text"
            required
            placeholder="Category (e.g. music)"
            value={createForm.category}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, category: e.target.value }))
            }
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600"
          />
          <input
            type="datetime-local"
            required
            value={createForm.starts_at}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, starts_at: e.target.value }))
            }
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600"
          />
          <input
            type="number"
            required
            min="0"
            step="0.01"
            placeholder="Price (₹)"
            value={createForm.ticket_price}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, ticket_price: e.target.value }))
            }
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600"
          />
          <input
            type="number"
            required
            min="0"
            step="1"
            placeholder="Initial Seats"
            value={createForm.seats_available}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, seats_available: e.target.value }))
            }
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-amber-600"
          />
          <button
            type="submit"
            disabled={creating}
            className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
          >
            {creating ? "Creating..." : "Create Event"}
          </button>
        </form>
      </section>

      {/* Existing Events Management */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-stone-900">Upcoming Events</h2>

        {loading && (
          <div className="h-32 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        )}

        {!loading && events.length === 0 && (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
            No upcoming events found.
          </div>
        )}

        {!loading &&
          events.map((event) => {
            const isEditing = editingId === event.id;
            const isConfirmingDelete = confirmDeleteId === event.id;

            return (
              <article
                key={event.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-amber-800">
                        {event.category}
                      </span>
                      <span className="font-mono text-xs text-stone-400">
                        #{event.code}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-lg font-bold text-stone-900">
                      {event.name}
                    </h3>
                    <p className="text-sm text-stone-600">
                      {event.venue} •{" "}
                      {new Date(event.starts_at).toLocaleString()} • ₹
                      {Number(event.ticket_price).toFixed(2)} •{" "}
                      <span className="font-semibold text-stone-800">
                        {event.seats_available} seats
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        placeholder="+Seats"
                        value={seatInputs[event.id] || ""}
                        onChange={(e) =>
                          setSeatInputs((p) => ({
                            ...p,
                            [event.id]: e.target.value,
                          }))
                        }
                        className="w-24 rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm outline-none focus:border-amber-600"
                      />
                      <button
                        type="button"
                        disabled={addingSeatsId === event.id}
                        onClick={() => handleAddSeats(event.id)}
                        className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        {addingSeatsId === event.id ? "Adding..." : "Add Seats"}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        isEditing ? setEditingId(null) : startEditing(event)
                      }
                      className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                    >
                      {isEditing ? "Close Edit" : "Edit"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(event.id)}
                      className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <input
                      type="text"
                      required
                      value={editForm.code}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, code: e.target.value }))
                      }
                      placeholder="Code"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={editForm.name}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, name: e.target.value }))
                      }
                      placeholder="Name"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={editForm.venue}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, venue: e.target.value }))
                      }
                      placeholder="Venue"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={editForm.category}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, category: e.target.value }))
                      }
                      placeholder="Category"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="datetime-local"
                      required
                      value={editForm.starts_at}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          starts_at: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={editForm.ticket_price}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          ticket_price: e.target.value,
                        }))
                      }
                      placeholder="Price (₹)"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                      >
                        {savingEdit ? "Saving..." : "Save Changes"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-stone-300 bg-white px-4 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {isConfirmingDelete && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                    <p className="text-sm font-medium text-rose-800">
                      Permanently delete &ldquo;{event.name}&rdquo;?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deletingId === event.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === event.id}
                        onClick={() => handleDelete(event.id)}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        {deletingId === event.id
                          ? "Deleting..."
                          : "Confirm Delete"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
      </section>
    </main>
  );
}
