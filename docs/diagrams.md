# Diagrams

- [Entity-relationship diagram](#entity-relationship-diagram)
- [Component diagram](#component-diagram)
- [Sequence diagram: Importing a statement](#sequence-diagram-importing-a-statement)
- [Deployment diagram](#deployment-diagram)
- [API specification](#api-specification)

## Entity-relationship diagram

Derived from the EF Core model (`LexBankDbContext` and the migration snapshot). Categories, banks and signs are stored as text (enum names), not as tables: The catalogs live in the code.

```mermaid
erDiagram
    Users ||--o{ Transaction : "owns (cascade)"
    Users |o--o{ Rule : "owns (restrict)"
    Rule |o--o{ Transaction : "decides the category"
    Users ||--o{ DisabledRule : "disables (cascade)"
    Rule ||--o{ DisabledRule : "is disabled (restrict)"
    Rule ||--o{ DisabledRule : "is the replacement (restrict)"

    Users {
        int Id PK
        nvarchar256 Email UK
        nvarchar PasswordHash
        nvarchar200 DashboardCharts "nullable, comma-separated chart names"
    }

    Transaction {
        int Id PK
        int UserId FK
        int RuleId FK "nullable, no rule matched"
        date Date
        nvarchar Description
        decimal18_2 Amount
        decimal18_2 Balance
        nvarchar20 Bank "enum name"
        nvarchar30 Category "enum name, the shown one"
        bit Corrected "true when the user chose the category"
    }

    Rule {
        int Id PK
        int UserId FK "nullable, null means predefined (seeded, shared)"
        nvarchar100 Pattern
        nvarchar30 Category "enum name"
        nvarchar10 Sign "Income, Expense or Any"
        int Priority "lower wins"
    }

    DisabledRule {
        int UserId PK, FK
        int RuleId PK, FK "the predefined rule the user replaced"
        int ReplacementId FK "the user's rule that replaces it"
    }
```

### Reading notes

- **Per-user data:** Every `Transaction` belongs to one user; deleting the user deletes their transactions and disabled rules.
- **Predefined rules:** A `Rule` without `UserId` is seeded by the migration and shared. It is never modified: When a user changes its category, a private rule is created and a `DisabledRule` row records that the predefined one no longer applies to that user (ADR-0010).
- **`Transaction.Rule`:** The engine's current decision. `Transaction.Category` is the category shown, which is the user's choice when `Corrected` is true.
- **Rules are never cascade-deleted from a user:** A rule that lost its user would become predefined.

## Component diagram

What each part is made of and what it talks to. Arrows point from the caller to the one it uses; the backend arrows follow the dependency rule of ADR-0002.

```mermaid
flowchart LR
    User(["User (browser)"])

    subgraph Frontend["Frontend (React + TypeScript, Vite)"]
        Pages["Pages (login, sign up, dashboard,<br/>transactions, charts, rules)"]
        Messages["messages.ts<br/>(translates API codes)"]
        Pages --> Messages
    end

    subgraph Backend["Backend (ASP.NET Core 8)"]
        Api["Api<br/>minimal endpoints, cookie auth,<br/>composition root"]
        Application["Application<br/>use cases: UploadStatement, CorrectCategory,<br/>ApplyRules, CreateRule, ChangeRuleCategory,<br/>GetHistory, GetAccuracy, dashboard charts,<br/>SignUp, LogIn<br/>+ interfaces (readers, repositories)"]
        Domain["Domain<br/>Transaction, Rule, Categorizer,<br/>Accuracy, Flows, History"]
        Infrastructure["Infrastructure<br/>RuralviaXlsxReader, RevolutCsvReader,<br/>EF Core repositories, password hasher"]
        Api --> Application
        Api --> Infrastructure
        Infrastructure --> Application
        Application --> Domain
    end

    Db[("SQL Server<br/>database LexBank")]

    User --> Pages
    Pages -->|"REST + JSON, session cookie"| Api
    Infrastructure -->|"EF Core"| Db
```

## Sequence diagram: Importing a statement

`POST /api/statements` (`UploadStatement`). The reader is chosen by the file extension (`.xlsx` Ruralvía, `.csv` Revolut); the engine categorizes with the rules that apply to the user; the duplicate check and the save run one user at a time.

```mermaid
sequenceDiagram
    actor User
    participant Web as Frontend
    participant Api as Api (endpoint)
    participant UC as UploadStatement
    participant Reader as IStatementReader
    participant Rules as IRuleRepository
    participant Engine as Categorizer
    participant Repo as ITransactionRepository
    participant Db as SQL Server

    User->>Web: Chooses a statement file
    Web->>Api: POST /api/statements (multipart, session cookie)
    Api->>Api: Validates the session (the user must exist)
    Api->>UC: ExecuteAsync(email, fileName, stream)
    UC->>Reader: First reader whose CanRead(fileName) is true
    alt no reader accepts the file
        UC-->>Api: UnsupportedStatementException
        Api-->>Web: 400 { error: UnsupportedStatement }
    else
        UC->>Reader: Read(stream)
        Reader-->>UC: Transactions + failed rows
        UC->>Rules: ListAsync(email)
        Rules->>Db: Rules of the user + predefined ones not disabled
        Db-->>Rules: Rules ordered by priority, then id
        Rules-->>UC: Rules
        UC->>Engine: Categorize(description, amount) for each transaction
        Engine-->>UC: Category + deciding rule (or Uncategorized)
        rect rgba(128, 128, 128, 0.2)
            Note over UC,Repo: Per-user lock (read, filter and save)
            UC->>Repo: ListAsync(email)
            Repo-->>UC: Stored transactions
            UC->>UC: Skips rows already stored (date, description, amount, balance, bank)
            UC->>Repo: AddAsync(email, new transactions)
            Repo->>Db: INSERT
        end
        UC->>Repo: ListAsync(email)
        Repo-->>UC: All stored transactions, to compute the accuracy
        UC-->>Api: Transactions, failed rows, skippedTransactions, addedIds, accuracy
        Api-->>Web: 200 OK
        Web-->>User: Shows the result
    end
```

## Deployment diagram

### With Docker Compose (`docker compose up --build`)

Only the `web` container is published, on port 8080. The browser talks to a single origin, which keeps the session cookie (`SameSite=Strict`) working (ADR-0012).

```mermaid
flowchart LR
    Browser(["Browser"]) -->|"http://localhost:8080"| Web

    subgraph Compose["Docker Compose"]
        Web["web<br/>nginx, static React build,<br/>proxies /api/ (max 20 MB)"]
        ApiC["api<br/>ASP.NET Core 8, port 8080<br/>applies migrations on start<br/>(Production, no Swagger, no development account)"]
        DbC[("db<br/>SQL Server 2022")]
        VKeys[["volume api-keys<br/>cookie Data Protection keys"]]
        VData[["volume db-data"]]
        Web -->|"/api/ -> http://api:8080"| ApiC
        ApiC -->|"ConnectionStrings__LexBank"| DbC
        ApiC --- VKeys
        DbC --- VData
    end
```

### Local development

```mermaid
flowchart LR
    Browser(["Browser"]) -->|"Vite default port (5173)"| Vite["Vite dev server"]
    Vite -->|"proxy /api"| Api["API (Development)<br/>http://localhost:5236<br/>Swagger at /swagger"]
    Api --> LocalDb[("SQL Server LocalDB<br/>instance MSSQLLocalDB, database LexBank")]
```

## API specification

- [`docs/api/openapi.json`](api/openapi.json): The OpenAPI 3 document of the 15 operations, exported from the Swagger of the API in the development environment (`/swagger/v1/swagger.json`). It is a snapshot: Export it again when an endpoint changes.
- [Backend README, section API](../src/backend/README.md#api): Each endpoint with its request, its response, the error codes and the rules that apply to it. It is the reference for the behavior; the OpenAPI file gives the routes and the shape of the requests.
- Interactive documentation while the API runs in development: `http://localhost:5236/swagger`.

To export it again, start the API (`dotnet run --project src/backend/LexBank.Api --launch-profile http`) and save `http://localhost:5236/swagger/v1/swagger.json` over `docs/api/openapi.json`.
