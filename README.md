# Cookbook

The kitchen dashboard for the Cookbook Google Sheet: recipes, scaling, ingredient costs and GP prices.
Served at cookbook.truetoyourlove.com.

## How it fits together

- **The Google Sheet is the database.** It stays private. All costing formulas live there.
- **`apps-script/Code.gs`** runs inside the sheet and answers the dashboard. It checks the shared password.
- **This site** (plain HTML, CSS and JavaScript, no build step) is the screen the team uses.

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
- Recipes and ingredient costs are edited in the dashboard. Unit conversions, merged ingredient names, GP targets and the IVA rate are edited in the sheet.

## What the password protects

The password keeps the recipes and costs away from anyone who finds the address. It is one shared password, not per-person accounts: there is no record of who changed what beyond the sheet's own version history.
