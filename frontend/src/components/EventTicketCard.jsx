import {
  formatPosterDate,
  formatPrice,
  isEventSoldOut,
  isEventStarted,
} from "../utils/formatters";

export default function EventTicketCard({ event, onSelect }) {
  const { dateLabel, timeLabel } = formatPosterDate(event.starts_at);
  const soldOut = isEventSoldOut(event);
  const started = isEventStarted(event);
  const monogram = (event.category?.[0] || event.name?.[0] || "E").toUpperCase();

  return (
    <article className="relative flex flex-col justify-between overflow-hidden border border-pink/40 bg-ink p-6 text-pink">
      {/* Large ghost monogram */}
      <div
        aria-hidden="true"
        className="font-poster pointer-events-none select-none absolute -right-3 -top-5 text-[9rem] leading-none text-ghost opacity-55"
      >
        {monogram}
      </div>

      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pink/25 pb-3">
          <span className="mono-label text-xs text-pink">
            {event.category}
          </span>
          <span className="mono-label text-xs text-pink/70">
            #{event.code}
          </span>
        </div>

        <h3
          className={`font-poster-sub mt-4 text-2xl sm:text-3xl ${
            soldOut ? "line-through opacity-75" : ""
          }`}
        >
          {event.name}
        </h3>

        <dl className="mt-4 space-y-1.5 text-xs uppercase tracking-wider">
          <div className="flex justify-between gap-4">
            <dt className="text-pink/65">DATE</dt>
            <dd className="text-right text-pink">
              {dateLabel} / {timeLabel}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-pink/65">VENUE</dt>
            <dd className="truncate text-right text-pink">{event.venue}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-pink/65">PRICE</dt>
            <dd className="text-right font-semibold text-pink">
              {formatPrice(event.ticket_price)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-pink/65">SEATS</dt>
            <dd className="text-right text-pink">
              {soldOut ? (
                <span className="font-semibold">SOLD OUT</span>
              ) : started ? (
                <span>STARTED</span>
              ) : (
                <span>{event.seats_available} LEFT</span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="relative mt-6 border-t border-pink/25 pt-4">
        <button
          type="button"
          onClick={() => onSelect(event)}
          className="mono-label flex w-full items-center justify-between border border-pink bg-oxblood px-4 py-2.5 text-xs font-semibold text-pink transition hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
        >
          <span>
            {soldOut
              ? "SOLD OUT — DETAILS"
              : started
              ? "STARTED — DETAILS"
              : "OPEN & BOOK"}
          </span>
          <span>-&gt;</span>
        </button>
      </div>
    </article>
  );
}
