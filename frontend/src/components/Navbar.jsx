import { Link, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/events" className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-600 font-mono text-sm font-bold text-white shadow-sm">
            SP
          </span>
          <div>
            <span className="text-lg font-bold tracking-tight text-stone-900">
              StubPass
            </span>
            <span className="hidden text-xs text-stone-500 sm:block">
              Live Event Tickets
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-5">
          {isAuthenticated ? (
            <>
              <Link
                to="/events"
                className="text-sm font-medium text-stone-700 hover:text-amber-700"
              >
                Events
              </Link>
              <Link
                to="/bookings"
                className="text-sm font-medium text-stone-700 hover:text-amber-700"
              >
                My Bookings
              </Link>
              {user?.role === "admin" && (
                <Link
                  to="/admin"
                  className="text-sm font-medium text-amber-700 hover:underline"
                >
                  Admin
                </Link>
              )}
              <div className="flex items-center gap-2 rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700">
                <span className="max-w-28 truncate">{user?.name}</span>
                {user?.role === "admin" && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-amber-800">
                    Admin
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-stone-700 hover:text-amber-700"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-amber-700"
              >
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
