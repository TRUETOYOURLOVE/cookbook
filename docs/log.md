# Work log

Append-only. Newest entries at the bottom.

---

## [2027-01-02] setup | docs/ wiki scaffolded

- Categories: concepts - architecture - subsystems - decisions - reference - operations - history
- Baseline commit: `1a1916b`
- Created: `docs/{CLAUDE,index,log}.md`, `raw/`, 4 `.claude/commands/docs-*`,
  and `.claude/scripts/docs-lint.py`


## [2027-01-02] setup | started in grow mode

- Two pages, written from the code and the sheet worked on that day: [[sheet-script-site]]
  (`apps-script/Code.gs`, `app.js`, `lang.js`, `index.html`, `_headers`, the deploy) and
  [[costing]] (the cost formulas, the cost views in `app.js`, `saveCost_`).
- Not covered yet: recipe editing, sign-in and tokens, the stylesheet, the Card tab.

## [2027-01-02] change | cost breakdown per recipe; the recipe table kept in its column

- [[costing]]: the breakdown view, and the trap about status text and table width.
- Checked in headless Chrome 159 against a snapshot of the sheet, with a stand-in answering
  for the Apps Script: list to breakdown, save by Enter and by button, typing kept on
  other lines, supplier and notes sent back, both languages, print, and every recipe at
  eight widths from 360px to 1280px. The test script is not in the repository: it runs on
  a copy of the real sheet data.
- Not checked: a save against the live script from the new view.

## [2027-01-02] change | every screen made to work on a phone

- New page [[phone-layout]]; [[costing]] and [[sheet-script-site]] re-read against `a4135cf`
  and their line references moved.
- Measured before, at 390px in Chrome's phone emulation: every field under 16px, a 114px
  header, Ingredient costs 936px wider than the screen. Ingredient costs also ran past a
  laptop window: 448px at 987px wide, 200px at 1280px.
- Checked after, in emulation: taps through every screen, saving from the cards, editing a
  recipe, and no sideways scroll on any screen from 320px to 1920px in both languages.
- Not checked: any real phone. The test scripts stay out of the repository for the same
  reason as before: they run on a copy of the real sheet data.

## [2027-01-02] change | branch builds now preview instead of failing

- `wrangler.jsonc` committed with the settings production already used, plus the empty
  `previews` block that `npx wrangler preview` demands. `.assetsignore` extended.
- [[sheet-script-site]]: "How a change goes live" rewritten; the trap about every pull
  request failing its check replaced by three about the configuration and the previews.
- Checked on the first preview build: it passed, uploaded nothing new, served the six
  site files and answered 404 for the README, the script, the wiki, `wrangler.jsonc`,
  `.gitignore` and `.git`. The preview opened on the sign-in form.

## [2027-01-02] change | artwork: cover, empty plate, spoon favicon

- Sign-in shows `img/cover.png`; a recipe that is not there shows `img/plate.png`; unknown
  addresses get the new `404.html` (`not_found_handling: 404-page`), still with status 404.
  `favicon.ico`, a 192px icon and `apple-touch-icon.png` come from the spoon drawing.
- [[sheet-script-site]]: two traps added (absolute paths in `404.html`; processed drawings).
- Checked in a local Chrome with the repo's headers at 320, 390 and 1280 wide, both
  languages: images load, nothing scrolls sideways, the sign-in button stays on screen,
  the missing page answers 404 and links back. The existing desktop and phone suites pass.
  The favicon was checked in a plain page: the suites intercept requests, and Chrome does
  not load a favicon through an intercepted page.
- Sheet, same day: the Cook with anana Aubergine Parmigiana removed (one remains); 26
  name-only rows added for dishes and drinks on menus 2026.9 and 2027.1 with no recipe.

## [2027-01-02] change | one name per ingredient; sections; synonym search

- Sheet: 346 ingredient names as written became 188 ingredients. Qualifiers moved to the Note
  column ("optional", "grated", "peeled"...), three combined lines split into their ingredients,
  Costs rows merged to match, Names rewritten as name, ingredient, note. Every quantity and unit is
  unchanged; no recipe lost a cost and 15 gained one. Backup tabs "Backup 0102 ..." hold the tabs as
  they were.
- Site: section tiles and drawings, search through the Names tab plus `synonyms.js`, accent-blind
  search, and the editor tidying typed names on save.
- [[sheet-script-site]]: three traps added (Names tab, `synonyms.js` keys, sections).
- Checked in a local Chrome at 320, 390, 768 and 1280 wide, both languages: tiles load and filter,
  synonyms and families find the same recipes as the ingredient's own name, the editor saves
  "Grated Pecorino" as Pecorino Romano with the note, nothing scrolls sideways, console clean.
  The existing desktop and phone suites pass.

## [2027-01-02] change | editor: tags are tick boxes

- Six tag fields became tick boxes, Yield unit a drop-down, and "Where the yield comes from" left
  the form. Contains lists the 14 EU allergens; Course gains Snack.
- [[sheet-script-site]]: one trap added (`VOCAB`, remarks in brackets, tag order).
- Checked in a local Chrome: all 136 recipes of the test copy opened and saved untouched, and every
  tag, bracketed remark and yield unit came back (order aside); form checked at 320, 390 and 1280
  wide in both languages; existing desktop and phone suites pass.

