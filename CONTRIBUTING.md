# Contributing Guide

## Branch names

Format: `<type>/<task-ID>-<short-description>`

Task IDs look like `S1-M1`.

- `feature/S2-K2-entries-crud`
- `fix/S1-M1-form-validation-error`
- `chore/S1-T1-update-dependencies`

Types: `feature`, `fix`, `chore`, `docs`, `refactor`, `test`.
Write the description in lowercase English, without diacritics, with words separated by hyphens.

## Pull requests

- The PR title must start with the task ID, e.g. `S2-K2: Add entries CRUD`.
- Fill in the PR template (task, description of changes, verification steps, acceptance criteria checklist).
- Keep each PR small and limited to a single task.

## Review and merge

- At least **1 review from someone other than the PR author** is required.
- All review comments must be resolved, and all CI checks must pass.
- PRs are merged using **squash merge** only. The squash commit title must match the PR title (including the task ID).
- Delete the branch after merging.

## Running tests and checks

### Backend (Python)

```bash
cd backend

# install dependencies (including the dev group: pytest, httpx, ruff)
uv sync

# tests
uv run pytest

# linting and formatting (Ruff, configured in pyproject.toml)
uv run ruff check .              # lint
uv run ruff check . --fix        # lint with automatic fixes
uv run ruff format .             # format
uv run ruff format --check .     # check formatting without changing files (as in CI)
```

Ruff configuration: line length 100, rule sets `E`, `F`, `I`, `UP`, `B`.

### Frontend

```bash
cd frontend

# install dependencies
npm ci

# lint
npm run lint

# type check
npm run typecheck

# tests
npm test

# build
npm run build
```

## Before opening a PR

Run these commands from the repository root:

1. `(cd backend && uv run ruff check . && uv run ruff format --check .)`
2. `(cd backend && uv run pytest)`
3. `(cd frontend && npm run lint && npm run typecheck && npm test && npm run build)`