import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { loginUser } from "../api/client";
import { PosterErrorBanner } from "../components/PosterStates";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const registeredMessage = location.state?.registered
    ? "ACCOUNT CREATED. SIGN IN BELOW."
    : "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await loginUser({ email, password });
      login(data);
      navigate("/events", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to log in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="grid grid-cols-1 border border-pink/40 lg:grid-cols-2">
        {/* Left Poster Headline */}
        <section className="relative overflow-hidden border-b border-pink/40 p-6 sm:p-10 lg:border-r lg:border-b-0">
          <div
            aria-hidden="true"
            className="font-poster pointer-events-none select-none absolute -bottom-6 -right-4 text-[clamp(5rem,14vw,10rem)] text-ghost"
          >
            LOGIN
          </div>
          <p className="mono-label relative text-xs text-pink/80">
            01 // AUTHENTICATION
          </p>
          <h1 className="font-poster relative mt-4 text-[clamp(3.2rem,8vw,6.5rem)] text-pink">
            SIGN
            <br />
            IN
          </h1>
          <p className="mono-label relative mt-6 max-w-sm text-xs leading-relaxed text-pink/80">
            ACCESS UPCOMING EVENTS, BOOK TICKETS, AND MANAGE YOUR RESERVATIONS.
          </p>
        </section>

        {/* Right Underline Form */}
        <section className="p-6 sm:p-10">
          {registeredMessage && (
            <div
              role="status"
              className="mb-6 border border-pink bg-ink px-4 py-3 text-xs uppercase tracking-wider text-pink"
            >
              OK: {registeredMessage}
            </div>
          )}

          {error && (
            <div className="mb-6">
              <PosterErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="login-email"
                className="mono-label block text-xs text-pink"
              >
                EMAIL ADDRESS
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="YOU@EXAMPLE.COM"
                className="mt-2 w-full border-0 border-b border-pink/60 bg-transparent px-0 py-2.5 text-sm text-pink placeholder:text-pink/40 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mono-label block text-xs text-pink"
              >
                PASSWORD
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="ENTER PASSWORD"
                className="mt-2 w-full border-0 border-b border-pink/60 bg-transparent px-0 py-2.5 text-sm text-pink placeholder:text-pink/40 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mono-label w-full border border-pink bg-ink px-5 py-3.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "SIGNING IN..." : "SIGN IN ->"}
            </button>
          </form>

          <div className="mt-8 border-t border-pink/30 pt-5">
            <p className="mono-label text-xs text-pink/80">
              NO ACCOUNT YET?{" "}
              <Link
                to="/register"
                className="text-pink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
              >
                REGISTER -&gt;
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
