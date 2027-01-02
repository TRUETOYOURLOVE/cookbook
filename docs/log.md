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

