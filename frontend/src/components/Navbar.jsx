import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate("/login", { replace: true });
  };

  const navLinkClass =
    "mono-label text-xs text-pink hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink";

  return (
    <header className="border-b border-pink/40 bg-oxblood text-pink">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          to={isAuthenticated ? "/events" : "/"}
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-3 font-poster text-xl tracking-tight text-pink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink sm:text-2xl"
        >
          <img
            src="/ignite-logo.png"
            alt=""
            aria-hidden="true"
            className="h-12 w-auto object-contain sm:h-16"
          />
          <span>IGNITE</span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 md:flex"
        >
          {isAuthenticated ? (
            <>
              <Link to="/events" className={navLinkClass}>
                EVENTS
              </Link>
              <Link to="/bookings" className={navLinkClass}>
                MY BOOKINGS
              </Link>
              {user?.role === "admin" && (
                <Link to="/admin" className={navLinkClass}>
                  ADMIN
                </Link>
              )}
              <span className="mono-label border-l border-pink/35 pl-4 text-xs text-pink/80">
                {user?.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="mono-label border border-pink/50 px-3 py-1.5 text-xs text-pink hover:bg-pink hover:text-oxblood focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
              >
                LOG OUT
              </button>
              <Link
                to="/events"
                className="mono-label border border-pink bg-ink px-4 py-1.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
              >
                BOOK TICKETS
              </Link>
            </>
          ) : (
            <>
              <Link to="/login" className={navLinkClass}>
                LOGIN
              </Link>
              <Link to="/register" className={navLinkClass}>
                REGISTER
              </Link>
              <Link
                to="/login"
                className="mono-label border border-pink bg-ink px-4 py-1.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
              >
                BOOK TICKETS
              </Link>
            </>
          )}
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-menu"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="mono-label border border-pink/60 px-3 py-1.5 text-xs text-pink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink md:hidden"
        >
          {menuOpen ? "CLOSE" : "MENU"}
        </button>
      </div>

      {/* Collapsed mobile menu */}
      {menuOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile navigation"
          className="flex flex-col border-t border-pink/35 bg-oxblood px-4 py-4 md:hidden"
        >
          {isAuthenticated ? (
            <div className="flex flex-col gap-3">
              <span className="mono-label border-b border-pink/25 pb-2 text-xs text-pink/80">
                SIGNED IN: {user?.name} ({user?.role})
              </span>
              <Link
                to="/events"
                onClick={() => setMenuOpen(false)}
                className="mono-label py-1 text-xs text-pink"
              >
                EVENTS
              </Link>
              <Link
                to="/bookings"
                onClick={() => setMenuOpen(false)}
                className="mono-label py-1 text-xs text-pink"
              >
                MY BOOKINGS
              </Link>
              {user?.role === "admin" && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="mono-label py-1 text-xs text-pink"
                >
                  ADMIN
                </Link>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mono-label border border-pink/60 px-3 py-2 text-xs text-pink"
                >
                  LOG OUT
                </button>
                <Link
                  to="/events"
                  onClick={() => setMenuOpen(false)}
                  className="mono-label border border-pink bg-ink px-4 py-2 text-xs font-semibold text-pink"
                >
                  BOOK TICKETS
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="mono-label py-1 text-xs text-pink"
              >
                LOGIN
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className="mono-label py-1 text-xs text-pink"
              >
                REGISTER
              </Link>
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="mono-label mt-1 inline-block border border-pink bg-ink px-4 py-2 text-center text-xs font-semibold text-pink"
              >
                BOOK TICKETS
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
