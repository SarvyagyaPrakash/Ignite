import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import * as apiClient from "../api/client";
import BookingDialog from "../components/BookingDialog";

const sampleEvent = {
  id: "evt-1",
  code: "music-101",
  name: "Midnight Jazz",
  venue: "Blue Note",
  category: "music",
  starts_at: "2028-06-15T18:30:00Z",
  ticket_price: 250,
  seats_available: 5,
};

describe("BookingDialog", () => {
  it("updates live total with stepper, reuses Idempotency-Key on retry, and renders printed stub", async () => {
    const user = userEvent.setup();
    const bookSpy = vi
      .spyOn(apiClient, "bookEvent")
      .mockRejectedValueOnce(new Error("Temporary network error"))
      .mockResolvedValueOnce({
        id: "bkg-99",
        user_id: "u1",
        event_id: "evt-1",
        event_name: "Midnight Jazz",
        tickets: 2,
        total_price: 500,
        booking_time: "2026-12-11T12:00:00Z",
        status: "confirmed",
      });

    render(
      <MemoryRouter>
        <BookingDialog event={sampleEvent} onClose={vi.fn()} onSuccess={vi.fn()} />
      </MemoryRouter>
    );

    // Step up from 1 to 2 tickets
    await user.click(screen.getByRole("button", { name: /increase ticket count/i }));
    expect(screen.getByText(/LIVE TOTAL \(2 X INR 250\.00\)/i)).toBeInTheDocument();

    // First attempt fails
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "ERROR: Temporary network error"
    );

    // Retry same attempt -> must reuse the exact same Idempotency-Key
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));
    await waitFor(() => {
      expect(screen.getByText(/PRINTED STUB \/\/ CONFIRMED/i)).toBeInTheDocument();
    });

    expect(bookSpy).toHaveBeenCalledTimes(2);
    const firstKey = bookSpy.mock.calls[0][2];
    const secondKey = bookSpy.mock.calls[1][2];
    expect(firstKey).toBeTruthy();
    expect(secondKey).toBe(firstKey);
  });

  it("disables booking controls when event is sold out", () => {
    render(
      <MemoryRouter>
        <BookingDialog
          event={{ ...sampleEvent, seats_available: 0 }}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole("button", { name: /^sold out$/i })).toBeDisabled();
  });
});
