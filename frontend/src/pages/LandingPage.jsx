import { Link, Navigate } from "react-router";
import { useAuth } from "../context/AuthContext";

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/events" replace />;
  }

  return (
    <main className="overflow-x-hidden bg-oxblood text-pink">
      {/* Top Poster Hero */}
      <section className="relative overflow-hidden border-b border-pink/35 px-4 pt-10 pb-12 sm:px-6 sm:pt-16 sm:pb-16">
        <div
          aria-hidden="true"
          className="font-poster pointer-events-none select-none absolute -right-10 top-2 text-[clamp(6rem,24vw,20rem)] text-ghost"
        >
          IGNITE
        </div>

        <div className="relative mx-auto max-w-7xl">
          <p className="mono-label mb-4 text-xs text-pink/80">
            ISSUE NO. 01 // EVENT TICKET SYSTEM
          </p>
          <h1 className="font-poster text-[clamp(3.2rem,13vw,10.5rem)] text-pink">
            IGNITE
          </h1>

          {/* Mono meta row */}
          <div className="mt-10 grid grid-cols-2 border-y border-pink/40 py-3 text-xs sm:grid-cols-4">
            <span className="mono-label py-1">01 / SEARCH</span>
            <span className="mono-label py-1 sm:border-l sm:border-pink/30 sm:pl-4">
              02 / BOOK
            </span>
            <span className="mono-label py-1 sm:border-l sm:border-pink/30 sm:pl-4">
              03 / MANAGE
            </span>
            <span className="mono-label py-1 sm:border-l sm:border-pink/30 sm:pl-4">
              04 / CANCEL
            </span>
          </div>

          {/* Black positioning card with ruled rows */}
          <div className="mt-10 max-w-2xl border border-pink/50 bg-ink text-pink">
            <p className="border-b border-pink/30 p-6 text-sm uppercase leading-relaxed tracking-wide">
              LIVE EVENT SCHEDULES, ATOMIC SEAT RESERVATIONS, AND PRINT-READY
              BOOKING STUBS.
            </p>
            <Link
              to="/register"
              className="flex items-center justify-between border-b border-pink/30 px-6 py-4 text-sm uppercase tracking-widest transition hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              <span>REGISTER NEW ACCOUNT</span>
              <span>-&gt;</span>
            </Link>
            <Link
              to="/login"
              className="flex items-center justify-between px-6 py-4 text-sm uppercase tracking-widest transition hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              <span>LOGIN TO EXISTING ACCOUNT</span>
              <span>-&gt;</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Closing Band */}
      <section className="relative overflow-hidden px-4 pt-14 pb-24 sm:px-6 sm:pt-20 sm:pb-32">
        <div
          aria-hidden="true"
          className="font-poster pointer-events-none select-none absolute -bottom-8 left-0 right-0 whitespace-nowrap text-[clamp(5rem,20vw,16rem)] text-ghost"
        >
          IGNITE
        </div>

        <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <h2 className="font-poster-sub max-w-3xl text-[clamp(2.2rem,6vw,4.5rem)] text-pink">
            EVERY SEAT ACCOUNTED FOR.
          </h2>
          <Link
            to="/login"
            className="mono-label shrink-0 border border-pink bg-ink px-6 py-4 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
          >
            ENTER IGNITE -&gt;
          </Link>
        </div>
      </section>
    </main>
  );
}
