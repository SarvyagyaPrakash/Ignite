import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import EventTicketCard from "../components/EventTicketCard";

const futureEvent = {
  id: "evt-1",
  code: "music-101",
  name: "Midnight Jazz",
  venue: "Blue Note",
  category: "music",
  starts_at: "2028-06-15T18:30:00Z",
  ticket_price: 500,
  seats_available: 12,
};

describe("EventTicketCard", () => {
  it("renders event details and calls onSelect when clicked", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<EventTicketCard event={futureEvent} onSelect={onSelect} />);

    expect(screen.getByText("Midnight Jazz")).toBeInTheDocument();
    expect(screen.getByText("#music-101")).toBeInTheDocument();
    expect(screen.getByText("INR 500.00")).toBeInTheDocument();
    expect(screen.getByText("12 LEFT")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /open & book/i }));
    expect(onSelect).toHaveBeenCalledWith(futureEvent);
  });

  it("shows SOLD OUT and strikes through title when 0 seats remain", () => {
    render(
      <EventTicketCard
        event={{ ...futureEvent, seats_available: 0 }}
        onSelect={vi.fn()}
      />
    );

    expect(screen.getByText("Midnight Jazz")).toHaveClass("line-through");
    expect(screen.getByText("SOLD OUT")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /sold out — details/i })
    ).toBeInTheDocument();
  });
});
