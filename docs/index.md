# Cookbook -- documentation

The kitchen dashboard for the Cookbook Google Sheet: recipes, scaling, ingredient costs and GP prices, in English and Portuguese.

This directory is a wiki maintained by an LLM: linked markdown pages, nothing outside the
repository. The rules are in [`CLAUDE.md`](CLAUDE.md).

## Start here

- New here: [[sheet-script-site]], then [[costing]].
- Changing anything that writes to the sheet: the traps in [[sheet-script-site]] first.
- Touching prices, cost items or the Costs tab: [[costing]].
- Touching the stylesheet, a table's cells or any field: [[phone-layout]].

This wiki is in grow mode: it covers the areas worked in so far, not the whole project.

---

## concepts

_Nothing here yet._

## architecture

- [[sheet-script-site]] -- the sheet as database, the Apps Script in between, the static site, the two languages, and how a change goes live

## subsystems

- [[costing]] -- how an ingredient line becomes a cost, the five statuses, the cost breakdown on the site, and how to merge two cost items
- [[phone-layout]] -- the same pages under a finger: what is decided by pointer and what by width, the cards, and what only a real phone can confirm

## decisions

_Nothing here yet._

## reference

_Nothing here yet._

## operations

_Nothing here yet._

## history

_Nothing here yet._

---

## Using this wiki

```
/docs-sync     right after a deploy or release -- reads only what changed since verified_at
/docs-lint     integrity check (orphans, broken links, broken sources, stale, unverified)
/docs-query    ask the docs. If it is not there, the answer says so
/docs-status   commits not yet reflected, stale pages, recent work
```

Every page carries `verified_at`, the commit it was checked against. Change code, run
`/docs-sync`.
