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
  it("lets multi-ticket bookings choose seats or all, and cancels single-ticket bookings right away", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "listMyBookings").mockResolvedValue([
      {
        id: "b1",
        user_id: "u1",
        event_id: "e1",
        event_name: "Upcoming Jazz",
        venue: "Blue Note",
        starts_at: "2028-06-15T18:30:00Z",
        tickets: 5,
        total_price: 1250,
        booking_time: "2026-12-11T12:00:00Z",
        status: "confirmed",
        can_cancel: true,
      },
      {
        id: "b2",
        user_id: "u1",
        event_id: "e2",
        event_name: "Solo Concert",
        venue: "Town Hall",
        starts_at: "2028-07-01T18:30:00Z",
        tickets: 1,
        total_price: 200,
        booking_time: "2026-12-10T12:00:00Z",
        status: "confirmed",
        can_cancel: true,
      },
    ]);
    const cancelSpy = vi
      .spyOn(apiClient, "cancelBooking")
      .mockResolvedValue({ id: "b1", status: "confirmed" });

    renderMyBookings();

    expect(await screen.findByText("Upcoming Jazz")).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /download ticket ->/i })
    ).toHaveLength(2);
    const cancelButtons = screen.getAllByRole("button", { name: /^cancel ->$/i });
    expect(cancelButtons).toHaveLength(2);

    // Multi-ticket booking opens seat selector
    await user.click(cancelButtons[0]);
    expect(
      screen.getByText(/select seats to cancel \(1 to 5\)/i)
    ).toBeInTheDocument();

    // Increase from 1 to 2 seats and confirm
    await user.click(screen.getByRole("button", { name: /increase seats to cancel/i }));
    await user.click(screen.getByRole("button", { name: /confirm cancel \(2\) ->/i }));
    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith("b1", 2);
    });

    // Single-ticket booking cancels right away without seat selector
    await user.click(cancelButtons[1]);
    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith("b2", 1);
    });
  });
});
