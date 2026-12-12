import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import * as apiClient from "../api/client";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import LoginPage from "../pages/LoginPage";

function renderLogin() {
  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/events" element={<div>EVENTS DASHBOARD</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

describe("LoginPage", () => {
  it("submits credentials, saves session, and navigates to /events", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "loginUser").mockResolvedValueOnce({
      access_token: "jwt-123",
      token_type: "bearer",
      user: { id: "u1", name: "Alice", email: "alice@example.com", role: "user" },
    });

    renderLogin();
    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i, { selector: "input" }), "strongpassword123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText("EVENTS DASHBOARD")).toBeInTheDocument();
    });
    expect(sessionStorage.getItem("auth_token")).toBe("jwt-123");
  });

  it("displays an error banner with ERROR prefix when login fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "loginUser").mockRejectedValueOnce(
      new Error("Invalid email or password")
    );

    renderLogin();
    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i, { selector: "input" }), "wrongpassword");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "ERROR: Invalid email or password"
    );
  });

  it("toggles password visibility when clicking SHOW and HIDE", async () => {
    const user = userEvent.setup();
    renderLogin();

    const passwordInput = screen.getByLabelText("PASSWORD");
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: /hide password/i }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });
});
