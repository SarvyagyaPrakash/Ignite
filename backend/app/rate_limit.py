import time


class InMemoryLoginRateLimiter:
    def __init__(self, max_attempts: int = 5, window_seconds: int = 15 * 60) -> None:
        self._max_attempts = max_attempts
        self._window_seconds = window_seconds
        self._failures: dict[tuple[str, str], list[float]] = {}

    def _prune(self, key: tuple[str, str], now: float) -> list[float]:
        cutoff = now - self._window_seconds
        recent = [ts for ts in self._failures.get(key, []) if ts > cutoff]
        if recent:
            self._failures[key] = recent
        else:
            self._failures.pop(key, None)
        return recent

    def is_blocked(self, email: str, ip: str) -> bool:
        key = (email.lower(), ip)
        recent = self._prune(key, time.monotonic())
        return len(recent) >= self._max_attempts

    def record_failure(self, email: str, ip: str) -> None:
        key = (email.lower(), ip)
        now = time.monotonic()
        recent = self._prune(key, now)
        recent.append(now)
        self._failures[key] = recent

    def reset_on_success(self, email: str, ip: str) -> None:
        self._failures.pop((email.lower(), ip), None)

    def reset(self) -> None:
        self._failures.clear()


login_rate_limiter = InMemoryLoginRateLimiter()


def reset_login_limiter() -> None:
    login_rate_limiter.reset()
