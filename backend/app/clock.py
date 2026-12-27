from datetime import date, datetime
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import Depends

WARSAW = ZoneInfo("Europe/Warsaw")


def get_today() -> date:
    """Today in Polish time, not UTC. A FastAPI dependency so tests can override it."""
    return datetime.now(WARSAW).date()


Today = Annotated[date, Depends(get_today)]
