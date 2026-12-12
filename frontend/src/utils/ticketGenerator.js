import { formatPosterDate, formatPrice } from "./formatters";
import { buildQrMatrix } from "./qrMatrix";

const OXBLOOD = "#70020F";
const PINK = "#FEDEE1";
const INK = "#0A0708";

function wrapTextLines(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function downloadIgniteTicket(booking) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Outer oxblood poster field
  ctx.fillStyle = OXBLOOD;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Inner sharp black ticket card
  ctx.fillStyle = INK;
  ctx.fillRect(24, 24, 912, 372);
  ctx.strokeStyle = PINK;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 912, 372);

  const leftX = 52;
  const leftMaxRight = 640;
  const leftMaxWidth = leftMaxRight - leftX;

  // Header strip
  ctx.fillStyle = PINK;
  ctx.font = "600 13px 'IBM Plex Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText("IGNITE // OFFICIAL E-TICKET STUB", leftX, 64);

  ctx.textAlign = "right";
  ctx.fillText(
    `STATUS: ${String(booking.status || "confirmed").toUpperCase()}`,
    leftMaxRight,
    64
  );
  ctx.textAlign = "left";

  // Hairline rule under header
  ctx.strokeStyle = "rgba(254, 222, 225, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX, 82);
  ctx.lineTo(leftMaxRight, 82);
  ctx.stroke();

  // Event title (wrapped safely within leftMaxWidth)
  ctx.fillStyle = PINK;
  ctx.font = "900 30px 'Archivo', sans-serif";
  const titleLines = wrapTextLines(
    ctx,
    String(booking.event_name || "EVENT").toUpperCase(),
    leftMaxWidth,
    2
  );
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, leftX, 128 + idx * 38);
  });

  // Details (aligned cleanly in two columns: label + value)
  const detailsStartY = titleLines.length > 1 ? 212 : 190;
  const eventAt = formatPosterDate(booking.starts_at);
  const bookedAt = formatPosterDate(booking.booking_time);
  const rows = [
    ["VENUE", String(booking.venue || "TBD").toUpperCase()],
    ["WHEN", `${eventAt.dateLabel} / ${eventAt.timeLabel}`],
    [
      "PASSES",
      `${booking.tickets} ${booking.tickets === 1 ? "TICKET" : "TICKETS"}  •  ${formatPrice(booking.total_price)}`,
    ],
    ["BOOKED", `${bookedAt.dateLabel} ${bookedAt.timeLabel}`],
  ];

  ctx.font = "500 13px 'IBM Plex Mono', monospace";
  rows.forEach(([label, val], idx) => {
    const y = detailsStartY + idx * 28;
    ctx.fillStyle = "rgba(254, 222, 225, 0.65)";
    ctx.fillText(label, leftX, y);
    ctx.fillStyle = PINK;
    ctx.fillText(val.slice(0, 48), leftX + 78, y);
  });

  // Booking ID footer
  ctx.fillStyle = "rgba(254, 222, 225, 0.7)";
  ctx.font = "500 12px 'IBM Plex Mono', monospace";
  ctx.fillText(`BOOKING ID: ${booking.id}`, leftX, 366);

  // Vertical perforated divider
  ctx.save();
  ctx.strokeStyle = "rgba(254, 222, 225, 0.45)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(672, 24);
  ctx.lineTo(672, 396);
  ctx.stroke();
  ctx.restore();

  // QR Code centered inside right stub
  const qrPayload = `IGNITE:${booking.id}`;
  const matrix = buildQrMatrix(qrPayload);
  const quiet = 2;
  const modulePx = 7;
  const boxSize = (matrix.length + quiet * 2) * modulePx;
  const stubCenterX = 672 + Math.floor((936 - 672) / 2);
  const qrX = stubCenterX - Math.floor(boxSize / 2);
  const qrY = 64;

  ctx.fillStyle = PINK;
  ctx.fillRect(qrX, qrY, boxSize, boxSize);

  ctx.fillStyle = OXBLOOD;
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(
          qrX + (c + quiet) * modulePx,
          qrY + (r + quiet) * modulePx,
          modulePx,
          modulePx
        );
      }
    }
  }

  ctx.fillStyle = PINK;
  ctx.font = "600 12px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText("SCAN AT ENTRY", stubCenterX, qrY + boxSize + 30);
  ctx.fillText(
    `#${String(booking.id).slice(-8).toUpperCase()}`,
    stubCenterX,
    qrY + boxSize + 52
  );

  const link = document.createElement("a");
  link.download = `ignite-ticket-${booking.id}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
