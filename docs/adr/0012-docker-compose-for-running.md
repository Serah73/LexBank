# ADR-0012: Run the application with Docker Compose

- Status: Accepted
- Date: 2026-12-02

## Context

- The application is for family use and runs locally (see `CLAUDE.md`).
- Running it today needs the .NET 8 SDK, Node.js and SQL Server LocalDB, which exists only on Windows.
- The thesis deliverables require the application to be containerized.

## Decision

Provide a `docker-compose.yml` at the repository root with three services:

- `db`: SQL Server 2022 (Linux image) with a named volume for its data.
- `api`: ASP.NET Core 8, built by `src/backend/Dockerfile` (multi-stage, restore cached by project files). It applies the migrations on startup and receives the connection string through `ConnectionStrings__LexBank`. A named volume keeps the Data Protection keys, so the session cookie survives a rebuild of the container.
- `web`: nginx serving the built frontend (`src/frontend/Dockerfile`) and proxying `/api` to `api`, so the browser sees a single origin and the `SameSite=Strict` session cookie keeps working.

The containers run in the `Production` environment: no Swagger and no development account. The SQL Server password comes from `.env` (git-ignored; `.env.example` is the template); `docker compose` stops with a message when it is missing. The frontend build has its own `.dockerignore`, because its context (`src/frontend`) is not the repository root: without it the host `node_modules` would replace the Linux ones.

The tests keep using LocalDB (ADR-0006); Docker is only for running the application.

## Alternatives considered

1. **Only a Dockerfile for the API, with the database on the host.** Still needs a SQL Server installation. Not chosen.
2. **Serve the frontend from the API (`UseStaticFiles`).** One container less, but it changes production code and couples the build of both parts. Not chosen.
3. **Run the tests against SQL Server in a container.** Out of scope; ADR-0006 stands.

## Consequences

- **Positive:** one command (`docker compose up --build`) on any OS with Docker; same engine as the tests.
- **Negative:** the SQL Server image is large and needs about 2 GB of memory; the API container has no HTTPS (the browser reaches it through nginx over HTTP, which is acceptable for local use); the SQL Server image exists only for amd64, so an ARM machine runs it under emulation.
