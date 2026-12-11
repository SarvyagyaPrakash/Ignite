import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { registerUser } from "../api/client";
import { PosterErrorBanner } from "../components/PosterStates";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await registerUser({ name, email, password });
      navigate("/login", { replace: true, state: { registered: true } });
    } catch (err) {
      setError(err.message || "Registration failed");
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
            className="font-poster pointer-events-none select-none absolute -bottom-6 -right-4 text-[clamp(4.5rem,12vw,9rem)] text-ghost"
          >
            JOIN
          </div>
          <p className="mono-label relative text-xs text-pink/80">
            02 // NEW PASS HOLDER
          </p>
          <h1 className="font-poster relative mt-4 text-[clamp(2.1rem,4.5vw,3.9rem)] text-pink">
            CREATE
            <br />
            ACCOUNT
          </h1>
          <p className="mono-label relative mt-6 max-w-sm text-xs leading-relaxed text-pink/80">
            REGISTER ONCE TO BROWSE UPCOMING EVENTS AND BOOK SEATS INSTANTLY.
          </p>
        </section>

        {/* Right Underline Form */}
        <section className="p-6 sm:p-10">
          {error && (
            <div className="mb-6">
              <PosterErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="register-name"
                className="mono-label block text-xs text-pink"
              >
                FULL NAME
              </label>
              <input
                id="register-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ALICE SHARMA"
                className="mt-2 w-full border-0 border-b border-pink/60 bg-transparent px-0 py-2.5 text-sm text-pink placeholder:text-pink/40 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink"
              />
            </div>

            <div>
              <label
                htmlFor="register-email"
                className="mono-label block text-xs text-pink"
              >
                EMAIL ADDRESS
              </label>
              <input
                id="register-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ALICE@EXAMPLE.COM"
                className="mt-2 w-full border-0 border-b border-pink/60 bg-transparent px-0 py-2.5 text-sm text-pink placeholder:text-pink/40 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink"
              />
            </div>

            <div>
              <label
                htmlFor="register-password"
                className="mono-label block text-xs text-pink"
              >
                PASSWORD (8 TO 128 CHARS)
              </label>
              <input
                id="register-password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="MINIMUM 8 CHARACTERS"
                className="mt-2 w-full border-0 border-b border-pink/60 bg-transparent px-0 py-2.5 text-sm text-pink placeholder:text-pink/40 focus:border-pink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mono-label w-full border border-pink bg-ink px-5 py-3.5 text-xs font-semibold text-pink hover:bg-pink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "CREATING ACCOUNT..." : "CREATE ACCOUNT ->"}
            </button>
          </form>

          <div className="mt-8 border-t border-pink/30 pt-5">
            <p className="mono-label text-xs text-pink/80">
              ALREADY REGISTERED?{" "}
              <Link
                to="/login"
                className="text-pink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
              >
                SIGN IN -&gt;
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
