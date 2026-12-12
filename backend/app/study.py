from datetime import date

from sqlalchemy.dialects import postgresql, sqlite
from sqlmodel import Session

from app.models import StudyDay


def add_study_minutes(session: Session, user_id: int, day: date, minutes: int) -> None:
    """Record the day as a study day and add the minutes to it. Doesn't commit.

    One atomic upsert on UNIQUE (user_id, study_date), so two requests at once
    can't create a duplicate day or lose minutes.
    """
    dialect = postgresql if session.get_bind().dialect.name == "postgresql" else sqlite
    table = StudyDay.__table__
    stmt = dialect.insert(table).values(user_id=user_id, study_date=day, minutes=minutes)
    stmt = stmt.on_conflict_do_update(
        index_elements=["user_id", "study_date"],
        set_={"minutes": table.c.minutes + stmt.excluded.minutes},
    )
    session.exec(stmt)
