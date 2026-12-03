# LexBank frontend

Single-page application of LexBank, built with React, TypeScript and Vite. It lets the user import a bank statement, review its transactions in the common schema and see charts that summarize them.

For the purpose and scope of the project, see the [main README](../../README.md).

## Contents

- [Current state](#current-state)
- [Technology](#technology)
- [Structure](#structure)
- [Communication with the API](#communication-with-the-api)
- [Requirements](#requirements)
- [Commands](#commands)
- [Tests](#tests)
- [Continuous integration](#continuous-integration)

## Current state

The application has a minimalist dark design for desktop screens, built with Tailwind CSS and shadcn/ui ([ADR-0009](../../docs/adr/0009-tailwind-and-shadcn-for-styling.md)). Mobile screens are out of scope.

- Six pages, each with its own address ([ADR-0008](../../docs/adr/0008-react-router-for-navigation.md)): `/login`, `/signup`, `/dashboard`, `/transactions`, `/charts` and `/rules`. The address `/`, like any other unknown address, redirects to `/dashboard`.
- `/login` shows the log-in form (email and password), which starts the session, takes the user to `/dashboard` and shows a general message when the credentials are not valid. `/signup` shows the sign-up form, which creates an account and confirms it, with each error from the API shown under its field; it does not start a session. Each of the two pages links to the other. In development, the log-in form is prefilled with the [development account](../backend/README.md#run).
- The pages that need a session (`/dashboard`, `/transactions`, `/charts` and `/rules`) share a side navigation with the logo, a link to each of them, the current one highlighted, and a button to log out, which ends the session and goes to `/login`. If the session cannot be ended, the page stays and a message says so.
- Lists without a criterion of their own are in alphabetical order of the displayed names, with "Sin categoría" first: The category selector, the filters of the charts and their tags, the accuracy by bank, the rows of the rules table, the charts of `/charts` and the two charts by category. The charts of `/dashboard` are in the order the user chose.
- Dates and amounts are shown in Spanish format, in euros. Income carries a plus sign and expenses a minus sign, so they do not depend on color alone. Error and success messages carry an icon.
- `/rules` lists the rules that apply to the user in a table with one row for each category that has rules, the rules of a category in the order in which they win. Each rule is shown short, with a sign (`−` expense, `+` income, `±` any transaction) and its word, where "…" marks a side on which the word may go on; a legend explains both. The whole sentence of a rule (the same one shown in the transactions table) appears on hover and is what screen readers announce. Only the table scrolls, so the legend and the table header stay in sight. If the rules cannot be loaded or the response cannot be read, a message is shown.
- `/charts` shows every chart of the application, in alphabetical order of its name. A toolbar that stays in view holds the year (chosen among those with transactions, the most recent one first) and a "Filtros" button that opens a panel to choose the categories and the banks, one by one or all or none at once; by default every bank and every category except internal movements is chosen. While the panel is closed, each of the two selections shows a tag per choice when there are three or fewer, their number when there are more, or that nothing is chosen. Below, the total spending, the total gain and the number of transactions of the year, and the charts, which all follow the year and the filters at once: Spending and gain, and the number of transactions of each kind, with the twelve months of the year (a month without transactions in the choice stays at zero, and its tooltip, also announced to screen readers, says that the chosen filters leave it without movements); two rings that split the total spending and the total gains by category, each with its total and a legend with amounts and percentages (beyond eight categories, the seven largest are shown and the rest are grouped); the net spending of each category around a zero line; the monthly income and spending and the monthly surplus or deficit, side by side on wide windows; and the number of outgoing and incoming transactions of each category, with movements between own accounts in separate colors. A chart without data is hidden. A line of dots on the right edge gives quick access to each chart and highlights the one in view. A button on each chart adds it to the dashboard or takes it off. A message is shown when there are no transactions or the data cannot be loaded.
- `/dashboard` is the page after logging in. It has the same toolbar, totals and charts as `/charts`, but only the charts the user chose, in the order they chose; until the user chooses, it shows the two charts of the yearly history. A "Personalizar" button in the toolbar opens a panel with the charts in order, which can be moved by dragging a row or with its buttons to move it up or down, and a checkbox for each chart to add or remove it. A button on each chart removes it from the dashboard. Each change is saved at once, one at a time; if saving fails, the previous choice is restored and a message says so. A message is shown when no chart is chosen, when the chosen ones have no data with the current filters, or when the choice cannot be loaded.
- `/transactions` shows the number of stored transactions next to its title, an "Importar" button and the transactions table (date, description, amount, bank, category and the rule that assigned it, written as a Spanish sentence).
- "Importar" opens a window to import one or several XLSX or CSV statements, dropped on its drop zone or chosen by clicking it; it can be used with the keyboard, and `Esc` closes it. The chosen files are listed, each of them can be removed, and a file already in the list (same name, size and modification date) is ignored with a notice. Nothing is sent until the user confirms with "Importar"; "Cancelar" discards the choice. The files are then sent at the same time and, while a loading indicator is shown, no file can be added and the window cannot be closed. At the end the window shows, for each file, the transactions imported, the ones skipped as already imported and the rows that could not be read, or why the file failed. The table then shows every stored transaction, with the new ones highlighted and labelled "Nueva".
- Above the table, `/transactions` shows the accuracy of the engine as a whole percentage with the hits and the total (for example "Aciertos del motor: 87 % (174 de 200)"). It is loaded when the page opens, loaded again when an import ends and updated from the response of a category correction or "Aplicar reglas". It is not shown when there are no transactions. The percentage is rounded, but it is never 100 % when there is a miss nor 0 % when there is a hit.
- Beside that figure, a card titled "Por banco" shows the same percentage, hits and total for each bank that has transactions. It is updated and hidden together with the overall figure. Each percentage is also drawn as a bar.
- The "Importar" and "Aplicar reglas" buttons and the messages of applying the rules are below those cards, in a bar that stays at the top of the window while the page is scrolled.
- Only one action runs at a time: While a category is being saved, files are being imported, the rules are being applied or a rule is being created or replaced, none of them can be started again until the result is on screen.
- The category of each transaction is a selector with every category, "Sin categoría" included. Choosing another one with the pointer saves it at once. With the keyboard, the choice is saved only on pressing `Enter`; `Esc` or leaving the selector undoes it. Once saved, the rule cell shows the rule that applies, also for a corrected transaction; if saving fails, the row keeps its previous category and a message is shown in that panel. After a correction to a category other than "Sin categoría", a "Crear regla" form, in a panel floating at the bottom right that does not block the page, offers to create a rule with an editable pattern taken from the transaction's description (the whole words that fit in 100 characters), the new category and the sign of the amount; the user can confirm or decline, and the errors of the API are shown under the pattern field. When a rule with the same pattern and sign already exists with another category, the form shows its current category and asks whether to replace it with the new one; "Reemplazar" changes the category of that rule (for a predefined one, the user gets their own copy with the new category and other users keep the original) and "No reemplazar" goes back to the form to edit the pattern. The panel takes the focus when it opens; `Esc` closes it, and closing it returns the focus to the corrected selector. Once a rule is created or its category replaced, the rules are applied as with "Aplicar reglas" (message, highlighted rows and accuracy), and the panel stays open, with its buttons disabled, until the list is on screen. If no other transaction changes, the message says that the rule will apply to future imports; if the rules cannot be applied, the panel closes and the message says that the rule was saved and that "Aplicar reglas" applies it. A message is also shown when the user cannot create or replace more rules.
- A page that needs a session redirects to `/login` when the API answers its first request with `401`.
- The "Aplicar reglas" button categorizes the stored transactions again with the current rules, shows how many changed category and reloads the list, where each of them is highlighted with a subtle background and the label "Actualizada", so that it does not depend on color alone. The highlights, like those of an import, stay until the rules are applied again, another import starts or the page is left; correcting a highlighted transaction removes only its own. A message is shown if the rules cannot be applied or if the list cannot be reloaded after applying them or after an import. These messages are cleared by the next import or category correction.
- The stored transactions are loaded when the page opens.
- The interface is in Spanish only; English is planned.
- Every color is defined once, in `src/index.css` (the logo, an SVG file, carries its own). A light theme is planned.

## Technology

| Purpose | Tool |
|---|---|
| UI library | React 19 |
| Language | TypeScript |
| Build and development server | Vite |
| Navigation | React Router ([ADR-0008](../../docs/adr/0008-react-router-for-navigation.md)) |
| Styles and components | Tailwind CSS, shadcn/ui on Base UI and Lucide icons ([ADR-0009](../../docs/adr/0009-tailwind-and-shadcn-for-styling.md)) |
| Charts | Recharts |
| Tests | Vitest, React Testing Library and jsdom ([ADR-0005](../../docs/adr/0005-vitest-for-frontend-tests.md)) |
| Linter | oxlint |

## Structure

```
index.html                Entry page
public/                   Static assets (logo and application icon)
src/main.tsx              Application bootstrap
src/App.tsx               Router: the routes of the application
src/Layout.tsx            Side navigation and log-out shared by the pages that need a session
src/LogInPage.tsx         Log-in page
src/SignUpPage.tsx        Sign-up page
src/AuthLayout.tsx        Frame shared by the log-in and sign-up pages
src/TransactionsPage.tsx  Transactions page: table, accuracy and corrections
src/CategorySelect.tsx    Category selector of a transaction
src/RuleOfferForm.tsx     Offer to create or replace a rule after a correction
src/ImportDialog.tsx      Import window
src/DropZone.tsx          Area to drop or choose the files
src/PendingFiles.tsx      Files chosen and not imported yet
src/FileResult.tsx        Result of the import of one file
src/uploadStatement.ts    Upload of one file and reading of its response
src/RulesPage.tsx         Rules page: the list of rules
src/*Chart.tsx            One component per kind of chart
src/ChartCard.tsx         Card and title shared by the charts
src/chartStyles.tsx       Styles shared by the charts
src/ChartNav.tsx          Quick access to the charts shown
src/ChartBoard.tsx        Year, filters, totals and the given charts, computed from the history
src/ChartToolbar.tsx      Bar with the year and the panels that open under it
src/ChartsPage.tsx        Charts page: every chart, alphabetically
src/DashboardPage.tsx     Dashboard: the charts the user chose, in their order
src/ChartChoice.tsx       Checkboxes to add or remove charts of the dashboard
src/ChartOrder.tsx        List to move the charts of the dashboard
src/PinButton.tsx         Button of a chart to add it to the dashboard or remove it
src/useDashboardCharts.ts Load and save of the choice and the order of the charts
src/chartIds.ts           Codes of the charts, the same as in the API
src/chartData.ts          Data of each chart from the filtered history
src/historyTotals.ts      Totals and months of the history
src/HistoryFilter.tsx     Group of checkboxes of one filter
src/FilterSummary.tsx     Summary of the choice while the filters are closed
src/SignUpForm.tsx        Sign-up form
src/LogInForm.tsx         Log-in form
src/App.test.tsx          Tests of the log-in and transactions pages
src/RulesPage.test.tsx    Tests of the rules page and the navigation
src/ChartsPage.test.tsx   Tests of the charts page and the pins
src/DashboardPage.test.tsx Tests of the dashboard, its filters, choice and order
src/chartData.test.ts     Tests of the data of the charts
src/trackedAnswers.ts     Test helper: waits until the app has processed an answer
src/messages.ts           Translation of the API codes into user-facing text
src/format.ts             Spanish format of dates, months, amounts and percentages
src/Message.tsx           Error and success messages
src/index.css             Color palette and base styles
src/components/ui/        shadcn/ui components
```

## Communication with the API

The frontend calls the backend REST API under `/api`. The development server proxies `/api` to `http://localhost:5236` (see `vite.config.ts`), so the backend must be running to sign up, log in, import or list transactions. The session is a cookie that the browser sends by itself. See the [backend README](../backend/README.md).

With Docker, `src/frontend/Dockerfile` builds the application (`npm run build`) and nginx serves it and proxies `/api/` to the `api` container (`nginx.conf`; uploads up to 20 MB), so the browser sees one origin on `http://localhost:8080`. See the [root README](../../README.md) and [ADR-0012](../../docs/adr/0012-docker-compose-for-running.md).

The API returns stable codes, never user-facing text. `src/messages.ts` maps each code to the message shown to the user; a code the frontend does not know is shown as a generic error.

## Requirements

- Node.js 24, to run the development tools (the application itself runs in the browser). The version is recorded in `.nvmrc`.

## Commands

Run them from `src/frontend`.

```bash
npm install      # Install dependencies
npm run dev      # Start the development server
npm test         # Run the tests once
npm run lint     # Run the linter
npm run check    # Run the linter, the tests and the build, in that order
npm run build    # Type-check and build for production into dist/
npm run preview  # Serve the production build locally
```

## Tests

The tests render the application with React Testing Library in a jsdom environment and replace `fetch` with a test double, so they do not need the backend. They follow the project's Test-Driven Development practice: Each behavior of the screen is specified by a test written before the code.

## Continuous integration

The `frontend` workflow (`.github/workflows/frontend.yml`) installs the dependencies, runs the linter and the tests, and builds the application on every pull request into `main` that changes frontend files. See [ADR-0003](../../docs/adr/0003-branching-ci-release.md).
