export function formatPosterDate(isoString) {
  if (!isoString) {
    return {
      dateLabel: "DATE UNAVAILABLE",
      timeLabel: "--:--",
      dateKey: "UNSCHEDULED",
    };
  }
  const date = new Date(isoString);
  return {
    dateLabel: date
      .toLocaleDateString(undefined, {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
      .toUpperCase(),
    timeLabel: date
      .toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      })
      .toUpperCase(),
    dateKey: date
      .toLocaleDateString(undefined, {
        weekday: "long",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
      .toUpperCase(),
  };
}

export function formatPrice(amount) {
  return `INR ${Number(amount).toFixed(2)}`;
}

export function toStartOfDayWithTimezone(dateString) {
  return new Date(`${dateString}T00:00:00`).toISOString();
}

export function toEndOfDayWithTimezone(dateString) {
  return new Date(`${dateString}T23:59:59.999`).toISOString();
}

export function toLocalDateTimeInput(isoString) {
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function isEventSoldOut(event) {
  return event.seats_available <= 0;
}

export function isEventStarted(event) {
  return new Date(event.starts_at) <= new Date();
}
