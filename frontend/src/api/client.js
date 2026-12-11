const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.PUBLIC_API_URL ||
  "http://localhost:8000"
).replace(/\/+$/, "");

const TOKEN_KEY = "auth_token";
const USER_KEY = "auth_user";

export function getStoredToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveAuthSession(token, user) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

function extractErrorMessage(data, fallback) {
  if (!data) return fallback;
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((item) => item.msg || "Invalid input")
      .join("; ");
  }
  return fallback;
}

async function apiRequest(path, { method = "GET", body, headers = {} } = {}) {
  const token = getStoredToken();
  const requestHeaders = { ...headers };
  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }
  if (token) {
    requestHeaders["Authorization"] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    console.error("API request failed:", `${API_BASE_URL}${path}`, networkErr);
    const err = new Error(
      `Cannot reach the server (${API_BASE_URL}). It may be waking up or offline — please wait a few seconds and try again.`
    );
    err.status = 0;
    throw err;
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = extractErrorMessage(
      data,
      `Request failed (${response.status})`
    );
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function registerUser({ name, email, password }) {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: { name, email, password },
  });
}

export function loginUser({ email, password }) {
  return apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function listEvents() {
  return apiRequest("/api/events");
}

export function searchEvents(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      query.set(key, String(value).trim());
    }
  });
  const qs = query.toString();
  return apiRequest(qs ? `/api/events/search?${qs}` : "/api/events/search");
}

export function bookEvent(eventId, tickets, idempotencyKey) {
  const headers = idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {};
  return apiRequest(`/api/events/${eventId}/book`, {
    method: "POST",
    body: { tickets },
    headers,
  });
}

export function listMyBookings() {
  return apiRequest("/api/bookings/me");
}

export function cancelBooking(bookingId, tickets) {
  return apiRequest(`/api/bookings/${bookingId}/cancel`, {
    method: "POST",
    body: tickets !== undefined ? { tickets } : undefined,
  });
}

export function createEvent(payload) {
  return apiRequest("/api/events", {
    method: "POST",
    body: payload,
  });
}

export function updateEvent(eventId, payload) {
  const { seats_available: _ignored, ...safePayload } = payload;
  return apiRequest(`/api/events/${eventId}`, {
    method: "PUT",
    body: safePayload,
  });
}

export function deleteEvent(eventId) {
  return apiRequest(`/api/events/${eventId}`, {
    method: "DELETE",
  });
}

export function addEventSeats(eventId, seats) {
  return apiRequest(`/api/events/${eventId}/add-seats`, {
    method: "POST",
    body: { seats },
  });
}
