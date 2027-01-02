---
title: The sheet, the script and the site
type: architecture
created: 2027-01-02
updated: 2027-01-02
sources:
  - code: apps-script/Code.gs
  - code: app.js
  - code: lang.js
  - code: synonyms.js
  - code: index.html
  - code: _headers
  - code: wrangler.jsonc
  - code: 404.html
  - code: 404.js
  - code: .assetsignore
  - code: README.md
  - ext: the Cookbook Google Sheet (tabs and formulas read on 2027-01-02)
  - ext: Cloudflare Workers Builds logs for the `cookbook` Worker (read on 2027-01-02)
verified_at: 5aafd14
---

# The sheet, the script and the site

Three parts, and only one of them holds data.

- **The Google Sheet is the database.** Tabs: Recipes, Ingredients, Steps, Costs, Names,
  Conversions, Translations (plus Card and Key, which the site does not read). Every
  cost figure is a sheet formula; see [[costing]].
- **`apps-script/Code.gs`** runs inside the sheet as a web app. It checks the shared
  password, hands out a signed token, and answers five actions: `login`, `load`,
  `saveRecipe`, `deleteRecipe`, `saveCost` (`apps-script/Code.gs:14`).
- **The site** is four static files (`index.html`, `config.js`, `lang.js`, `app.js`) and a
  stylesheet, with no build step. `config.js` holds the web app URL.

## One round trip

The site posts JSON to the web app (`app.js:109`). `load` returns every tab as rows
(`apps-script/Code.gs:78`); `shape` turns the rows into objects keyed by the header row
(`app.js:123`). Each save returns the whole data set again, recalculated, so the screen
never computes a cost itself.

## Two languages

Interface text is English in `app.js`, passed through `L()` (`app.js:15`), with the
Portuguese in `lang.js`. Text that lives in the sheet (dishes, ingredients, units, notes,
tags, step titles, methods, cost items) is passed through `tr()` or `trTags()`
(`app.js:19`, `app.js:24`), which look it up on the Translations tab: column A is the text
as written, B the English, C the Portuguese, blank meaning "as written".

## How a change goes live

A push to `main` triggers Cloudflare Workers Builds, which runs `npx wrangler deploy`
with the settings in `wrangler.jsonc` and uploads the repository root, less whatever
`.assetsignore` lists. A push to any other branch runs `npx wrangler preview` instead:
the branch gets its own address on Cloudflare's `workers.dev` domain, one that follows
the branch and one fixed to that build, and the pull request shows the link. Production
is not touched until the branch is merged.

The script is separate: the new `Code.gs` is pasted into the sheet's Apps Script editor
and redeployed as a new version by hand (README, "Day to day").

## Traps

> ⚠️ **The script writes by column position.** `saveRecipe_` writes Ingredients A to G
> and Steps A to E as plain arrays (`apps-script/Code.gs:140`, `apps-script/Code.gs:144`),
> and deletes and re-appends a recipe's rows on every save. A column inserted in either
> tab shifts quantities, units and notes on the next save, and anything kept in extra
> columns on those rows is lost. New per-line data goes on another tab, keyed by text or
> recipe ID.

> ⚠️ **The site reads by header name.** `shape` keys every row by the header text
> (`app.js:123`), and the views ask for `'Cost item'`, `'Line cost'`, `'Cost status'` and
> the rest by name. Renaming a header in the sheet blanks that field on the site without
> an error.

> ⚠️ **Translations match the exact text.** `tr()` finds a row by the trimmed text, then by
> its lower-case form (`app.js:18`). Edit a step or rename an ingredient and its
> translation no longer matches: the text shows as written in both languages until a row
> is added to the Translations tab.

> ⚠️ **The site has to work with an older script.** Git does not deploy `Code.gs`, so the
> live script can lag behind `app.js`. Anything new in the `load` answer must be optional
> on the site, as `translations` is (`app.js:33`, `apps-script/Code.gs:77`).

> ⚠️ **Everything in the repository root is published.** The deploy uploads the root as
> static assets, so `README.md` and `apps-script/Code.gs` were public URLs until
> `.assetsignore` listed them. Any new file or folder that is not part of the site
> (`docs/`, `.claude/`, tests) must be added to `.assetsignore` in the same commit. The
> list also has to name the tool folders (`.git`, `.wrangler`, `node_modules`) itself:
> Wrangler only added those lines when it generated its own configuration.

> ⚠️ **The empty `previews` block is not optional.** `npx wrangler preview` refuses to run
> unless the configuration has one (`wrangler.jsonc:14`). Without it every push to a
> branch fails its build and sends an email, which is how the first two pull requests
> went. Production does not need the block, so deleting it breaks nothing you would
> notice on the live site.

> ⚠️ **A preview is the branch's pages on the live sheet.** Every build reads the same
> `config.js`, so a preview signs in with the same password and talks to the same Apps
> Script. A price saved on a preview is saved for real. The address is public; only the
> cookbook's own password stands in front of the data.

> ⚠️ **`wrangler.jsonc` must keep saying what production already does.** It holds the
> settings `wrangler deploy` used to work out for itself on each build: the Worker's
> name, the repository root as the site, the compatibility date. The custom domain lives
> in the Cloudflare dashboard, not in this file. Change a line here and the next merge
> to `main` changes the live site's deployment.

> ⚠️ **Merge pull requests with a merge commit, never squash or rebase.** Each wiki page
> records the commit it was checked against. A squashed merge leaves that commit out of
> `main`, and the linter then reports the page as unverified.

> ⚠️ **The page cannot fetch from its own address.** `connect-src` in `_headers` allows
> only the two Apps Script hosts (`_headers:6`); scripts and styles must be files on the
> site itself. A `fetch('/anything')` from the page fails, and so would a CDN script or an
> inline style.

> ⚠️ **Number fields take plain numbers.** `fmt()` and `eur()` follow the language, and
> Portuguese uses a decimal comma, which a number input rejects. Values written into
> inputs go through `plain()` (`app.js:56`).

> ⚠️ **`404.html` is served at whatever address was asked for, so everything in it is an
> absolute path.** `"not_found_handling": "404-page"` (`wrangler.jsonc:14`) answers an unknown
> address with that file and status 404. Write `/styles.css`, `/img/plate.png`, `/lang.js`;
> a relative path breaks as soon as the address has a folder in it. The page follows the
> same `_headers` policy as the rest: no inline style, no inline script (`404.js`).

> ⚠️ **The drawings are processed, not the uploads.** `img/cover.png` and `img/plate.png` are
> the ink lifted off the paper (transparent background, site ink colour, 720px wide); the
> favicon sizes have their strokes thickened so the spoon survives 16px. Replacing one with
> a raw scan puts a cream rectangle on the page.

> ⚠️ **One name per ingredient, and the Names tab is what keeps it so.** Column A is a name as
> someone wrote it, B the ingredient it is, C the note that goes with it ("Grated Pecorino" is
> Pecorino Romano, note "grated"). The sheet costs by column B; the site reads the same rows for
> search and, in `tidy()` in `app.js`, to turn a typed other name into the ingredient on save.
> A new spelling that should not become a new ingredient is one row on that tab, not a code change.

> ⚠️ **`synonyms.js` is keyed by the ingredient exactly as the sheet names it.** Rename an
> ingredient in the sheet and its entries there stop matching, silently: search simply finds less.
> Family words ("cheese", "queijo", "herbs") live there too. Search folds case and accents (`fold()`).

> ⚠️ **A section is a test, not a column.** The seven tiles (`SECTIONS` in `app.js`) read Course for
> starters, sides, desserts and drinks, and Diet for vegetables, fish and meats. A recipe with
> neither tag is in no section and shows no drawing; tagging the recipe is the fix.

> ⚠️ **Tags are ticked, not typed, and the list is `VOCAB` in `app.js` plus whatever the sheet
> already holds.** A new tag is added to `VOCAB` (or typed once into the sheet), with a row on the
> Translations tab for its Portuguese. A remark in brackets ("sulphites (wine)") is kept with its
> tag on save but cannot be added from the form. Saving writes tags in list order, so an untouched
> save can reorder a cell; it never drops a tag. The Yield basis column is no longer in the form:
> the site neither shows nor writes it.
