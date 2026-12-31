"""Request-scoped calendar date. Offset minutes east of UTC, UTC fallback."""
from contextvars import ContextVar
from datetime import date, datetime, timedelta, timezone

offset_minutes: ContextVar[int] = ContextVar("offset_minutes", default=0)


def today() -> date:
    return datetime.now(timezone(timedelta(minutes=offset_minutes.get()))).date()


def calendar_date(value: str) -> date:
    parsed = date.fromisoformat(value)
    if parsed.isoformat() != value or not date(1900, 1, 1) <= parsed <= today():
        raise ValueError("Invalid calendar date.")
    return parsed
