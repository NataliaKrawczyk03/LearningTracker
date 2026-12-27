"""Request and response bodies, as described in docs/api.md."""

from datetime import date, datetime
from typing import Annotated, ClassVar

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    ValidationInfo,
    field_validator,
    model_validator,
)
from pydantic_core import PydanticCustomError

from app.models import GoalColor, TaskStatus

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
DailyGoal = Annotated[int, Field(ge=1, le=1440)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]
PlannedMinutes = Annotated[int, Field(ge=0, le=100_000)]
GoalName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
GoalCode = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=3)]
Weekday = Annotated[int, Field(ge=0, le=6)]


class PatchModel(BaseModel):
    """PATCH body: fields may be left out, but only NULLABLE ones may be sent as null."""

    model_config = ConfigDict(extra="forbid")
    NULLABLE: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="after")
    def _no_nulls(self):
        for field in self.model_fields_set - self.NULLABLE:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null.")
        return self


class RegisterIn(BaseModel):
    email: EmailStr
    name: Name
    last_name: Name
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    last_name: str
    active: bool
    daily_goal_minutes: int
    created_at: date


class UserUpdate(PatchModel):
    """Email and password are out of scope for this endpoint."""

    name: Name | None = None
    last_name: Name | None = None
    daily_goal_minutes: DailyGoal | None = None


class ListIn(BaseModel):
    title: Title
    description: Description | None = None


class ListUpdate(PatchModel):
    NULLABLE: ClassVar[frozenset[str]] = frozenset({"description"})

    title: Title | None = None
    description: Description | None = None


class ListOut(BaseModel):
    id: int
    title: str
    description: str | None
    created_at: date


class TaskIn(BaseModel):
    title: Title
    list_id: int | None = None
    planned_minutes: PlannedMinutes = 0


class TaskUpdate(PatchModel):
    """list_id: null detaches the task from its list. status "done" goes through /complete."""

    NULLABLE: ClassVar[frozenset[str]] = frozenset({"list_id"})

    title: Title | None = None
    list_id: int | None = None
    planned_minutes: PlannedMinutes | None = None
    status: TaskStatus | None = None


class TaskOut(BaseModel):
    id: int
    list_id: int | None
    title: str
    planned_minutes: int
    spent_minutes: int
    remaining_minutes: int
    status: TaskStatus
    completed_at: datetime | None
    created_at: date


class TimeIn(BaseModel):
    minutes: int = Field(gt=0)


class GoalIn(BaseModel):
    name: GoalName
    code: GoalCode
    color: GoalColor
    daily_minutes: int = Field(ge=1, le=1440)
    weekly_minutes: int = Field(ge=1, le=10_080)
    days: list[Weekday] = Field(min_length=1)

    @field_validator("weekly_minutes")
    @classmethod
    def _weekly_covers_daily(cls, weekly: int, info: ValidationInfo) -> int:
        if weekly < info.data.get("daily_minutes", 0):
            raise PydanticCustomError(
                "weekly_below_daily", "Weekly minutes cannot be lower than daily minutes."
            )
        return weekly

    @field_validator("days")
    @classmethod
    def _unique_sorted_days(cls, days: list[int]) -> list[int]:
        return sorted(set(days))


class GoalOut(BaseModel):
    id: int
    name: str
    code: str
    color: GoalColor
    daily_minutes: int
    weekly_minutes: int
    days: list[int]
    entry_count: int


class EntryIn(BaseModel):
    goal_id: int
    entry_date: date
    minutes: int = Field(ge=1, le=600)
    note: str = Field(default="", max_length=500)


class EntryOut(BaseModel):
    id: int
    goal_id: int
    entry_date: date
    minutes: int
    note: str
