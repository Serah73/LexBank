# LexBank frontend

Operational notes for `src/frontend`. The root `CLAUDE.md` still applies (TDD, minimal viable, no git commands, never read `dist/`).

## Commands

Run from `src/frontend`.

- Install: `npm install`
- Tests (single run): `npm test`
- One test: `npx vitest run -t "<test name>"`
- Lint: `npm run lint` (oxlint)
- Verify before finishing: `npm run check` (lint, tests, build)
- Type-check and build: `npm run build`
- Development server: `npm run dev` (proxies `/api` to the backend on `http://localhost:5236`, which must be running)

## Current state

- React 19, TypeScript, Vite, Vitest. React Router (ADR-0008): `src/App.tsx` only holds the routes `/login`, `/signup` (both framed by `AuthLayout`), `/dashboard`, `/transactions`, `/charts` and `/rules`; the last four share `Layout` (side navigation and log-out).
- Tailwind CSS and shadcn/ui on Base UI (ADR-0009); `@/` points to `src/`. No state library, no i18n library. Desktop only, dark only.
- Charts use Recharts. Do not add any other package until the story that needs it.

## Conventions

- **Colors:** defined only in `src/index.css`; use the token classes (`text-income`, `bg-card`), never color values. A new color also needs its `--color-*` entry in `@theme`: without it the class does nothing, and tests do not notice. `public/lexbank_icon_light.svg` carries its own: change it with the palette. A color keeps one meaning across screens and charts, except the `share-*` tokens, which only tell sectors apart; validate a new chart color against `card` with the validator of the `dataviz` skill.
- **Ordering:** order lists by displayed name with `compareByName` or `codesByName` (`messages.ts`), never by the order of the codes.
- **Charts:** frame them with `ChartCard` and take the shared look from `chartStyles.tsx`. Recharts sorts legends and tooltips by name: use `legendInBarOrder` and `tooltipInBarOrder` to keep the order of the series. Custom tooltip content keeps `role="status"` and `aria-live="assertive"` (see `HistoryChart.tsx`). A new chart needs its code in `chartIds.ts` (the same as the backend `Chart`), its name in `chartNames` (`messages.ts`) and its entry in `ChartBoard.tsx` (add it to `wideCharts` if it needs the whole width). `ChartBoard` shows the charts in the order it receives: alphabetical on `/charts`, the user's on `/dashboard`.
- **Components:** add a shadcn component only when it is used (`npx shadcn@latest add <name>`); never run `shadcn init`, it would overwrite the palette. Check that the colors of an added component exist in `src/index.css`: a missing one (like `bg-popover`) paints nothing, and tests do not notice. Show errors and successes with `ErrorMessage` and `SuccessMessage` (`Message.tsx`).
- **Formats:** dates and amounts go through `format.ts`; `Intl` puts a non-breaking space (`\u00a0`) before `€`.
- **Development account:** `LogInForm` is prefilled when `import.meta.env.MODE === 'development'`; not `DEV`, which is also true under Vitest.
- **API codes:** the API returns stable codes, never text. Map every code to its message in `src/messages.ts`; never render a raw code. An unknown error code falls back to `ProcessingFailed`.
- **Form errors:** show each error under its own field (`aria-invalid` + `aria-describedby`), not as a loose notice; `role="alert"` is only for the generic error. `SignUpFailed`, `LogInFailed`, `CorrectionFailed`, `ApplyRulesFailed`, `ReloadFailed`, `RulesLoadFailed`, `HistoryLoadFailed`, `DashboardChartsLoadFailed`, `DashboardChartsSaveFailed`, `RuleCreationFailed`, `RuleUpdateFailed` and `RuleNotApplied` exist only in the frontend (network failure or unreadable response), not in the API. `CorrectionFailed` is a general `role="alert"`: the row goes back to its previous category. The log-in error is a general `role="alert"`, not tied to a field, so it does not reveal which of the two was wrong.
- **Session:** there is no session state. A page that needs one redirects to `/login` (`navigate(..., { replace: true })`) when its first request answers `401`; only an explicit `401` does it. After logging in the user always goes to `/dashboard`, and an unknown address redirects there. A test that needs the signed-out view stubs the requests with `401`; the two forms share labels, so query them inside `within(screen.getByRole('form', { name: ... }))`.
- **API responses are untrusted:** check the shape of a response before using it (see `uploadStatement.ts`).
- **Language:** user-facing text is in Spanish (the default UI language) and hard-coded for now; English arrives with the multi-language story. Code, comments and test names stay in English.
- **Rule column:** it always shows the rule the engine decided (`t.rule`), also for a corrected transaction; there is no "Corregida por ti" text.
- **Accuracy:** `TransactionsPage.tsx` takes it from the response of each action that changes transactions, without requesting it again; a new action of that kind must do the same. The exception is an import: no upload answer knows about all the files, so it is requested once when the import ends.
- **Row marks ("Nueva", "Actualizada"):** `TransactionsPage.tsx` clears them when applying the rules or an import starts, a correction removes only its row's, and they are set only together with a successfully reloaded list.
- **One action at a time:** a correction, an import, applying the rules and sending a rule share `busy` in `TransactionsPage.tsx` until their result is on screen, so their answers cannot overlap; `RuleOfferForm` has no state of its own for it (it takes `busy` and `onBusyChange`). Each one that changes stored data must set `changed`, which drops the late answers of the page load.
- **Dashboard choice:** `useDashboardCharts` loads, saves and orders the charts of the dashboard; every change (a checkbox, a pin, a move) is one `PUT` of the whole list, and only one is accepted at a time (`aria-disabled`). If it cannot be loaded, `/charts` still shows its charts, without pins.
- **Customization panel:** the choice of charts goes before their order, because the order list grows with each chart chosen and would push the checkboxes down.
- **Layers:** the quick access (`ChartNav`, `z-30`) stays above the sticky bar of controls (`ChartToolbar`, `z-20`), so the name of a dot is never hidden behind "Filtros" or "Personalizar". The nav is its own stacking context: a new layer over the bar must be above `z-30`.
- **Keyboard:** lock a selector with `aria-disabled`, never `disabled`, which takes the focus away. In `CategorySelect` only `Enter` saves a keyboard choice. A floating panel takes the focus, closes with `Esc` and returns the focus (see `RuleOfferForm`).
- **Rule offer:** `RuleOfferForm` follows the form-error convention (`InvalidRulePattern` and `RuleAlreadyExists` under the pattern field, `RuleCreationFailed` and `RuleLimitReached` as `role="alert"`). When `RuleAlreadyExists` carries a rule with another category, the form switches to a question to replace it; its failure is `RuleUpdateFailed`. Once the rule is saved, the page applies the rules (`afterRule`, with its own messages) and the offer closes only when that ends; if applying fails, it closes with `RuleNotApplied`, because creating the rule again would answer `RuleAlreadyExists`. `TransactionsPage.tsx` closes the offer when another correction starts and when an import starts; leaving the page discards it. The suggested pattern is the description cut to whole words within 100 characters, without the signs left by the cut (`TJ-` would never match); that limit repeats `Rule.MaxPatternLength` and the `InvalidRulePattern` message, so change them together.
- **Rule sentence:** `describeRule` and `abbreviatePattern` in `messages.ts` repeat the backend's reading of the `*` wildcards in a pattern; if the pattern syntax changes, change them with it.
- **Types:** the interfaces in the frontend mirror the API contract (camelCase JSON, dates as `YYYY-MM-DD` strings). When an endpoint changes, update both sides in the same story.
- **TypeScript settings:** `erasableSyntaxOnly` is on, so use union types of string literals instead of `enum`; `verbatimModuleSyntax` is on, so import types with `import type`.

## Tests

- Vitest with jsdom and React Testing Library (ADR-0005). Tests live next to the code (`App.test.tsx`, `RulesPage.test.tsx`), and render `<App />` at the route under test.
- jsdom keeps the URL between tests: set the route with `window.history.pushState({}, '', '/rules')` before `render`, and restore `/` in `afterEach`.
- jsdom has no layout: chart tests stub `ResizeObserver` (otherwise nothing is drawn) and `IntersectionObserver` (see `renderCharts` in `ChartsPage.test.tsx`): two or more charts show the quick access, which needs the second one. Wait for a legend with `findAllByRole('listitem')`; open a tooltip by focusing the chart's `application` role (see `focusChart` in `DashboardPage.test.tsx`). Verify colors, tooltip looks and layout by hand.
- Replace `fetch` with `vi.stubGlobal('fetch', vi.fn(...))`; tests never call the real backend.
- A `fetch` stub must answer by URL (and method): a queue of answers shared by every request gets consumed by another one, and a test can then pass for the wrong reason. This includes sharing one `Response`: its body can only be read once, so create one for each request.
- Before asserting that something did not happen after an answer, wait until the app has processed it with `trackedResponse` or `trackedFailure` (`trackedAnswers.ts`). A fixed wait, or `waitFor` over something that is not on screen yet, can end before the app is done.
- Test names describe behavior the user can observe (`'shows the stored transactions when the page loads'`). Query the DOM by role or visible text, not by implementation details.
