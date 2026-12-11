export function PosterErrorBanner({ message, onRetry, inverted = false }) {
  if (!message) return null;
  const borderClass = inverted
    ? "border-2 border-oxblood bg-oxblood text-pink"
    : "border border-pink bg-ink text-pink";

  return (
    <div
      role="alert"
      className={`flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center ${borderClass}`}
    >
      <p className="mono-label text-xs leading-relaxed">ERROR: {message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mono-label shrink-0 border border-pink px-3 py-1.5 text-xs text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
        >
          RETRY -&gt;
        </button>
      )}
    </div>
  );
}

export function PosterLoadingGrid({ count = 4 }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className="grid grid-cols-1 gap-4 md:grid-cols-2"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="border border-pink/35 bg-ink p-6"
        >
          <p className="mono-label text-xs text-pink/70">LOADING...</p>
          <div className="mt-4 h-7 w-2/3 border border-pink/25 bg-oxblood/40" />
          <div className="mt-3 h-4 w-1/2 border border-pink/20 bg-oxblood/30" />
        </div>
      ))}
    </div>
  );
}

export function PosterEmptyState({ title, detail, actionLabel, onAction, inverted = false }) {
  const containerClass = inverted
    ? "border border-oxblood/40 bg-pink text-oxblood"
    : "border border-pink/40 bg-oxblood text-pink";

  return (
    <div className={`p-8 text-left ${containerClass}`}>
      <p className="mono-label text-xs opacity-75">EMPTY</p>
      <h2 className="font-poster-sub mt-2 text-2xl">{title}</h2>
      <p className="mt-2 text-xs uppercase tracking-wider opacity-80">{detail}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mono-label mt-5 border border-pink bg-ink px-4 py-2 text-xs text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
