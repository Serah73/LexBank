# LexBank backend

REST API of LexBank, built with ASP.NET Core 8, EF Core and SQL Server. It imports bank statements, normalizes them into the common transaction schema and persists them.

For the purpose and scope of the project, see the [main README](../../README.md).

## Contents

- [Architecture](#architecture)
- [API](#api)
- [Requirements](#requirements)
- [Run](#run)
- [Run with Docker](#run-with-docker)
- [Where the data is stored](#where-the-data-is-stored)
- [Inspect the data](#inspect-the-data)
- [Reset the database](#reset-the-database)
- [Migrations](#migrations)
- [Tests](#tests)
- [Continuous integration](#continuous-integration)

## Architecture

The backend follows Clean Architecture ([ADR-0002](../../docs/adr/0002-clean-architecture.md)), with one project per layer:

| Project | Responsibility | References |
|---|---|---|
| `LexBank.Domain` | Business concepts: `Transaction`, `Bank`, `Category`, `AmountSign`, `Rule`, `Categorization`, `Categorizer`, `FailedRow`, `FailedRowReason`, `Accuracy`, `BankAccuracy`, `Flow`, `Flows`, `Chart`, `History`, `MonthlyMovement`, `User`. | Nothing |
| `LexBank.Application` | Use cases (`UploadStatement`, `CorrectCategory`, `CreateRule`, `ChangeRuleCategory`, `ApplyRules`, `GetAccuracy`, `GetHistory`, `GetDashboardCharts`, `ChooseDashboardCharts`, `SignUp`, `LogIn`) and the interfaces they need (`IStatementReader`, `ITransactionRepository`, `IRuleRepository`, `IUserRepository`, `IPasswordHasher`). | Domain |
| `LexBank.Infrastructure` | Implementations: `RuralviaXlsxReader` (ClosedXML), `RevolutCsvReader`, `EfTransactionRepository`, `EfRuleRepository`, `EfUserRepository` and `LexBankDbContext` (EF Core), `InitialRules` (the seeded rules), `IdentityPasswordHasher` (password hashing with `Microsoft.Extensions.Identity.Core`), migrations. | Application |
| `LexBank.Api` | Minimal API endpoints and dependency injection. | Application, Infrastructure |

## API

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/statements` | Requires a session. Imports a statement sent as `multipart/form-data` in the `file` field. Returns the transactions read from the file as they are stored (a skipped transaction comes back with the category the user chose, if any), the rows that could not be read, `skippedTransactions` (the number of transactions not stored because they were already imported), `addedIds` (the ids of the transactions this upload stored) and the `accuracy` after the import. Stores only the new valid transactions, for the user of the session. |
| `GET` | `/api/transactions` | Requires a session. Returns the stored transactions of the user of the session, newest first. |
| `GET` | `/api/transactions/accuracy` | Requires a session. Returns `{ "hits", "total", "byBank" }`, the accuracy of the engine over the stored transactions of the user of the session (`0`, `0` and an empty list when there are none). |
| `GET` | `/api/transactions/history` | Requires a session. Returns `{ "months" }`, the monthly history of the stored transactions of the user of the session, with all the years in one response (an empty list when there are none). |
| `GET` | `/api/dashboard-charts` | Requires a session. Returns `{ "charts" }`, the codes of the charts the user chose for the dashboard, in the order they chose. Until the user chooses, it returns `HistoryAmounts` and `HistoryCounts`. |
| `PUT` | `/api/dashboard-charts` | Requires a session. Replaces the choice with a JSON body `{ "charts": ["MonthlyBalance", "HistoryAmounts"] }` and returns it as `GET` does. The order is kept and repeated codes are stored once; an empty list is a valid choice. A code that is not a chart returns `400 Bad Request` and changes nothing. |
| `PUT` | `/api/transactions/{id}/category` | Requires a session. Changes the category of one of the user's transactions from a JSON body `{ "category": "Restaurants" }` and returns `200 OK` with `{ "transaction", "accuracy" }`: The updated transaction and the accuracy after the change. |
| `POST` | `/api/transactions/apply-rules` | Requires a session. Categorizes the stored transactions of the user again with the current rules, without a body, and returns `200 OK` with `{ "changed", "changedIds", "accuracy" }`: The number of transactions whose category changed, their ids and the accuracy afterwards. A corrected transaction keeps its category, and a transaction corrected while the rules are being applied is left as the user set it. |
| `GET` | `/api/rules` | Requires a session. Returns the rules that apply to the user of the session (`pattern`, `sign` and `category`): Their own ones and the predefined ones they have not disabled, ordered so that the one that wins first comes first. The priority and the id are not part of the response. |
| `POST` | `/api/rules` | Requires a session. Creates a categorization rule of the user from a JSON body `{ "pattern", "category", "sign" }` and returns it with `201 Created`, with its priority. Only that user's later imports use it; transactions already stored are not changed. |
| `PUT` | `/api/rules/{id}/category` | Requires a session. Changes the category of a rule that applies to the user, from a JSON body `{ "category": "Health" }`, and returns the resulting rule with `200 OK`. With the category the rule already has, nothing changes and the rule is returned as it is. A rule of the user changes in place and keeps its pattern, sign and priority. A predefined rule is not modified: It is disabled for the user, and the response is a new rule of that user, with the same pattern and sign, the new category and the priority of a new user rule. Transactions already stored are not changed. |
| `POST` | `/api/users` | Creates a user account from a JSON body `{ "email", "password" }`. Returns `201 Created`. It does not start a session. A missing field is treated as empty. |
| `POST` | `/api/session` | Logs in with a JSON body `{ "email", "password" }`. Returns `200 OK` and sets the session cookie. A missing field is treated as empty. |
| `DELETE` | `/api/session` | Ends the session and removes the cookie. Returns `204 No Content`. |

The API returns stable codes instead of user-facing text; the frontend translates them. Enumerations are serialized as strings.

- A row that cannot be read is reported with its row number and a reason: `InvalidDate`, `InvalidAmount` or `InvalidBalance`.
- A file that is not a supported statement is rejected with `400 Bad Request` and the error code `UnsupportedStatement`. The reader is chosen by the file extension: `.xlsx` is read as a Ruralvía statement and `.csv` as a Revolut statement. The Revolut reader keeps only the completed transactions of the current account (`Actual`) and stores each amount minus its fee; a row with fewer fields than the header makes the whole file unsupported. The Ruralvía reader looks for the header row in the first 10 rows of the sheet, finds each column by its header name (their order does not matter) and ignores everything above the header; if the header is not found or a column is missing, the file is unsupported.
- A sign-up is rejected with `400 Bad Request` and the error code `InvalidEmail` or `InvalidPassword`, or with `409 Conflict` and `EmailAlreadyRegistered`. If both fields are invalid, only `InvalidEmail` is returned.
- A log-in with an unknown email or a wrong password is rejected with `401 Unauthorized` and the error code `InvalidCredentials`; the response is the same in both cases, so it does not reveal which emails are registered.
- A category correction for a transaction that does not exist, or that belongs to another user, is answered with `404 Not Found` and no body; the transaction is not changed. A missing, unknown or numeric category is answered with `400 Bad Request`.
- The spaces around the pattern of a new rule are removed before it is validated, compared and stored. A rule is rejected with `400 Bad Request` and the error code `InvalidRulePattern` when its pattern has no letter or digit, has more than 100 characters or has `**` at either end, and with `409 Conflict` and `RuleAlreadyExists` when a rule that applies to the user already has the same pattern (ignoring case and accents) and the same sign, whatever its category; that response also carries the existing rule (`rule`, with its `id`). A missing category or sign, the category `Uncategorized` or an unknown value is answered with `400 Bad Request` and no code. A category change for a rule that does not exist, that belongs to another user or that is a predefined rule the user has disabled is answered with `404 Not Found` and no body, and a missing, unknown or `Uncategorized` category with `400 Bad Request`.
- Creating a rule, or replacing a predefined one, is rejected with `409 Conflict` and `RuleLimitReached` when the user has no priority left for a new rule (a user can be given 1000). The creations and category changes of the rules of one user are processed one at a time, so simultaneous requests cannot store the same rule twice; this guarantee relies on a single instance of the API.
- A request to a protected endpoint without a valid session is answered with `401 Unauthorized` and no body. A session whose user no longer exists is rejected the same way.

Authentication uses a session cookie (`HttpOnly`, `SameSite=Strict`) that carries the email of the user; see [ADR-0007](../../docs/adr/0007-cookie-authentication.md).

An email is valid when it has at least one character before and after the first `@` and at most 256 characters. A password must have between 8 and 128 characters; there are no composition rules. Emails are compared without distinguishing case (the collation of SQL Server) and are stored as written. Passwords are stored only as a hash.

Each transaction carries the bank it was read from as a stable code (`bank`: `Ruralvia` or `Revolut`), stored as text. A transaction is considered already imported when a transaction stored for the same user has the same date, description, amount, balance and bank; its category and rule do not take part in the comparison, so a transaction whose category the user corrected is still recognized. Identical rows inside the same file are kept: Only as many copies as are already stored are skipped. Simultaneous uploads of the same user are compared and stored one at a time, so they cannot store the same transaction twice; uploads of different users run in parallel. This guarantee relies on a single instance of the API.

Each transaction also carries its category as a stable code (`category`, for example `Groceries`; `Uncategorized` when no rule matches) and the rule that decided it (`rule`, with `id`, `pattern`, `category`, `sign` and `priority`), which is `null` when no rule matched. Each transaction also has an `id` and a `corrected` flag. When the user corrects the category, `category` holds the user's choice, `corrected` is `true` and the correction does not change `rule`, so the engine's decision is kept apart from the user's choice; choosing the current category changes nothing. The category is assigned when the statement is imported, with the rules that apply to the user, and is assigned again when the user applies the current rules: `rule` then holds the engine's current decision, in corrected transactions too (`null` when no rule matches); the initial set is seeded by the first migration. A rule has a text pattern, an amount sign (expense, income or any), a category and a priority. A rule matches a transaction when its sign fits the amount and its pattern appears in the description, ignoring case and accents. The pattern matches whole words; a `*` at its start or end also accepts a longer word that ends or starts with it (`*binter*` matches `bintercanarias`). When several rules match, the one with the lowest priority number wins. A priority has four digits: The first is its type (0 critical, 1 created by a user, 2 strong patterns, 3 generic patterns) and the other three are its number inside the type. The seeded rules have type 2 (2001 to 2020, one number per category). The rules of a user are numbered downwards from 1999, separately for each user, so the newest wins over their older ones and over every seeded rule. Rules with the same priority are ordered by id, both in the engine and in the list of rules.

The accuracy has the shape `{ "hits", "total", "byBank" }`. `total` counts the transactions of the user, and `hits` those whose `category` equals the category of their `rule`; a transaction without a rule is never a hit. `byBank` is a list of `{ "bank", "hits", "total" }` with the same definition of a hit, only for the banks that have transactions. It is computed on each request from the stored transactions and the current category of each linked rule, so changing the category of a rule of the user changes the accuracy of the transactions linked to it, even before the rules are applied again. Changing a predefined rule does not by itself, since that rule is left untouched.

The history is computed on each request from the stored transactions. `months` has one item for each month, category, bank and flow with transactions: `{ "month", "category", "bank", "outgoing", "incoming", "outgoingCount", "incomingCount", "flow", "counted" }`. `month` is its first day; `outgoing` and `incoming` are the negative and the positive amounts added up apart, both given as positive numbers, and the two counts are the number of those transactions. `flow` classifies the movement: `Income` (`Interest`, `Salary`, `TransfersIn`, `BizumIn` and `Uncategorized` amounts that are not negative), `OwnAccounts` (`Savings`, `SavingsWithdrawal` and `Internal`) or `Spending` (every other case), so `Uncategorized` has a row for each of its two signs. `counted` is false for `TransfersOut`, `TransfersIn`, `BizumOut` and `BizumIn`, which the count of transactions leaves out. Every category is included, and zero amounts are not counted. Items are ordered by month, then by category, bank and flow, in the order in which their codes are defined. The frontend computes every chart from these items.

In the development environment, the interactive documentation (Swagger UI) is available at `http://localhost:5236/swagger`.

## Requirements

- .NET 8 SDK (the version is pinned in `global.json`).
- SQL Server LocalDB, which is only available on Windows.

## Run

Run the commands from the repository root.

```bash
dotnet run --project src/backend/LexBank.Api --launch-profile http
```

The API listens on `http://localhost:5236`. On startup it applies the pending EF Core migrations, so the database is created automatically if it does not exist.

In the development environment only, the API also creates on startup, if it does not exist, a ready-to-use account: `a@a.com` with the password `12345678`. Since the password is public, the development environment must not be exposed to other machines.

## Run with Docker

From the repository root, with a `.env` copied from `.env.example` (it sets `SA_PASSWORD`, the SQL Server password):

```bash
docker compose up --build
```

The `api` container runs in the `Production` environment: No Swagger and no development account. It listens on port 8080 inside the Compose network and is reached through the `web` container at `http://localhost:8080`. The connection string comes from the `ConnectionStrings__LexBank` environment variable, set by `docker-compose.yml` (`Server=db;Database=LexBank;User Id=sa;Password=<SA_PASSWORD>;TrustServerCertificate=True`), and the API applies the migrations on startup. The `db-data` volume keeps the database and the `api-keys` volume keeps the keys of the session cookie, so both survive restarts and rebuilds. `docker compose down -v` also deletes them. See [ADR-0012](../../docs/adr/0012-docker-compose-for-running.md).

## Where the data is stored

In development the API uses **SQL Server LocalDB**, not a full SQL Server or SQL Express instance. The connection string is in `LexBank.Api/appsettings.Development.json`:

```
Server=(localdb)\MSSQLLocalDB;Database=LexBank;Integrated Security=true
```

LocalDB runs under your Windows user and starts on demand. It does not listen on the network, so it does not show up under `localhost\SQLEXPRESS` or any other instance: You must connect to it by its own name. The files are in your user folder (`LexBank.mdf` and `LexBank_log.ldf`); do not open them directly, SQL Server keeps them locked.

The `LexBank` database has five tables: `Transaction` (the imported transactions, each one linked to its user through `UserId` and, optionally, to the rule that categorized it through `RuleId`), `Rule` (the categorization rules: The ones with a `UserId` belong to that user, and the rest are the predefined ones, whose ids are fixed: The number of the category's group times 100 plus the position in the category's list), `DisabledRule` (the predefined rules each user has disabled, with the rule of that user that replaced each one), `Users` (the accounts, with a unique index on `Email` and the charts chosen for the dashboard, in order) and `__EFMigrationsHistory` (the migrations already applied).

## Inspect the data

Connect to the server `(localdb)\MSSQLLocalDB` with Windows authentication.

- **SQL Server Management Studio:** New connection with that server name.
- **Rider:** Database tool window → `+` → Data Source → Microsoft SQL Server, host `(localdb)\MSSQLLocalDB`, database `LexBank`, Windows credentials. If the driver cannot resolve the name, use the instance pipe shown by `SqlLocalDB.exe info MSSQLLocalDB` (it changes every time the instance restarts).
- **Command line (Git Bash):**

  ```bash
  sqlcmd -S "(localdb)\\MSSQLLocalDB" -d LexBank -E -Q "SELECT TOP 5 * FROM [Transaction]"
  ```

  In Git Bash the backslash must be doubled. In PowerShell use a single one.

## Reset the database

Stop the API, drop the database and start the API again; the migrations recreate it with the seeded rules and no transactions.

```bash
./reset-db.sh
```

## Migrations

The EF Core CLI is a local tool (`.config/dotnet-tools.json`). Restore it once with `dotnet tool restore`. The development database holds no data worth keeping (the statements are re-imported from the source files), so while it stays that way the model changes are folded into a single `InitialCreate` migration instead of adding one per change: Delete the contents of `Migrations` (`./reset-migrations.sh`), regenerate it and drop the database. The seeded categorization rules live in that migration, so a change to `InitialRules` requires the same steps.

```bash
dotnet ef migrations add InitialCreate --project src/backend/LexBank.Infrastructure --startup-project src/backend/LexBank.Api
```

Once data has to be preserved, each change is a new migration:

```bash
dotnet ef migrations add <Name> --project src/backend/LexBank.Infrastructure --startup-project src/backend/LexBank.Api
```

## Tests

```bash
dotnet test
```

The tests are written with xUnit and live under `tests/backend`, one project per tested layer:

| Project | What it tests |
|---|---|
| `LexBank.Infrastructure.Tests` | The Ruralvía XLSX and Revolut CSV readers, against fixture files, and the EF Core repositories, against a real database. |
| `LexBank.Api.Tests` | The HTTP endpoints end to end, with the API hosted in memory and a real database. |
| `LexBank.Domain.Tests` | Domain logic. |

The database tests use LocalDB too (see [ADR-0006](../../docs/adr/0006-localdb-for-database-tests.md)). Each test creates its own database and drops it at the end, so they never touch the `LexBank` development database.

## Continuous integration

The `backend` workflow (`.github/workflows/backend.yml`) builds the solution and runs the tests on every pull request into `main` that changes backend files. It runs on a Windows runner because the database tests need LocalDB. See [ADR-0003](../../docs/adr/0003-branching-ci-release.md).
