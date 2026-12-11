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

export default function EventTicketCard({ event }) {
  const { dateLabel, timeLabel } = formatEventDate(event.starts_at);
  const soldOut = event.seats_available <= 0;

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
      <div className="flex flex-row items-center justify-between gap-4 bg-stone-50/70 p-5 sm:w-44 sm:shrink-0 sm:flex-col sm:justify-center sm:text-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Ticket Price
          </p>
          <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-stone-900">
            ₹{Number(event.ticket_price).toFixed(2)}
          </p>
        </div>

        <div className="text-right sm:text-center">
          {soldOut ? (
            <span className="inline-flex rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
              Sold Out
            </span>
          ) : (
            <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              {event.seats_available} seats left
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
