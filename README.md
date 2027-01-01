# Cookbook

The kitchen dashboard for the Cookbook Google Sheet: recipes, scaling, ingredient costs and GP prices, in English and Portuguese.
Served at cookbook.truetoyourlove.com.

## How it fits together

- **The Google Sheet is the database.** It stays private. All costing formulas live there.
- **`apps-script/Code.gs`** runs inside the sheet and answers the dashboard. It checks the shared password.
- **This site** (plain HTML, CSS and JavaScript, no build step) is the screen the team uses.

## Two languages

The switch in the top bar (English / Português) is remembered on each device.

- **Interface text** (buttons, labels, messages) is in `app.js` in English, with the Portuguese in `lang.js`.
- **Recipe text** (dish names, ingredients, units, notes, tags, step titles and methods) is translated on the **Translations** tab of the sheet: column A is the text exactly as written elsewhere in the sheet, column B the English, column C the Portuguese. A blank B or C means "show as written". Text with no row there shows as written in both languages.
- Recipes are still edited as written, in whichever language the cook types. To translate new text, add a row to the Translations tab.
- Ingredient pick lists show one name per ingredient in the language on screen. The **Names** tab maps those names to their cost item, so a recipe costs the same whichever name is picked.
- The Ingredients and Steps tabs keep their column order: the script writes to them by position, so do not insert columns there.

## Set up, once

1. Open the Cookbook sheet. Extensions, Apps Script. Replace the contents of `Code.gs` with `apps-script/Code.gs` from this repository. Save.
2. Project settings (the cog), Script properties, Add script property:
   `COOKBOOK_PASSWORD` = the password the team will use. It is stored only there, never in this repository.
3. Deploy, New deployment, type Web app. Execute as: Me. Who has access: Anyone. Deploy and approve the permissions. Copy the web app URL (it ends in `/exec`).
4. In `config.js`, put that URL between the quotes and commit.
5. Cloudflare dashboard, Workers & Pages, Create, Pages, Connect to Git, choose this repository. No build command. Build output directory: `/`. Deploy.
6. On the Pages project, Custom domains, add `cookbook.truetoyourlove.com`.

## Day to day

- Change the password: edit the `COOKBOOK_PASSWORD` script property. Everyone is signed out at once.
- Update the script later: paste the new `Code.gs`, then Deploy, Manage deployments, edit, Version: New version. The URL stays the same.
- Click a recipe's cost in the list, or any figure in a recipe's Cost column, to see the cost of each ingredient line. Missing prices can be typed and saved there; they land on the Costs tab and apply to every recipe that uses the ingredient.
- Recipes and ingredient costs are edited in the dashboard. Unit conversions, merged ingredient names, translations, GP targets and the IVA rate are edited in the sheet.
- With an older `Code.gs` (one that does not send the Translations tab) the site still works: the interface switches language and the recipe text shows as written.

## What the password protects

The password keeps the recipes and costs away from anyone who finds the address. It is one shared password, not per-person accounts: there is no record of who changed what beyond the sheet's own version history.
