import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import * as apiClient from "../api/client";
import RegisterPage from "../pages/RegisterPage";

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<div>LOGIN PAGE</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("RegisterPage", () => {
  it("submits valid details and redirects to /login", async () => {
    const user = userEvent.setup();
    const regSpy = vi.spyOn(apiClient, "registerUser").mockResolvedValueOnce({
      id: "u1",
      name: "Alice",
      email: "alice@example.com",
      role: "user",
    });

    renderRegister();
    await user.type(screen.getByLabelText(/full name/i), "Alice");
    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i, { selector: "input" }), "strongpassword123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText("LOGIN PAGE")).toBeInTheDocument();
    });
    expect(regSpy).toHaveBeenCalledWith({
      name: "Alice",
      email: "alice@example.com",
      password: "strongpassword123",
    });
  });

  it("displays an error banner when registration fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "registerUser").mockRejectedValueOnce(
      new Error("Email already registered")
    );

    renderRegister();
    await user.type(screen.getByLabelText(/full name/i), "Alice");
    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i, { selector: "input" }), "strongpassword123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "ERROR: Email already registered"
    );
  });
});
