const CATEGORY_STYLES = {
  music: {
    stripe: "bg-violet-600",
    pill: "bg-violet-50 text-violet-800 ring-violet-200",
  },
  tech: {
    stripe: "bg-sky-600",
    pill: "bg-sky-50 text-sky-800 ring-sky-200",
  },
  comedy: {
    stripe: "bg-amber-500",
    pill: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  sports: {
    stripe: "bg-emerald-600",
    pill: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  },
  workshop: {
    stripe: "bg-orange-500",
    pill: "bg-orange-50 text-orange-800 ring-orange-200",
  },
  theater: {
    stripe: "bg-rose-600",
    pill: "bg-rose-50 text-rose-800 ring-rose-200",
  },
  food: {
    stripe: "bg-yellow-500",
    pill: "bg-yellow-50 text-yellow-800 ring-yellow-200",
  },
  gaming: {
    stripe: "bg-indigo-600",
    pill: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  },
};

const DEFAULT_STYLE = {
  stripe: "bg-stone-700",
  pill: "bg-stone-100 text-stone-800 ring-stone-200",
};

function getDateParts(isoString) {
  const date = new Date(isoString);
  return {
    month: date
      .toLocaleDateString(undefined, { month: "short" })
      .toUpperCase(),
    day: date.toLocaleDateString(undefined, { day: "2-digit" }),
    weekdayTime: date.toLocaleString(undefined, {
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export default function EventTicketCard({ event, onSelectBook }) {
  const style =
    CATEGORY_STYLES[event.category?.toLowerCase()] || DEFAULT_STYLE;
  const { month, day, weekdayTime } = getDateParts(event.starts_at);
  const soldOut = event.seats_available <= 0;
  const hasStarted = new Date(event.starts_at) <= new Date();
  const disabled = soldOut || hasStarted;

  // Visual capacity bar scaled to 100 seats for a quick at-a-glance gauge
  const barPercent = soldOut
    ? 0
    : Math.min(100, Math.max(8, Math.round((event.seats_available / 100) * 100)));
  const barColor = soldOut
    ? "bg-rose-400"
    : event.seats_available <= 10
    ? "bg-amber-500"
    : "bg-emerald-500";

  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:shadow-md sm:flex-row">
      {/* Category colour stripe */}
      <div className={`h-2 w-full sm:h-auto sm:w-2.5 sm:shrink-0 ${style.stripe}`} />

      {/* Main ticket body */}
      <div className="flex flex-1 gap-4 p-5">
        {/* Date block */}
        <div className="flex h-20 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-center">
          <span className="text-[11px] font-bold tracking-widest text-stone-500">
            {month}
          </span>
          <span className="text-2xl font-extrabold leading-tight text-stone-900">
            {day}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ring-1 ${style.pill}`}
              >
                {event.category}
              </span>
              <span className="font-mono text-xs font-medium uppercase tracking-wider text-stone-400">
                #{event.code}
              </span>
            </div>

            <h2 className="mt-2 truncate text-lg font-bold tracking-tight text-stone-900 sm:text-xl">
              {event.name}
            </h2>
            <p className="mt-0.5 truncate text-sm font-medium text-stone-600">
              {event.venue}
            </p>
          </div>

          <p className="mt-3 text-xs font-medium text-stone-500">
            {weekdayTime}
          </p>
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
      <div className="flex flex-col justify-between gap-3 bg-stone-50/70 p-5 sm:w-52 sm:shrink-0">
        <div className="flex items-center justify-between sm:block sm:text-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Per Ticket
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-stone-900">
              ₹{Number(event.ticket_price).toFixed(2)}
            </p>
          </div>

          <div className="sm:mt-2">
            {soldOut ? (
              <span className="inline-flex rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
                Sold Out
              </span>
            ) : hasStarted ? (
              <span className="inline-flex rounded-full bg-stone-200 px-3 py-1 text-xs font-semibold text-stone-700">
                Started
              </span>
            ) : (
              <span className="text-xs font-semibold text-stone-700">
                {event.seats_available} seats left
              </span>
            )}
          </div>
        </div>

        {/* Seats-left bar */}
        <div className="space-y-1.5">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-stone-200"
            aria-label={`${event.seats_available} seats available`}
          >
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${barPercent}%` }}
            />
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectBook(event)}
            className="w-full rounded-xl bg-amber-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
          >
            {soldOut ? "Sold Out" : hasStarted ? "Event Started" : "Book"}
          </button>
        </div>
      </div>
    </article>
  );
}
