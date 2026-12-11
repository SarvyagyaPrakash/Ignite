import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import * as apiClient from "../api/client";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import MyBookingsPage from "../pages/MyBookingsPage";

function renderMyBookings() {
  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

describe("MyBookingsPage", () => {
  it("splits bookings into upcoming and past/cancelled, and confirms cancel in-page", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "listMyBookings").mockResolvedValue([
      {
        id: "b1",
        user_id: "u1",
        event_id: "e1",
        event_name: "Upcoming Jazz",
        venue: "Blue Note",
        starts_at: "2028-06-15T18:30:00Z",
        tickets: 2,
        total_price: 500,
        booking_time: "2026-12-11T12:00:00Z",
        status: "confirmed",
        can_cancel: true,
      },
      {
        id: "b2",
        user_id: "u1",
        event_id: "e2",
        event_name: "Old Cancelled Show",
        venue: "Town Hall",
        starts_at: "2028-07-01T18:30:00Z",
        tickets: 1,
        total_price: 200,
        booking_time: "2026-12-10T12:00:00Z",
        status: "cancelled",
        can_cancel: false,
      },
    ]);
    const cancelSpy = vi
      .spyOn(apiClient, "cancelBooking")
      .mockResolvedValueOnce({ id: "b1", status: "cancelled" });

    renderMyBookings();

    expect(await screen.findByText("Upcoming Jazz")).toBeInTheDocument();
    expect(screen.getByText("UPCOMING (1)")).toBeInTheDocument();
    expect(screen.getByText("PAST OR CANCELLED (1)")).toBeInTheDocument();

    // Only one Cancel button (for Upcoming Jazz)
    const cancelButtons = screen.getAllByRole("button", { name: /^cancel ->$/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    expect(
      screen.getByText(/confirm cancellation and return 2 seat/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /confirm cancel ->/i }));
    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith("b1");
    });
  });
});
