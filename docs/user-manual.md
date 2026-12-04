# User manual

**English** | [Español](user-manual.es.md)

How to use LexBank once it is running (see [Getting started](../README.md#getting-started)). The interface is in Spanish, so the names of the buttons and pages are quoted in Spanish, with their meaning in English.

## Contents

- [What LexBank does](#what-lexbank-does)
- [Create an account and log in](#create-an-account-and-log-in)
- [Navigation](#navigation)
- [Import statements](#import-statements)
- [Transactions](#transactions)
- [Correct a category and create a rule](#correct-a-category-and-create-a-rule)
- [Apply the rules](#apply-the-rules)
- [Accuracy of the engine](#accuracy-of-the-engine)
- [Rules](#rules)
- [Charts](#charts)
- [Dashboard](#dashboard)
- [Log out](#log-out)
- [Messages and what to do](#messages-and-what-to-do)

## What LexBank does

You import the statements that your banks export (Ruralvía `.xlsx`, Revolut `.csv`). LexBank puts every movement in a common format and assigns it a category with a set of rules. You can correct a category, turn the correction into a rule, and see your spending in charts. Every user sees only their own data.

To try the application without personal data, generate invented statements ([Test data](../README.md#test-data)).

## Create an account and log in

<img src="images/01-login-page.png" alt="The log-in page" width="350">

1. On the log-in page, choose "Crear cuenta" (create account).
2. Enter an email address and a password of 8 to 128 characters, and choose "Crear cuenta". The message "Cuenta creada correctamente" confirms it.
3. Choose "Iniciar sesión" (log in) at the bottom, enter the same email and password, and choose "Iniciar sesión".

After logging in you land on the [dashboard](#dashboard). In the development environment, the account `a@a.com` with the password `12345678` already exists and the form is prefilled.

## Navigation

<img src="images/02-side-menu.png" alt="The side menu" width="160">

The menu on the left has four pages: "Panel de control" (dashboard), "Movimientos" (transactions), "Gráficos" (charts) and "Reglas" (rules). "Cerrar sesión" (log out) is at the bottom. If the session ends, you are taken back to the log-in page.

## Import statements

<img src="images/03-import-window.png" alt="The import window" width="500">

1. Go to "Movimientos" and choose "Importar".
2. Drag the files into the window, or click the box to choose them. You can add several at once; only `.xlsx` and `.csv` files are accepted. A file that is already in the list is ignored and the window says so.
3. To take a file out of the list, use its "Quitar" button.
4. Choose "Importar" in the window. The format is detected from the file extension.

<img src="images/04-result-of-import.png" alt="The result of an import" width="500">

For each file the window shows how many movements were "Importados", how many were "Omitidos por estar ya importados" and the "Filas que no se pudieron leer" with their row number and reason (invalid date, amount or balance). Importing the same statement twice is safe: a movement already stored (same date, description, amount, balance and bank) is skipped. Close the window with "Cerrar"; the new movements are marked "Nueva" in the table.

## Transactions

<img src="images/05-transactions-page.png" alt="The transactions page" width="700">

The page lists every movement with its date, description, amount, bank, category and the rule that assigned the category (for example "Gasto con la palabra «MERCADONA»"). Expenses are negative and income is positive and highlighted. The total number of movements is shown next to the title.

## Correct a category and create a rule

<img src="images/06-category-selector.png" alt="The category selector of a transaction" width="160">

<img src="images/07-create-custom-rule.png" alt="The panel to create a rule" width="380">

1. Open the selector of the "Categoría" column and choose the right one. It is saved at once and the accuracy is updated.
2. A panel at the bottom right asks whether to categorize the movements that match the same pattern in the same way. The pattern is suggested from the description and you can edit it.
3. Choose "Crear regla" to save it, or "Ahora no" (not now) to keep only the correction of that movement.

How a pattern works:

| Pattern | Matches |
|---|---|
| `bar` | The whole word `bar` |
| `bar*` | A word that starts with `bar` |
| `*bar` | A word that ends in `bar` |
| `*bar*` | A description that contains `bar` |

It needs a letter or a number, at most 100 characters, and a `*` only at the ends. Capital letters do not matter. The rule applies to expenses, to income or to any movement, according to the sign of the corrected movement.

If a rule with the same pattern and sign already exists with another category, LexBank asks whether to replace its category ("Reemplazar" or "No reemplazar"). With the keyboard, choose the category and press `Enter` to save it, and `Esc` closes the panel.

After saving, the rules are applied to your other movements, and the result is shown ("Reglas aplicadas: …" or "Regla guardada: ningún otro movimiento coincide…").

## Apply the rules

Choose "Aplicar reglas" on the transactions page to categorize again your movements with the current rules. The categories you chose yourself are kept, and the movements that change are marked "Actualizada". The message says how many changed.

## Accuracy of the engine

<img src="images/08-accuracy-cards.png" alt="The accuracy cards" width="600">

On the transactions page, "Aciertos del motor" shows the percentage of movements whose category agrees with the rule that the engine assigns now, and a table "Por banco" shows it for each bank. A movement without a rule counts as a miss. The figure improves when you create rules from your corrections. It does not detect a wrong category that nobody corrected ([details](../README.md#scope-and-design-decisions)).

## Rules

<img src="images/09-rules-page.png" alt="The rules page" width="700">

"Reglas" lists the rules that apply to you, grouped by category. In each category, the first rule that matches wins. Each rule is shown as its sign (`−` expense, `+` income, `±` any movement) and its pattern, with `…` where the word may go on; hover over it to read the whole sentence. The legend above the table explains the symbols. The predefined rules are shared by every user and are never changed: When you change the category of one of them, you get your own copy and the predefined one stops applying to you.

## Charts

<img src="images/10-charts-page.png" alt="The charts page" width="700">

"Gráficos" shows all the charts of one year, computed from your movements:

- "Gasto y ganancia" and "Número de movimientos", by month.
- "Reparto de gastos" and "Reparto de ganancias", by category.
- "Gasto por categoría".
- "Balance mensual" and "Superávit o déficit por mes".
- "Movimientos por categoría".

At the top, choose the year ("Año") and open "Filtros" to choose the categories and banks ("Todas" and "Ninguna" select or clear a whole list). Every chart and the three totals (spending, gain and number of movements) change together. Hover over or focus a chart to read the exact figures. The dots on the right edge jump to each chart; their name shows in front of the bar of controls and of the panel that is open.

The charts leave out the movements between your own accounts (savings and internal) of the income and spending figures. By default, the internal movements are not chosen in the filter. The criteria are in the [README](../README.md#scope-and-design-decisions).

## Dashboard

<img src="images/11-dashboard-page.png" alt="The dashboard" width="700">

"Panel de control" is the page you see after logging in. It shows the charts that you chose, in the order you chose, and the choice is stored on the server, so it follows you to any browser. Until you choose, it shows "Gasto y ganancia" and "Número de movimientos".

- On any chart, the pin button ("Añadir al panel" or "Quitar del panel") adds it to the dashboard or removes it. It also works on the charts page.
- On the dashboard, "Personalizar" first lets you tick the charts ("Gráficos del panel") and, below them, change their order ("Orden en el panel"), by dragging a row or with its up and down buttons. The list of the order is the one that grows with the charts you tick, so the checkboxes stay where they are.

## Log out

Choose "Cerrar sesión" at the bottom of the menu.

## Messages and what to do

| Message | What it means |
|---|---|
| "El correo electrónico o la contraseña no son válidos" | Wrong email or password; the message does not say which |
| "Ese correo electrónico ya está en uso" | There is an account with that email: Log in instead |
| "La contraseña debe tener entre 8 y 128 caracteres" | Choose a longer or shorter password |
| "El formato del fichero no es compatible" | Only `.xlsx` (Ruralvía) and `.csv` (Revolut) statements are read |
| "No se pudo procesar el fichero" | The file could not be read: Check that it is the statement exported by the bank |
| "Ya existe una regla con ese patrón y ese signo" | Change the pattern, or replace the category of the existing rule when asked |
| "Has alcanzado el máximo de reglas" | The limit of rules per user is reached |
| "La regla se guardó, pero no se pudo aplicar: usa «Aplicar reglas»" | The rule exists; apply the rules by hand |
| "No se pudo …" (other cases) | The server did not answer: Try again |
