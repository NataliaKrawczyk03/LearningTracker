"""Request and response bodies, as described in docs/api.md."""

from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
DailyGoal = Annotated[int, Field(ge=1, le=1440)]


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


class UserUpdate(BaseModel):
    """PATCH: only the fields that are sent change. Email and password are out of scope."""

    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    last_name: Name | None = None
    daily_goal_minutes: DailyGoal | None = None

    @model_validator(mode="after")
    def _no_nulls(self) -> "UserUpdate":
        # Fields may be left out, but not sent as null: every column is NOT NULL.
        for field in self.model_fields_set:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null.")
        return self
