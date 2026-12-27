# LearningTracker API – proposed endpoints

Proposal based on the database structure (`users`, `goals`, `entries`, `lists`, `tasks`, `study_days`). All paths use the `/api` prefix.

## Conventions

- Prefix: `/api`
- Format: JSON, field names in snake_case.
- Dates: `YYYY-MM-DD` (`created_at`, `study_date`, `entry_date`). Exception: `completed_at` also contains a time, so it is ISO 8601 with the `Europe/Warsaw` offset, e.g. `2026-12-06T18:30:00+01:00`.
- Minutes: always integers.
- Authentication: `Authorization: Bearer <access_token>` header. Endpoints marked "Auth: yes" return 401 without a valid token.
- Each user sees only their own resources. A resource belonging to another user returns **404** (we do not reveal that it exists).
- `user_id` always comes from the token, never from the request body.
- `remaining_minutes` is not a column – the backend computes `planned_minutes - spent_minutes`.
- The study day is determined in the `Europe/Warsaw` timezone.
- The `detail` error messages are in English; they are shown as-is in the examples below.

### Error format

Codes 400, 401, 404, 409:

```json
{"detail": "Error message."}
```

Code 422 (validation, default FastAPI format):

```json
{
  "detail": [
    {
      "type": "missing",
      "loc": ["body", "title"],
      "msg": "Field required",
      "input": {}
    }
  ]
}
```

In the descriptions below, 422 only lists what is being validated.

### Overview

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | no | Register |
| POST | `/api/auth/login` | no | Log in |
| GET | `/api/users/me` | yes | Current user's data |
| PATCH | `/api/users/me` | yes | Update first/last name or daily goal |
| DELETE | `/api/users/me` | yes | Delete account |
| POST | `/api/lists` | yes | Create a list |
| GET | `/api/lists` | yes | List the user's lists |
| GET | `/api/lists/{list_id}` | yes | List details |
| PATCH | `/api/lists/{list_id}` | yes | Edit a list |
| DELETE | `/api/lists/{list_id}` | yes | Delete a list |
| POST | `/api/tasks` | yes | Create a task |
| GET | `/api/tasks` | yes | List tasks (filters) |
| GET | `/api/tasks/{task_id}` | yes | Task details |
| PATCH | `/api/tasks/{task_id}` | yes | Edit a task |
| POST | `/api/tasks/{task_id}/time` | yes | Add study time |
| POST | `/api/tasks/{task_id}/complete` | yes | Complete a task |
| DELETE | `/api/tasks/{task_id}` | yes | Delete a task |
| GET | `/api/goals` | yes | List the user's goals |
| POST | `/api/goals` | yes | Create a goal |
| GET | `/api/goals/{goal_id}` | yes | Goal details |
| PUT | `/api/goals/{goal_id}` | yes | Replace a goal |
| DELETE | `/api/goals/{goal_id}` | yes | Delete a goal and its entries |
| GET | `/api/entries` | yes | Entries from a day or a date range |
| POST | `/api/entries` | yes | Create an entry |
| GET | `/api/entries/{entry_id}` | yes | Entry details |
| PUT | `/api/entries/{entry_id}` | yes | Replace an entry |
| DELETE | `/api/entries/{entry_id}` | yes | Delete an entry |
| POST | `/api/study-days` | yes | Record today as a study day |
| GET | `/api/study-days` | yes | Study days in a date range |
| GET | `/api/study-days/streak` | yes | Current streak |

---

## Auth and users

### POST `/api/auth/register`

Auth: no. Creates an account (`active = true`). The password is hashed; `password_hash` is never returned.

Body:

```json
{
  "email": "anna@example.com",
  "name": "Anna",
  "last_name": "Kowalska",
  "password": "TajneHaslo123"
}
```

Response **201**:

```json
{
  "id": 1,
  "email": "anna@example.com",
  "name": "Anna",
  "last_name": "Kowalska",
  "active": true,
  "daily_goal_minutes": 60,
  "created_at": "2026-12-06"
}
```

Errors:
- **409** `{"detail": "A user with this email already exists."}`
- **422** – invalid email, missing field, password shorter than 8 characters.

### POST `/api/auth/login`

Auth: no.

Body:

```json
{
  "email": "anna@example.com",
  "password": "TajneHaslo123"
}
```

Response **200**:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer"
}
```

Errors:
- **401** `{"detail": "Invalid email or password."}`
- **401** `{"detail": "Account is inactive."}`
- **422** – missing or invalid fields.

### GET `/api/users/me`

Auth: yes. No body.

Response **200**:

```json
{
  "id": 1,
  "email": "anna@example.com",
  "name": "Anna",
  "last_name": "Kowalska",
  "active": true,
  "daily_goal_minutes": 60,
  "created_at": "2026-12-06"
}
```

Errors:
- **401** `{"detail": "Login required."}`
- **401** `{"detail": "Account is inactive."}`

### PATCH `/api/users/me`

Auth: yes. Partial update; all fields optional (email and password are out of scope for this endpoint). `daily_goal_minutes` is the daily study goal (default 60); the weekly goal is 7 × daily.

Body:

```json
{
  "name": "Joanna",
  "last_name": "Nowak",
  "daily_goal_minutes": 145
}
```

Response **200**: user object as in `GET /users/me`.

Errors:
- **401** `{"detail": "Login required."}`
- **422** – empty or `null` `name` / `last_name`, `daily_goal_minutes` outside 1–1440, field outside the schema.

### DELETE `/api/users/me`

Auth: yes. Deletes the account together with its goals, entries, lists, tasks and study days (cascade).

Response **204** (no body).

Errors:
- **401** `{"detail": "Login required."}`

---

## Lists

List object:

```json
{
  "id": 3,
  "title": "C++ programming",
  "description": "Course from scratch",
  "created_at": "2026-12-06"
}
```

### POST `/api/lists`

Auth: yes.

Body (`description` optional):

```json
{
  "title": "C++ programming",
  "description": "Course from scratch"
}
```

Response **201**: list object.

Errors:
- **401** `{"detail": "Login required."}`
- **422** – missing or empty `title`.

### GET `/api/lists`

Auth: yes. Returns all lists of the logged-in user (newest first).

Response **200**:

```json
[
  {
    "id": 3,
    "title": "C++ programming",
    "description": "Course from scratch",
    "created_at": "2026-12-06"
  },
  {
    "id": 2,
    "title": "English",
    "description": null,
    "created_at": "2026-12-01"
  }
]
```

Errors:
- **401** `{"detail": "Login required."}`

### GET `/api/lists/{list_id}`

Auth: yes.

Response **200**: list object.

Errors:
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "List not found."}`
- **422** – `list_id` is not an integer.

### PATCH `/api/lists/{list_id}`

Auth: yes. Partial update.

Body:

```json
{
  "title": "Advanced C++",
  "description": null
}
```

Response **200**: updated list object.

Errors:
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "List not found."}`
- **422** – empty `title`, wrong field type.

### DELETE `/api/lists/{list_id}`

Auth: yes. Tasks from this list are **not deleted** – their `list_id` becomes `NULL`.

Response **204** (no body).

Errors:
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "List not found."}`

---

## Tasks

Task object:

```json
{
  "id": 12,
  "list_id": 3,
  "title": "Read chapter 3",
  "planned_minutes": 45,
  "spent_minutes": 20,
  "remaining_minutes": 25,
  "status": "in_progress",
  "completed_at": null,
  "created_at": "2026-12-06"
}
```

`status`: `todo`, `in_progress`, `done`. `list_id` and `completed_at` can be `null`.

### POST `/api/tasks`

Auth: yes. A new task has `status = "todo"` and `spent_minutes = 0`. `list_id` is optional (a task may belong to no list).

Body:

```json
{
  "title": "Read chapter 3",
  "list_id": 3,
  "planned_minutes": 45
}
```

Response **201**:

```json
{
  "id": 12,
  "list_id": 3,
  "title": "Read chapter 3",
  "planned_minutes": 45,
  "spent_minutes": 0,
  "remaining_minutes": 45,
  "status": "todo",
  "completed_at": null,
  "created_at": "2026-12-06"
}
```

Errors:
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "List not found."}` – the list does not exist or belongs to someone else.
- **422** – missing `title`, `planned_minutes` negative or not an integer.

### GET `/api/tasks`

Auth: yes. Query parameters (all optional):

| Parameter | Description |
|---|---|
| `status` | `todo`, `in_progress` or `done` |
| `list_id` | only tasks from the given list |
| `no_list` | `true` – only tasks without a list |

Example: `GET /api/tasks?status=in_progress&list_id=3`

Response **200**:

```json
[
  {
    "id": 12,
    "list_id": 3,
    "title": "Read chapter 3",
    "planned_minutes": 45,
    "spent_minutes": 20,
    "remaining_minutes": 25,
    "status": "in_progress",
    "completed_at": null,
    "created_at": "2026-12-06"
  }
]
```

Errors:
- **400** `{"detail": "list_id and no_list cannot be combined."}`
- **401** `{"detail": "Login required."}`
- **422** – unknown `status` value, `list_id` is not a number.

### GET `/api/tasks/{task_id}`

Auth: yes.

Response **200**: task object.

Errors:
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "Task not found."}`
- **422** – `task_id` is not an integer.

### PATCH `/api/tasks/{task_id}`

Auth: yes. Partial update of: `title`, `list_id` (`null` detaches from the list), `planned_minutes`, `status`. `spent_minutes` is not edited directly – use `POST /tasks/{task_id}/time`. Completing a task is done via `POST /tasks/{task_id}/complete`. Setting `status` of a done task back to `todo` or `in_progress` reopens it and clears `completed_at`.

Body:

```json
{
  "title": "Read chapters 3 and 4",
  "planned_minutes": 90,
  "list_id": null,
  "status": "in_progress"
}
```

Response **200**: updated task object.

Errors:
- **400** `{"detail": "Use the complete endpoint to set status to done."}` – attempt to set `status = "done"` via PATCH.
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "Task not found."}`
- **404** `{"detail": "List not found."}` – the given `list_id` does not exist or does not belong to the user.
- **422** – negative minutes, unknown `status`.

### POST `/api/tasks/{task_id}/time`

Auth: yes. Increases `spent_minutes` by the given value. If the task had `status = "todo"`, it changes to `in_progress`. It also records today as a study day and adds the minutes to `study_days.minutes` (one upsert on `UNIQUE (user_id, study_date)`, date in `Europe/Warsaw`).

Body:

```json
{
  "minutes": 25
}
```

Response **200**:

```json
{
  "id": 12,
  "list_id": 3,
  "title": "Read chapter 3",
  "planned_minutes": 45,
  "spent_minutes": 45,
  "remaining_minutes": 0,
  "status": "in_progress",
  "completed_at": null,
  "created_at": "2026-12-06"
}
```

Errors:
- **400** `{"detail": "Cannot add time to a completed task."}`
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "Task not found."}`
- **422** – `minutes` missing, `<= 0`, or not an integer.

### POST `/api/tasks/{task_id}/complete`

Auth: yes. No body. Sets `status = "done"` and `completed_at` to the current time.

Response **200**:

```json
{
  "id": 12,
  "list_id": 3,
  "title": "Read chapter 3",
  "planned_minutes": 45,
  "spent_minutes": 45,
  "remaining_minutes": 0,
  "status": "done",
  "completed_at": "2026-12-06T18:30:00+01:00",
  "created_at": "2026-12-06"
}
```

Errors:
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "Task not found."}`
- **409** `{"detail": "Task is already completed."}`

### DELETE `/api/tasks/{task_id}`

Auth: yes.

Response **204** (no body).

Errors:
- **401** `{"detail": "Login required."}`
- **404** `{"detail": "Task not found."}`

---

## Goals

Goal object:

```json
{
  "id": 5,
  "name": "Discrete maths",
  "code": "MD",
  "color": "purple",
  "daily_minutes": 25,
  "weekly_minutes": 180,
  "days": [1, 3, 5],
  "entry_count": 18
}
```

`days` are the weekdays the goal is planned for: 0 = Monday … 6 = Sunday, saved sorted and without repeats. `entry_count` is computed, not a column.

Every endpoint below also returns **401** `{"detail": "Login required."}` without a valid token.

| Method and path | Success | Errors |
|---|---|---|
| GET `/api/goals` | **200** array of goals, oldest first | – |
| POST `/api/goals` | **201** goal object | 409, 422 |
| GET `/api/goals/{goal_id}` | **200** goal object | 404 |
| PUT `/api/goals/{goal_id}` | **200** goal object | 404, 409, 422 |
| DELETE `/api/goals/{goal_id}` | **204**, also deletes the goal's entries | 404 |

POST and PUT body: the goal object without `id` and `entry_count`, all fields required (PUT replaces the whole goal).

- **404** `{"detail": "Goal not found."}`
- **409** `{"detail": "A goal with this name already exists."}` – names are unique per user.
- **422** – `name` 1–60 characters, `code` 1–3 characters, `color` one of `green`, `blue`, `yellow`, `pink`, `purple`, `daily_minutes` 1–1440, `weekly_minutes` 1–10080 and not lower than `daily_minutes`, `days` at least one day from 0 to 6.

---

## Entries

An entry means "on this day I studied this goal for this many minutes". Entry object:

```json
{
  "id": 41,
  "goal_id": 5,
  "entry_date": "2026-12-11",
  "minutes": 45,
  "note": "chapter 3"
}
```

Every endpoint below also returns **401** `{"detail": "Login required."}` without a valid token.

| Method and path | Success | Errors |
|---|---|---|
| GET `/api/entries` | **200** array of entries | 400, 422 |
| POST `/api/entries` | **201** entry object | 400, 422 |
| GET `/api/entries/{entry_id}` | **200** entry object | 404 |
| PUT `/api/entries/{entry_id}` | **200** entry object | 400, 404, 422 |
| DELETE `/api/entries/{entry_id}` | **204** | 404 |

GET `/api/entries` needs either `date=2026-12-11` or both `from=2026-12-01&to=2026-12-31` (inclusive). `goal_id` is an optional extra filter. Results are sorted by `entry_date`, then `id`.

POST and PUT body: the entry object without `id`. `note` is optional and defaults to an empty string.

- **400** `{"detail": "Provide either date or both from and to."}`
- **400** `{"detail": "from cannot be later than to."}`
- **400** `{"detail": "This goal does not exist."}` – `goal_id` is missing from the database or belongs to someone else.
- **404** `{"detail": "Entry not found."}`
- **422** – `entry_date` in the future (today in `Europe/Warsaw`) or in the wrong format, `minutes` outside 1–600, `note` longer than 500 characters.

---

## Study days and streak

Study day object:

```json
{
  "id": 40,
  "study_date": "2026-12-06"
}
```

### POST `/api/study-days`

Auth: yes. Records **today** as a study day (the date is determined by the backend in `Europe/Warsaw`; the client does not send it). Idempotent thanks to `UNIQUE (user_id, study_date)` and `ON CONFLICT DO NOTHING`. No body.

Response **201** – the day was recorded:

```json
{
  "id": 40,
  "study_date": "2026-12-06"
}
```

Response **200** – the day was already recorded (same format).

Errors:
- **401** `{"detail": "Login required."}`

### GET `/api/study-days`

Auth: yes. Query parameters (optional): `date_from`, `date_to` in `YYYY-MM-DD` format. Results ascending by date.

Example: `GET /api/study-days?date_from=2026-12-01&date_to=2026-12-31`

Response **200**:

```json
[
  {"id": 38, "study_date": "2026-12-04"},
  {"id": 39, "study_date": "2026-12-05"},
  {"id": 40, "study_date": "2026-12-06"}
]
```

Errors:
- **400** `{"detail": "date_from cannot be later than date_to."}`
- **401** `{"detail": "Login required."}`
- **422** – date in the wrong format.

### GET `/api/study-days/streak`

Auth: yes. The streak is computed on the fly from `study_days`, going back day by day from today (or from yesterday if the user has not studied yet today).

Response **200**:

```json
{
  "current_streak": 3,
  "studied_today": true,
  "last_study_date": "2026-12-06"
}
```

With no study days: `{"current_streak": 0, "studied_today": false, "last_study_date": null}`.

Errors:
- **401** `{"detail": "Login required."}`

---

## Assumptions to confirm

1. **What counts as a study day** (open question from the database description): in this proposal a day is recorded automatically when time is added (`POST /tasks/{task_id}/time`) and manually via `POST /study-days`. If you decide otherwise (e.g. completing a task also counts), only the backend logic changes.
2. **User role** (`user` / `admin`): not included. If you add a `role` column, admin endpoints (e.g. blocking an account via `active`) and a **403** code will be needed.
3. **Authentication**: a JWT Bearer token is assumed; it can be swapped for sessions/cookies without affecting the rest of this document.
4. **Overtime** (decided): `remaining_minutes` is the plain difference, so it is negative when `spent_minutes > planned_minutes`.