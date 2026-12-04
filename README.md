# LexBank

**English** | [Español](README.es.md)

Web application that normalizes heterogeneous Spanish bank statements into a common schema and categorizes their transactions with a deterministic rules engine.

## Contents

- [Academic context](#academic-context)
- [Abstract](#abstract)
- [Objectives](#objectives)
- [Scope and design decisions](#scope-and-design-decisions)
- [Architecture](#architecture) (more diagrams in [`docs/diagrams.md`](docs/diagrams.md))
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Option A: Docker (any operating system)](#option-a-docker-any-operating-system)
  - [Option B: Local development (Windows)](#option-b-local-development-windows)
  - [Environment variables and connection strings](#environment-variables-and-connection-strings)
  - [Test data](#test-data)
- [Tests](#tests)
- [Development methodology](#development-methodology)
  - [Architecture Decision Records](#architecture-decision-records)
- [Project status](#project-status)
- [License](#license)

## Academic context

| | |
|---|---|
| **Work** | Master's Thesis (*Trabajo Final de Máster*, TFM) |
| **Degree** | Master's degree in Computer Engineering |
| **University** | Universitat Oberta de Catalunya (UOC) |
| **Area** | Web development |
| **Author** | José Ramón Rodríguez Hernández ([@Serah73](https://github.com/Serah73)) |

**Thesis title:** *Design and development of a web application for the normalization and integration of heterogeneous Spanish bank statements and their automatic categorization through a deterministic rules engine.*

## Abstract

Spanish banks export account statements in formats that differ in file type, column layout, header naming and number and date conventions. This heterogeneity makes it hard for a household to review its finances across several banks with a single tool.

LexBank addresses the problem in two steps. First, it imports the statements and normalizes them into a common, bank-independent schema (date, description, amount, balance). Second, it assigns each transaction a category (for example groceries, leisure or health) through a deterministic, keyword-based rules engine.

The system deliberately does **not** use artificial intelligence or machine learning for categorization. A deterministic engine makes every decision traceable to the rule that produced it, and reproducible for the same input. Users can correct the assigned categories; those corrections refine the rule set and provide the data needed to measure the engine's accuracy.

## Objectives

1. Import bank statements exported by Spanish banks in the formats they offer (XLSX, CSV, PDF).
2. Detect and map each bank's headers to the common schema, with manual mapping as a fallback.
3. Categorize transactions automatically with a deterministic rules engine.
4. Let users review and correct categories, and derive new rules from those corrections.
5. Measure the accuracy of the engine from the users' corrections.

## Scope and design decisions

- **Intended use:** Family use, run locally; it is not designed as a public service.
- **Users:** Several users with email and password sign-up; each user sees only their own data. There are no roles.
- **Categories and rules:** The predefined categories are shared by every user, and each user will be able to create, rename and delete their own ([ADR-0011](docs/adr/0011-categories-per-user.md), not implemented yet). The predefined rules are shared and never modified; the rules a user creates, including those created from corrections, apply only to that user. Changing the category of a predefined rule disables it for that user and creates their own copy ([ADR-0010](docs/adr/0010-rules-per-user.md)).
- **Accuracy:** A transaction counts as a hit when its category equals the category of the rule the engine currently assigns to it; a transaction without a rule counts as a miss. A transaction that has a rule and has not been corrected therefore counts as a hit, so a wrong category that nobody corrects is not detected. The figure measures how well the current rules agree with the categories of the user, not how often the engine was right the first time: A miss disappears once a rule covers the correction, which is applied when the rule is created or replaced, or on demand. Each user sees the accuracy over their own transactions, overall and by bank. It is not broken down by category, because a correction moves a transaction to another category, so a miss would appear away from the rule that failed.
- **Charts:** Every transaction counts as income, spending or a movement between the user's own accounts, according to its category (an uncategorized amount counts as income when positive and as spending when negative). Refunds reduce the spending of their category. Movements between own accounts (savings and internal) are left out of the income, spending and split figures, and are shown apart in the count of transactions, which in turn leaves out transfers and Bizum payments, sent and received. In the split of spending and gains, each category appears on the side given by its net amount. Every chart is computed in the browser from the monthly movements of the chosen year, categories and banks, so a change of filter updates all of them at once.
- **Yearly history charts:** Spending and gain are the negative and the positive amounts of the chosen categories and banks, added up apart: They are not netted and the classification above does not apply, so these figures can differ from those of the other charts. By default every category is chosen except internal movements.
- **Dashboard:** The page the user lands on after logging in. Each user chooses which charts it shows and in which order; the choice is stored on the server, so it follows the user to any browser. Until the user chooses, it shows the two charts of the yearly history.
- **Currency:** Every amount is in EUR; there is no multi-currency support and no conversion.
- **Languages:** The user interface is offered in Spanish (default) and English. The API returns stable codes, never user-facing text; the frontend translates them.
- **Connectivity:** Always online; there is no offline mode.

## Architecture

The backend follows Clean Architecture ([ADR-0002](docs/adr/0002-clean-architecture.md)). Dependencies point inwards, so the normalization and categorization logic does not depend on any bank format, database or web framework.

```mermaid
flowchart LR
    Frontend["Frontend (React)"] -->|REST| Api
    Api --> Application
    Api --> Infrastructure
    Infrastructure --> Application
    Application --> Domain
```

| Layer | Responsibility |
|---|---|
| Domain | Business concepts (for example `Transaction`); references nothing. |
| Application | Use cases and the interfaces they need (statement readers, repositories). |
| Infrastructure | Implementations of those interfaces: Bank statement readers, EF Core persistence. |
| Api | REST endpoints and composition root. |

## Technology stack

| Area | Technologies |
|---|---|
| Backend | ASP.NET Core 8, EF Core 8, SQL Server, ClosedXML |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS, shadcn/ui, Recharts |
| Testing | xUnit (backend), Vitest and React Testing Library (frontend) |
| Tooling | GitHub Actions, oxlint, Docker Compose |

## Repository structure

```
src/backend/      Backend source code (one project per architecture layer)
src/frontend/     Frontend source code
tests/backend/    Backend tests (one project per tested layer)
docs/adr/         Architecture Decision Records
skills/           AI-agent skills (Claude Code) used during development
.github/          CI and release workflows, issue template
```

## Getting started

There are two ways to run the application. Option A needs only Docker and works on any operating system; option B is the development setup and needs Windows.

### Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | Cloning the repository (and Git Bash on Windows, to run the `.sh` scripts) |
| Docker with Compose | Docker Desktop or Docker Engine with the Compose plugin | Option A (the images used are `mssql/server:2022-latest`, `dotnet/sdk:8.0`, `dotnet/aspnet:8.0`, `node:24-alpine` and `nginx:alpine`) |
| .NET SDK | 8.0, pinned in `global.json` (`8.0.100`, rolls forward to the latest 8.0 feature band) | Option B and the backend tests |
| SQL Server LocalDB | the one installed with Visual Studio or SQL Server Express (Windows only) | Option B and the backend tests (ADR-0006) |
| Node.js | 24, recorded in `src/frontend/.nvmrc` | Option B and the frontend tests |

Main frameworks: ASP.NET Core 8, EF Core 8, React 19, TypeScript, Vite. The exact versions of the frontend packages are in `src/frontend/package.json`.

```bash
git clone https://github.com/Serah73/LexBank.git
cd LexBank
```

### Option A: Docker (any operating system)

1. Copy the template of the environment file and set the SQL Server password in it:

   ```bash
   cp .env.example .env
   ```

   `SA_PASSWORD` is the password of the `sa` user of SQL Server. SQL Server rejects weak passwords: Use at least 8 characters with three of these four kinds (uppercase, lowercase, digits, symbols), and do not use `$` in it, because Docker Compose would read it as the start of a variable. Without a `.env`, `docker compose` stops and tells you to create it. `.env` is git-ignored.
2. Build and start the database, the API and the frontend:

   ```bash
   docker compose up --build
   ```

   The first start downloads the images and builds the code, and SQL Server needs some seconds to be ready (the API waits for it). It needs about 2 GB of memory for SQL Server. The SQL Server image exists only for amd64: On an ARM machine (for example a Mac with Apple silicon) it runs under emulation and is slower.
3. Open http://localhost:8080, sign up and log in. The database starts empty; see [Test data](#test-data) to import a statement.

`docker compose down` stops the containers and keeps the data; `docker compose down -v` also deletes the database and the session keys ([ADR-0012](docs/adr/0012-docker-compose-for-running.md)).

### Option B: Local development (Windows)

1. Install the .NET 8 SDK, SQL Server LocalDB and Node.js 24 (see the prerequisites).
2. Start the API; it creates the `LexBank` database in LocalDB and applies the migrations on its own:

   ```bash
   dotnet run --project src/backend/LexBank.Api --launch-profile http
   ```

   It listens on http://localhost:5236, with Swagger at http://localhost:5236/swagger.
3. In another terminal, start the frontend:

   ```bash
   cd src/frontend
   npm install
   npm run dev
   ```

   Vite prints the address (by default http://localhost:5173) and proxies `/api` to the API.

From Git Bash, `./run.sh` does steps 2 and 3 in a single terminal, installs the frontend dependencies and opens the browser; Ctrl+C stops both. In development the API also creates the account `a@a.com` with the password `12345678`, which exists only in the Development environment.

### Environment variables and connection strings

The application has no other configuration file to edit: The values below are the only ones that change between environments.

| Name | Where | Value |
|---|---|---|
| `SA_PASSWORD` | `.env` (Docker only) | Password of the `sa` user of SQL Server; `docker-compose.yml` passes it to the `db` service and to the connection string of the API |
| `ConnectionStrings__LexBank` | Environment of the `api` container, set by `docker-compose.yml` | `Server=db;Database=LexBank;User Id=sa;Password=<SA_PASSWORD>;TrustServerCertificate=True` |
| `ConnectionStrings:LexBank` | `src/backend/LexBank.Api/appsettings.Development.json` (local development) | `Server=(localdb)\MSSQLLocalDB;Database=LexBank;Integrated Security=true` |
| `ASPNETCORE_ENVIRONMENT` | Launch profiles (`Development`); not set in Docker, so the containers run in `Production` | `Development` enables Swagger and the `a@a.com` account |
| `ASPNETCORE_URLS` | Environment of the `api` container | `http://+:8080` |

The database tests build their own databases in LocalDB and do not use these settings.

### Test data

The application starts with no transactions, so the import can be tried from scratch. To get statements to import without using personal data, generate invented ones (Git Bash):

```bash
./generate-statement.sh --bank ruralvia            # an .xlsx in the Ruralvía format
./generate-statement.sh --bank revolut --seed 42   # a .csv in the Revolut format; the same seed gives the same amounts
./generate-statement.sh --help                     # every option
```

Each file covers 80 days with at least 80 movements and is written to `data/`; an existing file is never replaced. Then log in, open the transactions page and import the file: The engine categorizes the movements, and the charts and the dashboard fill in. `data/` is git-ignored: Keep real statements out of the repository, and use only generated ones in anything that is shared.

Detailed instructions for each part:

- [Backend](src/backend/README.md): Running the API, database, migrations and tests.
- [Frontend](src/frontend/README.md): Development server, tests and build.
- [User manual](docs/user-manual.md): How to use the application, page by page ([Español](docs/user-manual.es.md)).
- [Diagrams and API specification](docs/diagrams.md): Entity-relationship, component, sequence and deployment diagrams, and the OpenAPI file.

## Tests

Run them from the repository root; the backend tests need Windows with LocalDB, because they run against a real SQL Server instead of an in-memory provider (ADR-0006). The same checks run in GitHub Actions on every pull request into `main` ([ADR-0003](docs/adr/0003-branching-ci-release.md)).

| Command | What it runs |
|---|---|
| `dotnet test` | All the backend tests (xUnit), described below |
| `cd src/frontend && npm test` | All the frontend tests (Vitest, React Testing Library, jsdom) |
| `cd src/frontend && npm run check` | Linter, frontend tests and production build |

| Level | Project or folder | What it covers |
|---|---|---|
| Unit | `tests/backend/LexBank.Domain.Tests` | Domain logic: The categorization engine, rules, transactions, accuracy, history and users |
| Integration | `tests/backend/LexBank.Infrastructure.Tests` | The Ruralvía and Revolut readers against fixture files, the EF Core repositories against a real database, the seeded rules and the password hasher |
| Integration (end to end over HTTP) | `tests/backend/LexBank.Api.Tests` | The endpoints with the API hosted in memory and a real database: Sign-up and session, statements, rules, history, dashboard charts |
| Interface | `src/frontend/src/*.test.tsx` and `*.test.ts` | The screens rendered with a replaced `fetch`: Sign-up, log-in and log-out, the transactions page and its import, the dashboard, the charts, the rules page and the chart data |

Database tests create a database with a unique name each and drop it at the end, so they never touch the development database. More detail is in the [backend](src/backend/README.md#tests) and [frontend](src/frontend/README.md#tests) READMEs.

## Development methodology

- **Incremental delivery:** The work is split into user stories that cut through every layer (data, backend and user interface), each delivering value on its own.
- **Test-Driven Development:** Production code is written only to satisfy a previously failing test (red, green, refactor).
- **Architecture Decision Records:** Relevant technical decisions, with their context, alternatives and consequences, are recorded under [`docs/adr`](docs/adr).
- **Branching and continuous integration:** Work happens on `develop`; `main` only receives changes through pull requests, which build and test the backend and check the frontend ([ADR-0003](docs/adr/0003-branching-ci-release.md)).
- **AI-assisted development:** Claude Code is used as a pair-programming assistant under the author's direction and review. All architecture, data design and business-logic decisions are the author's and are recorded in the ADRs; the author reviewed every change and made all commits, and the thesis report is written by the author. The English text of the repository (code comments, documentation and ADRs) was written with AI assistance, since the author's English is not at that level. The product itself uses no AI/ML. The skills that define that workflow (`backlog`, `story`, `pair`, `update-docs`) are published under [`skills/`](skills) for transparency.

### Architecture Decision Records

| ADR | Decision |
|---|---|
| [0001](docs/adr/0001-monorepo.md) | Use a monorepo for backend and frontend |
| [0002](docs/adr/0002-clean-architecture.md) | Use Clean Architecture for the backend |
| [0003](docs/adr/0003-branching-ci-release.md) | Branching, CI and release workflow |
| [0004](docs/adr/0004-closedxml-for-xlsx.md) | Use ClosedXML to read XLSX statements |
| [0005](docs/adr/0005-vitest-for-frontend-tests.md) | Use Vitest for frontend tests |
| [0006](docs/adr/0006-localdb-for-database-tests.md) | Test the database layer against SQL Server LocalDB |
| [0007](docs/adr/0007-cookie-authentication.md) | Cookie authentication |
| [0008](docs/adr/0008-react-router-for-navigation.md) | Use React Router for navigation |
| [0009](docs/adr/0009-tailwind-and-shadcn-for-styling.md) | Use Tailwind CSS and shadcn/ui for styling |
| [0010](docs/adr/0010-rules-per-user.md) | Rules per user |
| [0011](docs/adr/0011-categories-per-user.md) | Categories per user |
| [0012](docs/adr/0012-docker-compose-for-running.md) | Run the application with Docker Compose |

## Project status

The project is under active development.

| Capability | Status |
|---|---|
| Import of XLSX (Ruralvía) and CSV (Revolut) statements into the common schema | Implemented |
| Report of the rows that could not be read, with their reason | Implemented |
| Persistence of imported transactions | Implemented |
| Skipping of transactions that were already imported | Implemented |
| Import of several statements at once from an import window, with drag and drop | Implemented |
| User sign-up with email and password | Implemented |
| User log-in with email and password; each user sees only their own data | Implemented |
| User log-out | Implemented |
| Detection of the header row and the columns by header name | Implemented |
| Bank of origin kept on each transaction and shown in the list | Implemented |
| Manual mapping of headers and bank selection | Planned |
| PDF import | Planned |
| Automatic categorization of transactions on import, with a seeded set of rules | Implemented |
| Display of the rule that assigned each category | Implemented |
| Correction of the category of a transaction | Implemented |
| Creation of a rule from a correction | Implemented |
| Replacement of the category of an existing rule | Implemented |
| Rules per user, on top of the shared predefined ones | Implemented |
| Restoring a predefined rule that was replaced | Planned |
| Application of the current rules to the saved transactions, by hand or right after creating or replacing a rule, keeping the user's corrections and highlighting the ones that change | Implemented |
| Viewing the rules, grouped by category and ordered by which one wins first | Implemented |
| Editing and deleting rules | Planned |
| Accuracy measurement of the categorization engine, overall and by bank | Implemented |
| Charts page: Split of spending and gains, spending by category, monthly balance, count of transactions and yearly history, all filtered by year, category and bank | Implemented |
| Dashboard with the charts chosen and ordered by each user, as the page after logging in | Implemented |
| Spanish and English user interface | Planned (Spanish only for now) |
| Desktop visual design with a dark theme | Implemented |
| Light theme and theme switch | Planned |
| Running the whole application with Docker Compose | Implemented |

## License

This project is licensed under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International](LICENSE) license (CC BY-NC-SA 4.0).

Third-party code licensed under MIT is acknowledged in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
