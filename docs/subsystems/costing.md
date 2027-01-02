---
title: "Costing: from an ingredient line to a recipe cost"
type: subsystem
created: 2027-01-02
updated: 2027-01-02
sources:
  - code: app.js
  - code: apps-script/Code.gs
  - code: lang.js
  - code: styles.css
  - ext: the Cookbook Google Sheet (Ingredients, Recipes, Costs, Names and Conversions formulas, read on 2027-01-02)
verified_at: a4135cf
---

# Costing: from an ingredient line to a recipe cost

All the arithmetic is in the sheet. The site shows the results, multiplies them by the
scale factor, and writes prices back. How the parts talk is in [[sheet-script-site]].

## The chain, per ingredient line

Each row of the Ingredients tab is costed by array formulas in its header row.

1. **Cost item.** The written ingredient is looked up on the Names tab; with no row
   there, its own name in title case is the cost item.
2. **Costing quantity and unit.** Grams become kg, millilitres become L, a count (`un`,
   `pc`, `whole` or no unit) becomes `each`. Any other unit needs a row on the Conversions
   tab, for that cost item or for `Any`, and the row must be approved.
3. **Unit cost.** The price on the Costs tab, taken only if its buy unit is the costing
   unit.
4. **Line cost and status.** Quantity times price, and one of five statuses:

| Status | Meaning | Fixed by |
|---|---|---|
| `costed` | the line has a cost | |
| `no cost` | the cost item has no price | a price |
| `unit mismatch` | there is a price, in another buy unit | a conversion |
| `unit not costable` | the recipe unit cannot be turned into kg, L or each | a conversion |
| `unquantified` | the line has no quantity; left out of the total | a quantity |

The Recipes tab adds up a recipe only when every quantified line is `costed`; until then
its cost cell reads "Costs missing: n of m quantified lines". Cost per portion divides by
the yield, and the three GP prices come from the settings beside the cost list.

## On the site

- The cost in the recipe list, the Cost header and each figure in a recipe's Cost column
  link to `#/r/<id>/costs` (`app.js:409`).
- `viewRecipeCosts` (`app.js:418`) lists every line: quantity, the cost item it is costed
  as, buy unit, price, and the line cost or the reason there is none. A price typed there
  is sent with `saveCost` (`app.js:459`), the same action the Ingredient costs page uses
  (`app.js:491`), so it lands on the Costs tab and applies to every recipe.
- On the Ingredient costs page a save redraws the rows in place (`app.js:512`), so the list keeps its position and its search. Only a new ingredient redraws the whole page.
- After a save the table is redrawn from the fresh data (`app.js:424`) and the cursor
  moves to the next line with no price.

## Merging two cost items

Done on 2027-01-02 for Cornstarch (absorbing "Cornflour (Maizena)") and Heavy Cream
(absorbing "Heavy Cream (Optional)"). Four tabs, in this order:

1. Names: point every row that named the loser at the winner, and add the loser's own
   name as a row, so that typing it again lands on the winner.
2. Conversions: rename the loser in column B.
3. Translations: give every written name of the merged ingredient the same English and
   the same Portuguese, so the pick list shows it once in each language.
4. Costs: carry over the price if only the loser had one, then delete the loser's row.

## Traps

> ⚠️ **`saveCost_` rewrites the whole cost row.** It sets buy unit, price, supplier, date
> and notes together (`apps-script/Code.gs:166`). A caller that sends only a price wipes
> the other three, which is why the breakdown sends the row's supplier, date and notes
> back unchanged (`app.js:459`).

> ⚠️ **A name with no Names row becomes a new cost item.** The fallback is the name in
> title case, so "Double Cream" and "Heavy Cream" are two cost items unless Names says
> otherwise. The ingredient pick list offers the names shown on screen (`app.js:94`), in
> either language, so every English and Portuguese display name on the Translations tab
> needs a Names row pointing at its cost item. Change a display name and add that row in
> the same edit.

> ⚠️ **A price does not fix a unit problem.** Saving a price per kg for a line measured in
> `each` turns `no cost` into `unit mismatch`, not `costed`. The breakdown says which unit
> the line is measured in before the price is typed (`app.js:435`); the cure is a
> Conversions row.

> ⚠️ **Conversions count only when approved.** The key in column A of the Conversions tab is
> blank until column G says yes, and the Ingredients formulas match on that key. A
> proposed row changes nothing.

> ⚠️ **"n costs missing" is not only prices.** The list takes the count from the Recipes
> tab's "Lines missing a cost", which includes unit mismatches and units with no
> conversion. Filling in every price can still leave a recipe without a total.

> ⚠️ **The Costs tab has a second table beside the list.** Columns I and J of rows 2 to 8
> hold the GP targets, the IVA rate and two counters. Deleting or sorting whole rows at
> the top of the cost list takes a setting with it; there, delete the cells in A to F
> instead.

> ⚠️ **Cost status text sets the width of the recipe table.** The ingredients column has
> a floor of 27rem and the page drops to one column below 57rem (`styles.css:57`,
> `styles.css:58`); status text wraps (`styles.css:64`) and the table sits in a box that
> scrolls on its own (`app.js:324`). Before that the Cost column printed over the Method
> in 28 of 136 recipes at 987px, and in 128 in Portuguese at 834px and 920px. A new
> column in that table, or longer status wording in `lang.js`, needs the widths measured
> again in a browser, in both languages. How the same tables become cards on a phone is in [[phone-layout]].

> ⚠️ **Typed prices live in `draft`, not in the fields.** `draw` rebuilds every row after
> each save, so unsaved typing on other lines is kept in the `draft` map by cost item and
> put back (`app.js:420`). Any new field in a breakdown row has to be stored there too, or
> a save elsewhere clears it.
