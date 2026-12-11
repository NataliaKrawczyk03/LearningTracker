from datetime import date, datetime
from zoneinfo import ZoneInfo

WARSAW = ZoneInfo("Europe/Warsaw")


def get_today() -> date:
    """Today in Polish time, not UTC. A FastAPI dependency so tests can override it."""
    return datetime.now(WARSAW).date()
