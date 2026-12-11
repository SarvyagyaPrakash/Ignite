import time


class InMemoryLoginRateLimiter:
    def __init__(
        self,
        max_attempts_per_ip: int = 5,
        max_attempts_per_email: int = 10,
        window_seconds: int = 15 * 60,
    ) -> None:
        self._max_attempts_per_ip = max_attempts_per_ip
        self._max_attempts_per_email = max_attempts_per_email
        self._window_seconds = window_seconds
        self._failures: dict[tuple[str, str], list[float]] = {}
        self._email_failures: dict[str, list[float]] = {}

    def _prune(self, store: dict, key, now: float) -> list[float]:
        cutoff = now - self._window_seconds
        recent = [ts for ts in store.get(key, []) if ts > cutoff]
        if recent:
            store[key] = recent
        else:
            store.pop(key, None)
        return recent

    def is_blocked(self, email: str, ip: str) -> bool:
        normalized_email = email.lower()
        now = time.monotonic()
        recent_ip = self._prune(self._failures, (normalized_email, ip), now)
        recent_email = self._prune(self._email_failures, normalized_email, now)
        return (
            len(recent_ip) >= self._max_attempts_per_ip
            or len(recent_email) >= self._max_attempts_per_email
        )

    def record_failure(self, email: str, ip: str) -> None:
        normalized_email = email.lower()
        now = time.monotonic()

        ip_key = (normalized_email, ip)
        recent_ip = self._prune(self._failures, ip_key, now)
        recent_ip.append(now)
        self._failures[ip_key] = recent_ip

        recent_email = self._prune(self._email_failures, normalized_email, now)
        recent_email.append(now)
        self._email_failures[normalized_email] = recent_email

    def reset_on_success(self, email: str, ip: str) -> None:
        normalized_email = email.lower()
        self._failures.pop((normalized_email, ip), None)
        self._email_failures.pop(normalized_email, None)

    def reset(self) -> None:
        self._failures.clear()
        self._email_failures.clear()


login_rate_limiter = InMemoryLoginRateLimiter()


def reset_login_limiter() -> None:
    login_rate_limiter.reset()
